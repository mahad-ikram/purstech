"use client";

import { useEffect } from "react";

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean };
  execute: (args: unknown) => Promise<{ content: Array<{ type: "text"; text: string }> }>;
}

interface NavigatorModelContext {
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

export default function WebMcpRegistrar() {
  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const mc = (navigator as Navigator & { modelContext?: NavigatorModelContext }).modelContext;
    if (!mc || typeof mc.registerTool !== "function") return;

    const controller = new AbortController();
    const encoder = new TextEncoder();
    const registeredNames: string[] = [];

    const tools: WebMcpToolDefinition[] = [
      {
        name: "purstech_find_tool",
        description:
          "Search PursTech's 76+ free browser-based utilities (AI image editing, SynthID/C2PA watermark removal, PDF tools, AdSense auditing, SEO, and developer tools) and return direct URLs.",
        annotations: { readOnlyHint: true },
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
              return textResponse("Browse all 76+ free PursTech browser utilities at https://www.purstech.com/tools");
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
        name: "purstech_calculate_percentage",
        description:
          "Deterministic browser-local percentage calculator supporting percent_of, percent_change, and percent_off.",
        annotations: { readOnlyHint: true },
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
        annotations: { readOnlyHint: true },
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
