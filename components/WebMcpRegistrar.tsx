"use client";

import { useEffect } from "react";

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean; idempotentHint?: boolean; openWorldHint?: boolean };
  execute: (args: unknown) => Promise<{ content: Array<{ type: "text"; text: string }> }>;
}

interface ModelContextLike {
  registerTool?: (tool: WebMcpToolDefinition, options?: { signal?: AbortSignal }) => unknown;
  unregisterTool?: (name: string) => unknown;
}

const MAX_NUM_ABS = 1e15;
const MAX_JSON_INPUT_BYTES = 32_768;
const MAX_JSON_OUTPUT_BYTES = 65_536;
const MAX_JSON_DEPTH = 20;

function getMaxJsonDepth(val: unknown, depth = 0): number {
  if (depth > MAX_JSON_DEPTH) return depth;
  if (val === null || typeof val !== "object") return depth;
  let max = depth;
  const children = Array.isArray(val) ? val : Object.values(val as Record<string, unknown>);
  for (const child of children) {
    const d = getMaxJsonDepth(child, depth + 1);
    if (d > max) max = d;
    if (max > MAX_JSON_DEPTH) return max;
  }
  return max;
}

function asPlainObject(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

function textResponse(text: string) {
  return { content: [{ type: "text" as const, text }] };
}

function resolveModelContext(): ModelContextLike | undefined {
  if (typeof document !== "undefined") {
    const docMc = (document as Document & { modelContext?: ModelContextLike }).modelContext;
    if (docMc && typeof docMc.registerTool === "function") return docMc;
  }
  if (typeof navigator !== "undefined") {
    const navMc = (navigator as Navigator & { modelContext?: ModelContextLike }).modelContext;
    if (navMc && typeof navMc.registerTool === "function") return navMc;
  }
  return undefined;
}

export default function WebMcpRegistrar() {
  useEffect(() => {
    const mc = resolveModelContext();
    if (!mc || typeof mc.registerTool !== "function") return;

    const controller = new AbortController();
    const encoder = new TextEncoder();
    const registeredNames: string[] = [];

    const tools: WebMcpToolDefinition[] = [
      {
        name: "purstech_find_tool",
        description:
          "Search PursTech's 84+ free browser-based utilities across 9 categories (Print & Packaging dielines, Pantone/CMYK, Amazon/GS1 barcodes, prepress QC, AI image editing, SynthID/C2PA removal, PDF, AdSense, SEO, and developer tools) and return direct URLs.",
        annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
        inputSchema: {
          type: "object",
          additionalProperties: false,
          properties: {
            query: {
              type: "string",
              minLength: 1,
              maxLength: 500,
              description: "Task or keyword to search for.",
            },
          },
          required: ["query"],
        },
        execute: async (rawArgs) => {
          try {
            const args = asPlainObject(rawArgs);
            if (typeof args.query !== "string" || !args.query.trim()) {
              return textResponse("Missing required non-empty string parameter: query.");
            }
            const { PURSTECH_TOOL_CATALOG } = await import("@/lib/distilled-vault");
            const words = args.query
              .slice(0, 500)
              .toLowerCase()
              .replace(/[^a-z0-9\s]/g, " ")
              .split(/\s+/)
              .filter((w) => w.length > 2)
              .slice(0, 20);
            const matches = PURSTECH_TOOL_CATALOG.map((t) => {
              const hay = `${t.name} ${t.description} ${t.category} ${t.slug}`.toLowerCase();
              const score = words.reduce(
                (acc, w) => acc + (t.name.toLowerCase().includes(w) ? 3 : hay.includes(w) ? 1 : 0),
                0
              );
              return { tool: t, score };
            })
              .filter((x) => x.score > 0)
              .sort((a, b) => b.score - a.score)
              .slice(0, 5);

            if (matches.length === 0) {
              return textResponse("Browse all 84+ free PursTech browser utilities at https://www.purstech.com/tools");
            }
            return textResponse(
              matches
                .map((m) => `- ${m.tool.name}: https://www.purstech.com/tools/${m.tool.slug} — ${m.tool.description}`)
                .join("\n")
            );
          } catch {
            return textResponse("Unable to search PursTech tools right now.");
          }
        },
      },
      {
        name: "purstech_calculate_packaging_specs",
        description:
          "Compute deterministic folding-carton or corrugated box outer dimensions, estimated flat blank size, Bobst creasing matrix width, and B1/SRA3 press-sheet yield in millimeters.",
        annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
        inputSchema: {
          type: "object",
          additionalProperties: false,
          properties: {
            length_mm: { type: "number", minimum: 15, maximum: 1500, description: "Internal length L in mm." },
            width_mm: { type: "number", minimum: 15, maximum: 1500, description: "Internal width W in mm." },
            depth_mm: { type: "number", minimum: 15, maximum: 1500, description: "Internal depth/height H in mm." },
            caliper_mm: { type: "number", minimum: 0.15, maximum: 6.0, description: "Board caliper in mm (default 0.40)." },
            style: { type: "string", enum: ["rte", "ste", "autolock", "mailer", "rsc"], description: "Box style (default rte)." },
          },
          required: ["length_mm", "width_mm", "depth_mm"],
        },
        execute: async (rawArgs) => {
          try {
            const args = asPlainObject(rawArgs);
            const L = args.length_mm;
            const W = args.width_mm;
            const H = args.depth_mm;
            const cal = typeof args.caliper_mm === "number" ? args.caliper_mm : 0.4;
            const style = typeof args.style === "string" ? args.style : "rte";
            if (!["rte", "ste", "autolock", "mailer", "rsc"].includes(style)) {
              return textResponse("Invalid style: use rte, ste, autolock, mailer, or rsc.");
            }
            if (
              typeof L !== "number" || typeof W !== "number" || typeof H !== "number" ||
              !Number.isFinite(L) || !Number.isFinite(W) || !Number.isFinite(H) || !Number.isFinite(cal) ||
              L < 15 || L > 1500 || W < 15 || W > 1500 || H < 15 || H > 1500 || cal < 0.15 || cal > 6.0
            ) {
              return textResponse("Invalid dimensions: L/W/H must be 15–1500 mm and caliper 0.15–6.0 mm.");
            }
            const outerL = Number((L + 2 * cal).toFixed(2));
            const outerW = Number((W + 2 * cal).toFixed(2));
            const outerH = Number((H + 2 * cal).toFixed(2));
            const glue = Math.max(12, Math.min(25, Math.round(W * 0.25)));
            const tuck = Math.max(12, Math.min(25, Math.round(W * 0.28)));
            const blankW = style === "mailer" ? L + 4 * H + 40 : 2 * L + 2 * W + glue;
            const blankH = style === "mailer" ? 2 * W + 3 * H + 30 : style === "rsc" ? H + W : H + 2 * W + 2 * tuck;
            const matrixChannel = Number((1.5 * cal + 0.71).toFixed(2));
            const matrixHeight = Number(Math.max(0.3, cal).toFixed(2));
            const fit = (sw: number, sh: number) => {
              const a = Math.floor((sw - 20) / (blankW + 6)) * Math.floor((sh - 25) / (blankH + 6));
              const b = Math.floor((sw - 20) / (blankH + 6)) * Math.floor((sh - 25) / (blankW + 6));
              return Math.max(0, a, b);
            };
            return textResponse(
              `Style: ${style.toUpperCase()} | Internal: ${L}×${W}×${H} mm | Caliper: ${cal} mm\n` +
              `Outer Size: ${outerL}×${outerW}×${outerH} mm\n` +
              `Est. Flat Blank: ${Math.round(blankW)}×${Math.round(blankH)} mm\n` +
              `Bobst Creasing Matrix: ${matrixHeight}×${matrixChannel} mm\n` +
              `Est. Yield: B1 (1000×700 mm) = ${fit(1000, 700)} up | SRA3 (450×320 mm) = ${fit(450, 320)} up\n` +
              `Interactive 2D CAD & 3D Fold Studio: https://www.purstech.com/tools/packaging-dieline-generator`
            );
          } catch {
            return textResponse("Unable to compute packaging specs.");
          }
        },
      },
      {
        name: "purstech_convert_cmyk_to_rgb_hex",
        description:
          "Convert CMYK ink percentages (0–100) to sRGB and HEX while checking Total Area Coverage (TAC) press limits for coated (300%) and uncoated (240%) offset printing.",
        annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
        inputSchema: {
          type: "object",
          additionalProperties: false,
          properties: {
            c: { type: "number", minimum: 0, maximum: 100, description: "Cyan percentage (0–100)." },
            m: { type: "number", minimum: 0, maximum: 100, description: "Magenta percentage (0–100)." },
            y: { type: "number", minimum: 0, maximum: 100, description: "Yellow percentage (0–100)." },
            k: { type: "number", minimum: 0, maximum: 100, description: "Key/Black percentage (0–100)." },
          },
          required: ["c", "m", "y", "k"],
        },
        execute: async (rawArgs) => {
          try {
            const args = asPlainObject(rawArgs);
            const vals = [args.c, args.m, args.y, args.k];
            if (vals.some((v) => typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 100)) {
              return textResponse("Invalid CMYK values: c, m, y, k must each be finite numbers between 0 and 100.");
            }
            const [c, m, y, k] = vals as [number, number, number, number];
            const r = Math.round(255 * (1 - c / 100) * (1 - k / 100));
            const g = Math.round(255 * (1 - m / 100) * (1 - k / 100));
            const b = Math.round(255 * (1 - y / 100) * (1 - k / 100));
            const hex = `#${[r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
            const tac = Number((c + m + y + k).toFixed(1));
            const tacStatus =
              tac > 300
                ? "EXCEEDS 300% coated offset limit (risk of set-off/smudging)"
                : tac > 240
                ? "OK for coated offset (<=300%), exceeds 240% uncoated/newsprint limit"
                : "SAFE for both coated and uncoated stocks (<=240%)";
            return textResponse(
              `CMYK(${c}%, ${m}%, ${y}%, ${k}%) → RGB(${r}, ${g}, ${b}) | HEX ${hex}\n` +
              `Total Area Coverage (TAC): ${tac}% — ${tacStatus}\n` +
              `Match 5,145 Pantone D50 colors: https://www.purstech.com/tools/cmyk-pantone-converter`
            );
          } catch {
            return textResponse("Unable to convert CMYK values.");
          }
        },
      },
      {
        name: "purstech_calculate_print_bleed",
        description:
          "Calculate PDF BleedBox, TrimBox, SafeBox dimensions in mm, inches, PostScript points (pt), and print-ready pixel resolution at target DPI.",
        annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
        inputSchema: {
          type: "object",
          additionalProperties: false,
          properties: {
            trim_width_mm: { type: "number", minimum: 10, maximum: 5000, description: "Finished trim width in mm." },
            trim_height_mm: { type: "number", minimum: 10, maximum: 5000, description: "Finished trim height in mm." },
            bleed_mm: { type: "number", minimum: 0, maximum: 100, description: "Bleed per side in mm (default 3)." },
            safe_margin_mm: { type: "number", minimum: 0, maximum: 50, description: "Inner safe margin per side in mm (default 3)." },
            dpi: { type: "number", minimum: 72, maximum: 1200, description: "Output resolution in DPI (default 300)." },
          },
          required: ["trim_width_mm", "trim_height_mm"],
        },
        execute: async (rawArgs) => {
          try {
            const args = asPlainObject(rawArgs);
            const tw = args.trim_width_mm;
            const th = args.trim_height_mm;
            const bleed = args.bleed_mm === undefined ? 3 : args.bleed_mm;
            const safe = args.safe_margin_mm === undefined ? 3 : args.safe_margin_mm;
            const dpi = args.dpi === undefined ? 300 : args.dpi;
            if (
              typeof tw !== "number" || typeof th !== "number" || typeof bleed !== "number" ||
              typeof safe !== "number" || typeof dpi !== "number" ||
              !Number.isFinite(tw) || !Number.isFinite(th) || !Number.isFinite(bleed) ||
              !Number.isFinite(safe) || !Number.isFinite(dpi) ||
              tw < 10 || tw > 5000 || th < 10 || th > 5000 || bleed < 0 || bleed > 100 || safe < 0 || safe > 50 || dpi < 72 || dpi > 1200
            ) {
              return textResponse("Invalid bleed parameters: check mm bounds and DPI (72–1200).");
            }
            if (2 * safe >= tw || 2 * safe >= th) {
              return textResponse("Invalid safe_margin_mm: 2 × safe_margin_mm must be smaller than both trim dimensions.");
            }
            const bw = Number((tw + 2 * bleed).toFixed(2));
            const bh = Number((th + 2 * bleed).toFixed(2));
            const sw = Number(Math.max(0, tw - 2 * safe).toFixed(2));
            const sh = Number(Math.max(0, th - 2 * safe).toFixed(2));
            const ptW = Number(((bw / 25.4) * 72).toFixed(2));
            const ptH = Number(((bh / 25.4) * 72).toFixed(2));
            const pxW = Math.round((bw / 25.4) * dpi);
            const pxH = Math.round((bh / 25.4) * dpi);
            return textResponse(
              `TrimBox: ${tw}×${th} mm | BleedBox (+${bleed} mm/side): ${bw}×${bh} mm (${ptW}×${ptH} pt)\n` +
              `Safe Zone (-${safe} mm/side): ${sw}×${sh} mm\n` +
              `Raster Size @ ${dpi} DPI: ${pxW}×${pxH} px\n` +
              `Interactive Bleed Studio (SVG/PDF): https://www.purstech.com/tools/bleed-calculator\n` +
              `Inspect PDF Boxes: https://www.purstech.com/tools/pdf-prepress-box-inspector`
            );
          } catch {
            return textResponse("Unable to calculate print bleed dimensions.");
          }
        },
      },
      {
        name: "purstech_calculate_percentage",
        description:
          "Deterministic browser-local percentage calculator supporting percent_of, percent_change, and percent_off.",
        annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
        inputSchema: {
          type: "object",
          additionalProperties: false,
          properties: {
            mode: { type: "string", enum: ["percent_of", "percent_change", "percent_off"] },
            a: { type: "number", minimum: -1e15, maximum: 1e15 },
            b: { type: "number", minimum: -1e15, maximum: 1e15 },
          },
          required: ["mode", "a", "b"],
        },
        execute: async (rawArgs) => {
          try {
            const args = asPlainObject(rawArgs);
            const mode = typeof args.mode === "string" ? args.mode : "";
            const a = args.a;
            const b = args.b;
            if (
              typeof a !== "number" ||
              typeof b !== "number" ||
              !Number.isFinite(a) ||
              !Number.isFinite(b) ||
              Math.abs(a) > MAX_NUM_ABS ||
              Math.abs(b) > MAX_NUM_ABS
            ) {
              return textResponse("Invalid numeric inputs: a and b must be finite numbers within ±1e15.");
            }
            if (mode === "percent_of") {
              return textResponse(`${a}% of ${b} = ${Number(((a / 100) * b).toFixed(6))}`);
            }
            if (mode === "percent_change") {
              if (a === 0) return textResponse("Cannot compute percent change from 0.");
              const pct = ((b - a) / a) * 100;
              if (!Number.isFinite(pct)) return textResponse("Result overflow: values are out of computable range.");
              return textResponse(`Change from ${a} to ${b}: ${pct >= 0 ? "+" : ""}${Number(pct.toFixed(4))}%`);
            }
            if (mode === "percent_off") {
              const saved = (a * b) / 100;
              return textResponse(`${b}% off ${a} = ${Number((a - saved).toFixed(4))} (savings: ${Number(saved.toFixed(4))})`);
            }
            return textResponse("Invalid mode: use percent_of, percent_change, or percent_off.");
          } catch {
            return textResponse("Unable to evaluate percentage calculation.");
          }
        },
      },
      {
        name: "purstech_format_json",
        description: "Validate and format or minify a JSON string locally in the browser (up to 32 KB, max depth 20).",
        annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
        inputSchema: {
          type: "object",
          additionalProperties: false,
          properties: {
            json: { type: "string", minLength: 1, maxLength: 32768 },
            indent: { type: "number", enum: [0, 2, 4] },
          },
          required: ["json"],
        },
        execute: async (rawArgs) => {
          try {
            const args = asPlainObject(rawArgs);
            if (typeof args.json !== "string" || !args.json) {
              return textResponse("Missing required string parameter: json.");
            }
            if (encoder.encode(args.json).byteLength > MAX_JSON_INPUT_BYTES) {
              return textResponse("JSON input exceeds 32 KB limit.");
            }
            let indent = 2;
            if (args.indent !== undefined) {
              if (typeof args.indent !== "number" || (args.indent !== 0 && args.indent !== 2 && args.indent !== 4)) {
                return textResponse("Invalid indent: must be 0, 2, or 4.");
              }
              indent = args.indent;
            }
            let parsed: unknown;
            try {
              parsed = JSON.parse(args.json);
            } catch {
              return textResponse("Invalid JSON syntax.");
            }
            if (getMaxJsonDepth(parsed) > MAX_JSON_DEPTH) {
              return textResponse(`JSON nesting depth exceeds maximum of ${MAX_JSON_DEPTH}.`);
            }
            const formatted = JSON.stringify(parsed, null, indent);
            if (encoder.encode(formatted).byteLength > MAX_JSON_OUTPUT_BYTES) {
              return textResponse("Formatted JSON output exceeds 64 KB limit.");
            }
            return textResponse(formatted);
          } catch {
            return textResponse("Unable to format JSON input.");
          }
        },
      },
    ];

    for (const tool of tools) {
      try {
        Promise.resolve(mc.registerTool(tool, { signal: controller.signal })).catch(() => {});
        registeredNames.push(tool.name);
      } catch {
        // Silently ignore experimental browser WebMCP API differences
      }
    }

    return () => {
      controller.abort();
      if (typeof mc.unregisterTool === "function") {
        for (const name of registeredNames) {
          try {
            Promise.resolve(mc.unregisterTool(name)).catch(() => {});
          } catch {
            // Ignore cleanup errors if already unregistered via AbortSignal
          }
        }
      }
    };
  }, []);

  return null;
}
