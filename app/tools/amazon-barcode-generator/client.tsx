"use client";

import AdSlot from "@/components/AdSlot";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

// ─── Types & Constants ────────────────────────────────────────────────────────

type SymbologyId =
  | "code128"
  | "upca"
  | "upce"
  | "ean13"
  | "ean8"
  | "itf14"
  | "interleaved2of5"
  | "code39"
  | "code93"
  | "code2of5"
  | "msi";

type PresetId = "fnsku" | "upca" | "ean13" | "itf14" | "isbn5";
type RotationOpt = "N" | "R" | "L" | "I";
type AddonMode = "none" | "2" | "5";

interface SymbologyMeta {
  id: SymbologyId;
  label: string;
  group: string;
  placeholder: string;
  sample: string;
  supportsAddon?: boolean;
  defaultWidthMm: number;
  defaultHeightMm: number;
  minQuietMm: number;
  hint: string;
}

const SYMBOLOGIES: SymbologyMeta[] = [
  {
    id: "code128",
    label: "Code 128 (Amazon FBA FNSKU)",
    group: "Amazon & Logistics",
    placeholder: "X001ABC234",
    sample: "X001ABC234",
    defaultWidthMm: 50.8,
    defaultHeightMm: 25.4,
    minQuietMm: 6.35,
    hint: "Amazon FBA standard. FNSKUs start with X00 or B00 (10 alphanumeric chars).",
  },
  {
    id: "upca",
    label: "UPC-A (North America Retail)",
    group: "Retail POS",
    placeholder: "012345678905",
    sample: "012345678905",
    supportsAddon: true,
    defaultWidthMm: 37.29,
    defaultHeightMm: 25.93,
    minQuietMm: 2.97,
    hint: "11 or 12 digits (12th check digit is auto-verified).",
  },
  {
    id: "ean13",
    label: "EAN-13 (Global Retail / ISBN)",
    group: "Retail POS",
    placeholder: "9780141036144",
    sample: "5901234123457",
    supportsAddon: true,
    defaultWidthMm: 37.29,
    defaultHeightMm: 25.93,
    minQuietMm: 3.63,
    hint: "12 or 13 digits. Supports +2 (ISSN) and +5 (ISBN price) add-ons.",
  },
  {
    id: "upce",
    label: "UPC-E (Compact Retail)",
    group: "Retail POS",
    placeholder: "01234565",
    sample: "01234565",
    supportsAddon: true,
    defaultWidthMm: 22.11,
    defaultHeightMm: 25.93,
    minQuietMm: 2.97,
    hint: "6, 7, or 8 digits starting with 0 or 1 for small packaging.",
  },
  {
    id: "ean8",
    label: "EAN-8 (Small Packaging)",
    group: "Retail POS",
    placeholder: "96385074",
    sample: "96385074",
    supportsAddon: true,
    defaultWidthMm: 26.73,
    defaultHeightMm: 21.31,
    minQuietMm: 2.31,
    hint: "7 or 8 digits for small consumer goods with limited label area.",
  },
  {
    id: "itf14",
    label: "ITF-14 (Master Shipping Carton)",
    group: "Amazon & Logistics",
    placeholder: "10012345678902",
    sample: "10012345678902",
    defaultWidthMm: 152.4,
    defaultHeightMm: 41.4,
    minQuietMm: 10.16,
    hint: "13 or 14 digits with protective bearer bars for corrugated cartons.",
  },
  {
    id: "interleaved2of5",
    label: "Interleaved 2 of 5 (ITF)",
    group: "Industrial & Warehouse",
    placeholder: "1234567890",
    sample: "1234567890",
    defaultWidthMm: 60,
    defaultHeightMm: 25,
    minQuietMm: 6.35,
    hint: "Numeric-only pairs (even digit count) for warehouse distribution.",
  },
  {
    id: "code39",
    label: "Code 39 (Asset & Inventory)",
    group: "Industrial & Warehouse",
    placeholder: "SKU-2026-A1",
    sample: "SKU-2026-A1",
    defaultWidthMm: 65,
    defaultHeightMm: 22,
    minQuietMm: 6.35,
    hint: "Uppercase A-Z, 0-9, and - . $ / + % space.",
  },
  {
    id: "code93",
    label: "Code 93 (Compact Alphanumeric)",
    group: "Industrial & Warehouse",
    placeholder: "PURS-9301",
    sample: "PURS-9301",
    defaultWidthMm: 55,
    defaultHeightMm: 22,
    minQuietMm: 6.35,
    hint: "Higher-density alphanumeric alternative to Code 39.",
  },
  {
    id: "code2of5",
    label: "Code 2 of 5 (Industrial 25)",
    group: "Industrial & Warehouse",
    placeholder: "48291034",
    sample: "48291034",
    defaultWidthMm: 58,
    defaultHeightMm: 22,
    minQuietMm: 6.35,
    hint: "Numeric-only discrete 1D barcode for industrial tags.",
  },
  {
    id: "msi",
    label: "MSI Plessey (Shelf & Warehouse)",
    group: "Industrial & Warehouse",
    placeholder: "0123456789",
    sample: "0123456789",
    defaultWidthMm: 55,
    defaultHeightMm: 20,
    minQuietMm: 6.35,
    hint: "Numeric-only symbology for retail shelf labels and inventory bins.",
  },
];

const PRESETS: { id: PresetId; label: string; icon: string; sym: SymbologyId }[] = [
  { id: "fnsku", label: "Amazon FBA FNSKU", icon: "📦", sym: "code128" },
  { id: "upca", label: "Retail UPC-A", icon: "🛒", sym: "upca" },
  { id: "ean13", label: "Global EAN-13", icon: "🌍", sym: "ean13" },
  { id: "itf14", label: "Carton ITF-14", icon: "🚚", sym: "itf14" },
  { id: "isbn5", label: "Book ISBN +5", icon: "📚", sym: "ean13" },
];

const RELATED_TOOLS = [
  { icon: "🔬", name: "Prepress QC Inspector", slug: "prepress-qc-inspector" },
  { icon: "🔲", name: "QR Code Generator", slug: "qr-code-generator" },
  { icon: "📐", name: "Image Resizer", slug: "image-resizer" },
  { icon: "📄", name: "PDF Merger", slug: "pdf-merger" },
  { icon: "🎨", name: "Color Code Converter", slug: "color-code-converter" },
];

const FAQ = [
  {
    q: "What barcode format does Amazon FBA require for FNSKU labels?",
    a: "Amazon FBA requires Code 128A (or Code 128 auto) for FNSKU labels, printed in pure black ink on a white non-reflective label with at least 6.35 mm (0.25 in) left/right quiet zones and 3.175 mm (0.125 in) top/bottom margins, alongside the FNSKU string, product title, and condition.",
  },
  {
    q: "What is the difference between FNSKU, UPC-A, EAN-13, and ITF-14?",
    a: "FNSKU (Code 128) identifies your specific seller inventory inside Amazon warehouses. UPC-A (12 digits) and EAN-13 (13 digits) are GS1 point-of-sale barcodes on consumer retail packaging. ITF-14 (14 digits with thick bearer bars) is designed for corrugated master shipping cartons.",
  },
  {
    q: "Why do printed barcodes fail to scan at warehouses or checkout?",
    a: "Most scan failures come from cramped quiet zones (blank white margins around the bars), low color contrast (colored bars or glossy/metallic packaging), low-resolution raster PNGs, or printing PDF sheets with 'Fit to Page' turned on instead of '100% / Actual Size'.",
  },
  {
    q: "Can I print Avery 5160 30-up FNSKU sheets directly from this tool?",
    a: "Yes. Click Download 30-Up PDF (Avery 5160 US Letter) or 24-Up A4 PDF to generate an exact PostScript-point print sheet locally in your browser. Always print at 100% Actual Size.",
  },
  {
    q: "Are my SKUs or FNSKU codes uploaded to any server?",
    a: "No. All vector SVG, 300 DPI PNG, and multi-up PDF generation executes 100% inside your browser using JavaScript. Your product codes and titles never leave your device.",
  },
  {
    q: "How do supplemental +2 and +5 digits work on EAN-13 and UPC-A?",
    a: "Supplemental add-ons place a smaller 2-digit (magazine issue number) or 5-digit (book price code, e.g., 51999 for $19.99) barcode immediately to the right of an EAN-13 or UPC-A barcode.",
  },
];

// ─── Security & Math Helpers ──────────────────────────────────────────────────

function toWinAnsiSafe(str: string): string {
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .trim();
}

function safeHex6(hex: string, fallback: string): string {
  const clean = hex.trim().replace(/^#/, "");
  return /^[0-9a-fA-F]{6}$/.test(clean) ? clean : fallback;
}

function safeFileSlug(str: string): string {
  const cleaned = str.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
  return cleaned || "barcode";
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function hexLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = hexLuminance(fg);
  const l2 = hexLuminance(bg);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

interface ComplianceResult {
  level: "pass" | "warn" | "fail";
  headline: string;
  notes: string[];
}

function evaluateCompliance(
  sym: SymbologyMeta,
  code: string,
  addonMode: AddonMode,
  addonDigits: string,
  quietMm: number,
  widthMm: number,
  fgHex: string,
  bgHex: string,
  isFbaMode: boolean
): ComplianceResult {
  const notes: string[] = [];
  let level: "pass" | "warn" | "fail" = "pass";
  const trimmed = code.trim();

  if (!trimmed) {
    return { level: "fail", headline: "Enter a barcode value to validate", notes: ["Input cannot be empty."] };
  }

  // Format checks
  if (sym.id === "upca" && !/^\d{11,12}$/.test(trimmed)) {
    level = "fail";
    notes.push("UPC-A requires 11 or 12 numeric digits.");
  } else if (sym.id === "ean13" && !/^\d{12,13}$/.test(trimmed)) {
    level = "fail";
    notes.push("EAN-13 requires 12 or 13 numeric digits.");
  } else if (sym.id === "ean8" && !/^\d{7,8}$/.test(trimmed)) {
    level = "fail";
    notes.push("EAN-8 requires 7 or 8 numeric digits.");
  } else if (sym.id === "upce" && !/^[01]\d{5,7}$/.test(trimmed)) {
    level = "fail";
    notes.push("UPC-E requires 6–8 digits starting with 0 or 1.");
  } else if (sym.id === "itf14" && !/^\d{13,14}$/.test(trimmed)) {
    level = "fail";
    notes.push("ITF-14 requires 13 or 14 numeric digits.");
  } else if (sym.id === "interleaved2of5" && (!/^\d+$/.test(trimmed) || trimmed.length % 2 !== 0)) {
    level = "fail";
    notes.push("Interleaved 2 of 5 requires an even number of numeric digits.");
  } else if ((sym.id === "code2of5" || sym.id === "msi") && !/^\d+$/.test(trimmed)) {
    level = "fail";
    notes.push(`${sym.label} accepts numeric digits (0–9) only.`);
  }

  if (sym.supportsAddon && addonMode !== "none") {
    const reqLen = addonMode === "2" ? 2 : 5;
    if (!new RegExp(`^\\d{${reqLen}}$`).test(addonDigits.trim())) {
      level = "fail";
      notes.push(`Supplemental +${reqLen} add-on requires exactly ${reqLen} digits.`);
    }
  }

  // Contrast check (GS1 / ISO 15416 demands high dark-on-light contrast)
  const cr = contrastRatio(fgHex, bgHex);
  const fgLum = hexLuminance(fgHex);
  const bgLum = hexLuminance(bgHex);
  if (fgLum >= bgLum || cr < 7) {
    level = "fail";
    notes.push(`Low/inverted contrast (${cr.toFixed(1)}:1). Use pure black bars (#000000) on white (#FFFFFF).`);
  } else if (cr < 15) {
    if (level === "pass") level = "warn";
    notes.push(`Contrast is ${cr.toFixed(1)}:1. Pure #000000 on #FFFFFF (21:1) gives highest scan grade.`);
  }

  // Quiet zone check
  if (quietMm < sym.minQuietMm) {
    if (level === "pass") level = "warn";
    notes.push(`Quiet zone (${quietMm.toFixed(1)} mm) is below recommended ${sym.minQuietMm} mm minimum.`);
  }

  // Amazon FBA specific guidance
  if (isFbaMode && sym.id === "code128") {
    if (!/^(X00|B00)[A-Z0-9]{7}$/i.test(trimmed)) {
      if (level === "pass") level = "warn";
      notes.push("Standard Amazon FNSKUs are 10 characters starting with X00 or B00.");
    }
    if (widthMm < 25.4 || widthMm > 76.2) {
      if (level === "pass") level = "warn";
      notes.push("Amazon FBA label width should stay between 25.4 mm (1 in) and 76.2 mm (3 in).");
    }
  }

  if (notes.length === 0) {
    notes.push(
      `Passes format, quiet zone (${quietMm.toFixed(1)} mm), and contrast (${cr.toFixed(1)}:1) checks.`
    );
  }

  const headline =
    level === "pass"
      ? isFbaMode
        ? "Amazon FBA Ready"
        : "Print & Scan Ready"
      : level === "warn"
      ? "Review Prepress Warning"
      : "Fix Compliance Error";

  return { level, headline, notes };
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AmazonBarcodeGeneratorClient({
  children,
}: {
  children?: React.ReactNode;
}) {
  useTrackTool("amazon-barcode-generator", "print");

  // Core controls (Hick's Law — 4 clean primary controls above the fold)
  const [preset, setPreset] = useState<PresetId>("fnsku");
  const [symbology, setSymbology] = useState<SymbologyId>("code128");
  const [codeValue, setCodeValue] = useState("X001ABC234");
  const [productTitle, setProductTitle] = useState("Organic Matcha Green Tea Powder — 250g Tin");
  const [itemCondition, setItemCondition] = useState("New");
  const [showFbaMeta, setShowFbaMeta] = useState(true);

  // Supplemental digits (+2 / +5)
  const [addonMode, setAddonMode] = useState<AddonMode>("none");
  const [addonDigits, setAddonDigits] = useState("51999");

  // Pro Prepress Drawer (Progressive Disclosure)
  const [showProDrawer, setShowProDrawer] = useState(false);
  const [widthMm, setWidthMm] = useState(50.8);
  const [heightMm, setHeightMm] = useState(25.4);
  const [quietMm, setQuietMm] = useState(6.35);
  const [includeText, setIncludeText] = useState(true);
  const [rotation, setRotation] = useState<RotationOpt>("N");
  const [fgColor, setFgColor] = useState("#000000");
  const [bgColor, setBgColor] = useState("#FFFFFF");

  // Render state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [svgOutput, setSvgOutput] = useState<string>("");
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const symMeta = useMemo(
    () => SYMBOLOGIES.find((s) => s.id === symbology) ?? SYMBOLOGIES[0],
    [symbology]
  );

  const compliance = useMemo(
    () =>
      evaluateCompliance(
        symMeta,
        codeValue,
        addonMode,
        addonDigits,
        quietMm,
        widthMm,
        fgColor,
        bgColor,
        showFbaMeta && symbology === "code128"
      ),
    [symMeta, codeValue, addonMode, addonDigits, quietMm, widthMm, fgColor, bgColor, showFbaMeta, symbology]
  );

  // Apply one-click preset
  const applyPreset = useCallback((p: PresetId) => {
    setPreset(p);
    if (p === "fnsku") {
      setSymbology("code128");
      setCodeValue("X001ABC234");
      setProductTitle("Organic Matcha Green Tea Powder — 250g Tin");
      setItemCondition("New");
      setShowFbaMeta(true);
      setAddonMode("none");
      setWidthMm(50.8);
      setHeightMm(25.4);
      setQuietMm(6.35);
    } else if (p === "upca") {
      setSymbology("upca");
      setCodeValue("012345678905");
      setShowFbaMeta(false);
      setAddonMode("none");
      setWidthMm(37.29);
      setHeightMm(25.93);
      setQuietMm(3.5);
    } else if (p === "ean13") {
      setSymbology("ean13");
      setCodeValue("5901234123457");
      setShowFbaMeta(false);
      setAddonMode("none");
      setWidthMm(37.29);
      setHeightMm(25.93);
      setQuietMm(4.0);
    } else if (p === "itf14") {
      setSymbology("itf14");
      setCodeValue("10012345678902");
      setShowFbaMeta(false);
      setAddonMode("none");
      setWidthMm(152.4);
      setHeightMm(41.4);
      setQuietMm(10.2);
    } else if (p === "isbn5") {
      setSymbology("ean13");
      setCodeValue("9780141036144");
      setShowFbaMeta(false);
      setAddonMode("5");
      setAddonDigits("51999");
      setWidthMm(48.0);
      setHeightMm(25.93);
      setQuietMm(4.0);
    }
    setFgColor("#000000");
    setBgColor("#FFFFFF");
    setRotation("N");
  }, []);

  const handleSymbologyChange = (nextId: SymbologyId) => {
    const meta = SYMBOLOGIES.find((s) => s.id === nextId);
    setSymbology(nextId);
    if (meta) {
      setCodeValue(meta.sample);
      setWidthMm(meta.defaultWidthMm);
      setHeightMm(meta.defaultHeightMm);
      setQuietMm(Math.max(meta.minQuietMm, 4));
      if (!meta.supportsAddon) setAddonMode("none");
      setShowFbaMeta(nextId === "code128");
    }
  };

  // Build exact encoded text (including +2/+5 add-on when enabled)
  const effectiveText = useMemo(() => {
    const base = codeValue.trim().slice(0, 80);
    if (symMeta.supportsAddon && addonMode !== "none" && addonDigits.trim()) {
      return `${base} ${addonDigits.trim().slice(0, 5)}`;
    }
    return base;
  }, [codeValue, symMeta.supportsAddon, addonMode, addonDigits]);

  // Render live barcode using Turbopack-safe dynamic import of bwip-js/browser
  useEffect(() => {
    let cancelled = false;
    async function renderBarcode() {
      const canvas = canvasRef.current;
      if (!canvas || !effectiveText) return;
      try {
        const bwipMod = await import("bwip-js/browser");
        const bwipjs = (bwipMod as { default?: typeof bwipMod }).default ?? bwipMod;
        if (cancelled) return;

        const padPx = Math.max(4, Math.round(quietMm * 2.835));
        const opts: Record<string, unknown> = {
          bcid: symbology,
          text: effectiveText,
          scale: 3,
          height: Math.max(8, Math.round(heightMm * 0.65)),
          includetext: includeText,
          textxalign: "center",
          rotate: rotation,
          paddingwidth: padPx,
          paddingheight: Math.max(4, Math.round(padPx * 0.6)),
          barcolor: safeHex6(fgColor, "000000"),
          backgroundcolor: safeHex6(bgColor, "FFFFFF"),
        };

        bwipjs.toCanvas(canvas, opts as Parameters<typeof bwipjs.toCanvas>[1]);

        // Generate print-ready vector SVG with explicit physical mm dimensions
        const rawSvg = bwipjs.toSVG(opts as Parameters<typeof bwipjs.toSVG>[0]);
        const vbMatch = rawSvg.match(/viewBox="([^"]+)"/);
        const vb = vbMatch ? vbMatch[1] : "0 0 200 100";
        const parts = vb.split(/\s+/).map(Number);
        const vbW = parts[2] || 200;
        const vbH = parts[3] || 100;

        // Add FBA title/condition footer cleanly inside physical-mm SVG when enabled
        const extraMm = showFbaMeta && symbology === "code128" ? 9 : 0;
        const totalHeightMm = Number((heightMm + extraMm).toFixed(2));
        const innerBody = rawSvg
          .replace(/^[\s\S]*?<svg[^>]*>/i, "")
          .replace(/<\/svg>\s*$/i, "");

        const extraUnits = extraMm > 0 ? Math.round((extraMm / heightMm) * vbH) : 0;
        const finalVbH = vbH + extraUnits;
        const safeTitle = escapeXml(productTitle.trim().slice(0, 64));
        const safeCond = escapeXml(itemCondition.trim().slice(0, 24));

        const fbaSvgFooter =
          extraUnits > 0
            ? `<text x="${(vbW / 2).toFixed(1)}" y="${(vbH + extraUnits * 0.42).toFixed(
                1
              )}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${Math.max(
                7,
                Math.round(extraUnits * 0.34)
              )}" fill="#${safeHex6(fgColor, "000000")}">${safeTitle}</text>` +
              `<text x="${(vbW / 2).toFixed(1)}" y="${(vbH + extraUnits * 0.82).toFixed(
                1
              )}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${Math.max(
                7,
                Math.round(extraUnits * 0.32)
              )}" fill="#${safeHex6(fgColor, "000000")}">${safeCond}</text>`
            : "";

        const physicalSvg =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<svg xmlns="http://www.w3.org/2000/svg" width="${widthMm.toFixed(
            2
          )}mm" height="${totalHeightMm.toFixed(
            2
          )}mm" viewBox="0 0 ${vbW} ${finalVbH}">\n` +
          `<rect width="100%" height="100%" fill="#${safeHex6(bgColor, "FFFFFF")}" />\n` +
          `${innerBody}\n${fbaSvgFooter}\n</svg>`;

        if (!cancelled) {
          setSvgOutput(physicalSvg);
          setRenderError(null);
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          setRenderError(msg.replace(/^bwipp\.[^:]+:\s*/i, ""));
        }
      }
    }
    renderBarcode();
    return () => {
      cancelled = true;
    };
  }, [
    effectiveText,
    symbology,
    widthMm,
    heightMm,
    quietMm,
    includeText,
    rotation,
    fgColor,
    bgColor,
    showFbaMeta,
    productTitle,
    itemCondition,
  ]);

  // Download physical-mm SVG
  const downloadSvg = () => {
    if (!svgOutput) return;
    const blob = new Blob([svgOutput], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purstech-${symbology}-${safeFileSlug(codeValue)}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Copy SVG markup
  const copySvg = async () => {
    if (!svgOutput) return;
    try {
      await navigator.clipboard.writeText(svgOutput);
      setCopiedSvg(true);
      setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  // Download 300 DPI PNG
  const downloadPng = () => {
    const src = canvasRef.current;
    if (!src || src.width === 0 || src.height === 0) return;
    const out = document.createElement("canvas");
    const extraPx = showFbaMeta && symbology === "code128" ? 76 : 0;
    out.width = src.width;
    out.height = src.height + extraPx;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = `#${safeHex6(bgColor, "FFFFFF")}`;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(src, 0, 0);
    if (extraPx > 0) {
      ctx.fillStyle = `#${safeHex6(fgColor, "000000")}`;
      ctx.textAlign = "center";
      ctx.font = "600 18px Arial, sans-serif";
      ctx.fillText(productTitle.trim().slice(0, 56), out.width / 2, src.height + 28);
      ctx.font = "700 17px Arial, sans-serif";
      ctx.fillText(itemCondition.trim().slice(0, 24), out.width / 2, src.height + 56);
    }
    out.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-${symbology}-${safeFileSlug(codeValue)}-300dpi.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  // Download Multi-Up Printable PDF (Avery 5160 30-up US Letter or 24-up A4)
  const downloadSheetPdf = async (sheet: "avery5160" | "a4_24up") => {
    const src = canvasRef.current;
    if (!src || pdfBusy) return;
    setPdfBusy(true);
    try {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      // Exact PostScript points (1 in = 72 pt, 1 mm = 2.83464567 pt)
      const isLetter = sheet === "avery5160";
      const pageW = isLetter ? 612 : 595.28;
      const pageH = isLetter ? 792 : 841.89;
      const page = pdfDoc.addPage([pageW, pageH]);

      const pngBytes = await new Promise<ArrayBuffer>((resolve, reject) => {
        src.toBlob((b) => {
          if (!b) return reject(new Error("Canvas export failed"));
          b.arrayBuffer().then(resolve, reject);
        }, "image/png");
      });
      const pngImage = await pdfDoc.embedPng(pngBytes);

      const cols = 3;
      const rows = isLetter ? 10 : 8;
      const marginX = isLetter ? 13.5 : 19.8; // Avery 5160: 0.1875"
      const marginTop = isLetter ? 36 : 36; // Avery 5160: 0.5"
      const colGap = isLetter ? 9 : 7; // Avery 5160: 0.125"
      const labelW = isLetter ? 189 : 180.5; // Avery 5160: 2.625"
      const labelH = isLetter ? 72 : 96; // Avery 5160: 1.0"

      const safeTitle = toWinAnsiSafe(productTitle).slice(0, 44);
      const safeCond = toWinAnsiSafe(itemCondition).slice(0, 20);
      const includeMeta = showFbaMeta && symbology === "code128";

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = marginX + c * (labelW + colGap);
          const yTop = pageH - marginTop - r * labelH;
          const padX = 10;
          const availW = labelW - padX * 2;
          const availH = includeMeta ? labelH - 26 : labelH - 12;
          const scale = Math.min(availW / pngImage.width, availH / pngImage.height);
          const drawW = pngImage.width * scale;
          const drawH = pngImage.height * scale;
          const drawX = x + (labelW - drawW) / 2;
          const drawY = yTop - 6 - drawH;

          page.drawImage(pngImage, { x: drawX, y: drawY, width: drawW, height: drawH });

          if (includeMeta) {
            const titleW = font.widthOfTextAtSize(safeTitle, 6.5);
            page.drawText(safeTitle, {
              x: x + Math.max(4, (labelW - titleW) / 2),
              y: yTop - labelH + 14,
              size: 6.5,
              font,
              color: rgb(0, 0, 0),
            });
            const condW = boldFont.widthOfTextAtSize(safeCond, 7);
            page.drawText(safeCond, {
              x: x + Math.max(4, (labelW - condW) / 2),
              y: yTop - labelH + 5,
              size: 7,
              font: boldFont,
              color: rgb(0, 0, 0),
            });
          }
        }
      }

      // Print-scale accuracy notice in bottom margin
      page.drawText(
        "PursTech Barcode Studio - Print at 100% Actual Size (Do NOT enable Fit-to-Page). Test-scan 1 label before mass printing.",
        { x: 36, y: 12, size: 7, font, color: rgb(0.35, 0.35, 0.35) }
      );

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-${sheet}-${safeFileSlug(codeValue)}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not generate PDF label sheet.";
      setRenderError(`PDF export failed: ${msg.slice(0, 120)}`);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B13] text-white flex flex-col w-full min-w-0">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-white/5 bg-[#0B0B13]/90 backdrop-blur-md w-full">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/tools" className="text-sm text-gray-400 hover:text-white transition-colors font-medium">
              All Tools
            </Link>
            <Link href="/categories/print" className="hidden sm:inline text-sm text-[#A78BFA] hover:text-white transition-colors font-medium">
              Print &amp; Packaging
            </Link>
            <Link href="/blog" className="hidden sm:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">
              Blog
            </Link>
            <Link href="/blog/amazon-fnsku-barcode-requirements" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0">
              FBA Guide 📖
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-10 flex-grow w-full min-w-0">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-6 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-gray-300 transition-colors">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-300 transition-colors">Tools</Link>
          <span aria-hidden="true">›</span>
          <Link href="/categories/print" className="hover:text-gray-300 transition-colors">Print &amp; Packaging</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300">Amazon FBA &amp; Retail Barcode Studio</span>
        </nav>

        {/* Server-rendered Hero */}
        {children}

        {/* One-Click Use-Case Presets */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 mr-1">
            Quick Presets:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                preset === p.id
                  ? "bg-[#6C3AFF] text-white border-[#6C3AFF] shadow-lg shadow-[#6C3AFF]/20"
                  : "bg-[#12121F] text-gray-300 border-white/10 hover:border-[#6C3AFF]/50"
              }`}
            >
              {p.icon} {p.label}
            </button>
          ))}
        </div>

        {/* Desktop-First Split-Pane Pro Studio */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-w-0 w-full">
          {/* LEFT: Core Controls (5 cols) */}
          <div className="lg:col-span-5 bg-[#12121F] border border-white/10 rounded-2xl p-6 space-y-5 min-w-0">
            <div>
              <label htmlFor="sym-select" className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">
                1. Barcode Symbology (11 Retail &amp; Logistics Types)
              </label>
              <select
                id="sym-select"
                value={symbology}
                onChange={(e) => handleSymbologyChange(e.target.value as SymbologyId)}
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm focus:outline-none focus:border-[#6C3AFF]"
              >
                {SYMBOLOGIES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1.5">{symMeta.hint}</p>
            </div>

            <div>
              <label htmlFor="barcode-input" className="block text-xs font-semibold text-gray-400 mb-1.5 uppercase tracking-wider">
                2. Barcode Value / FNSKU / GTIN
              </label>
              <input
                id="barcode-input"
                type="text"
                maxLength={80}
                value={codeValue}
                onChange={(e) => setCodeValue(e.target.value)}
                placeholder={symMeta.placeholder}
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/10 text-white font-mono text-base tracking-wide focus:outline-none focus:border-[#6C3AFF]"
              />
            </div>

            {/* Supplemental Digits (+2 / +5) for Retail POS */}
            {symMeta.supportsAddon && (
              <div className="p-3.5 rounded-xl bg-[#0A0A14] border border-white/5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Supplemental Digits (ISBN / ISSN)
                  </span>
                  <div className="flex gap-1.5">
                    {(["none", "2", "5"] as AddonMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setAddonMode(m)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          addonMode === m
                            ? "bg-[#6C3AFF] text-white"
                            : "bg-white/5 text-gray-400 hover:text-white"
                        }`}
                      >
                        {m === "none" ? "None" : `+${m}`}
                      </button>
                    ))}
                  </div>
                </div>
                {addonMode !== "none" && (
                  <input
                    type="text"
                    maxLength={addonMode === "2" ? 2 : 5}
                    value={addonDigits}
                    onChange={(e) => setAddonDigits(e.target.value.replace(/\D/g, ""))}
                    placeholder={addonMode === "2" ? "05 (issue)" : "51999 ($19.99)"}
                    className="w-full px-3 py-2 rounded-lg bg-[#12121F] border border-white/10 text-white font-mono text-sm focus:outline-none focus:border-[#6C3AFF]"
                  />
                )}
              </div>
            )}

            {/* Amazon FBA Label Metadata */}
            {symbology === "code128" && (
              <div className="p-3.5 rounded-xl bg-[#0A0A14] border border-white/5 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-semibold text-gray-300">
                    Include Amazon FBA Title &amp; Condition
                  </span>
                  <input
                    type="checkbox"
                    checked={showFbaMeta}
                    onChange={(e) => setShowFbaMeta(e.target.checked)}
                    className="accent-[#6C3AFF] w-4 h-4"
                  />
                </label>
                {showFbaMeta && (
                  <>
                    <input
                      type="text"
                      maxLength={64}
                      value={productTitle}
                      onChange={(e) => setProductTitle(e.target.value)}
                      placeholder="Short Product Title (max 64 chars)"
                      className="w-full px-3 py-2 rounded-lg bg-[#12121F] border border-white/10 text-white text-xs focus:outline-none focus:border-[#6C3AFF]"
                    />
                    <input
                      type="text"
                      maxLength={24}
                      value={itemCondition}
                      onChange={(e) => setItemCondition(e.target.value)}
                      placeholder="Condition (e.g., New)"
                      className="w-full px-3 py-2 rounded-lg bg-[#12121F] border border-white/10 text-white text-xs focus:outline-none focus:border-[#6C3AFF]"
                    />
                  </>
                )}
              </div>
            )}

            {/* Collapsible Pro Prepress Drawer (Progressive Disclosure) */}
            <div className="border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => setShowProDrawer((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#A78BFA] hover:text-white cursor-pointer py-1"
              >
                <span>Pro Prepress Settings (mm, Quiet Zone, Rotation)</span>
                <span>{showProDrawer ? "− Hide" : "+ Expand"}</span>
              </button>

              {showProDrawer && (
                <div className="mt-3 space-y-3.5 pt-2">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-1">Width (mm)</label>
                      <input
                        type="number"
                        min={15}
                        max={220}
                        step={0.5}
                        value={widthMm}
                        onChange={(e) => setWidthMm(Math.min(250, Math.max(15, Number(e.target.value) || 37)))}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0A0A14] border border-white/10 text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-1">Height (mm)</label>
                      <input
                        type="number"
                        min={10}
                        max={120}
                        step={0.5}
                        value={heightMm}
                        onChange={(e) => setHeightMm(Math.min(150, Math.max(10, Number(e.target.value) || 25)))}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0A0A14] border border-white/10 text-white text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-1">Quiet (mm)</label>
                      <input
                        type="number"
                        min={0}
                        max={25}
                        step={0.25}
                        value={quietMm}
                        onChange={(e) => setQuietMm(Math.min(30, Math.max(0, Number(e.target.value) || 0)))}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0A0A14] border border-white/10 text-white text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-1">Bar Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={fgColor}
                          onChange={(e) => setFgColor(e.target.value)}
                          className="w-8 h-8 rounded bg-transparent cursor-pointer"
                        />
                        <span className="text-xs font-mono text-gray-300">{fgColor.toUpperCase()}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] text-gray-400 mb-1">Background</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={bgColor}
                          onChange={(e) => setBgColor(e.target.value)}
                          className="w-8 h-8 rounded bg-transparent cursor-pointer"
                        />
                        <span className="text-xs font-mono text-gray-300">{bgColor.toUpperCase()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeText}
                        onChange={(e) => setIncludeText(e.target.checked)}
                        className="accent-[#6C3AFF]"
                      />
                      Human-Readable Text
                    </label>
                    <select
                      value={rotation}
                      onChange={(e) => setRotation(e.target.value as RotationOpt)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0A0A14] border border-white/10 text-xs text-white"
                    >
                      <option value="N">0° Normal</option>
                      <option value="R">90° Right</option>
                      <option value="L">270° Left</option>
                      <option value="I">180° Inverted</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Live Preview Stage & Traffic-Light Validator (7 cols) */}
          <div className="lg:col-span-7 bg-[#12121F] border border-white/10 rounded-2xl p-6 flex flex-col justify-between min-w-0">
            <div>
              {/* Traffic-Light Compliance Pill */}
              <div
                className={`rounded-xl px-4 py-3 mb-5 border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                  renderError || compliance.level === "fail"
                    ? "bg-red-500/10 border-red-500/30 text-red-300"
                    : compliance.level === "warn"
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                    : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                }`}
              >
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider">
                    {renderError
                      ? "✕ Encoding Error"
                      : compliance.level === "pass"
                      ? `✓ ${compliance.headline}`
                      : compliance.level === "warn"
                      ? `⚠ ${compliance.headline}`
                      : `✕ ${compliance.headline}`}
                  </div>
                  <p className="text-xs opacity-90 mt-0.5">
                    {renderError ?? compliance.notes[0]}
                  </p>
                </div>
                <span className="text-[11px] font-mono bg-black/30 px-2.5 py-1 rounded-lg flex-shrink-0">
                  {widthMm.toFixed(1)} × {heightMm.toFixed(1)} mm
                </span>
              </div>

              {/* Fixed-Height Print Proof Stage (CLS < 0.02) */}
              <div className="min-h-[290px] rounded-xl bg-white p-6 flex flex-col items-center justify-center border border-white/10 overflow-x-auto">
                <canvas
                  ref={canvasRef}
                  aria-label={`Live ${symMeta.label} barcode preview`}
                  className="max-w-full h-auto"
                />
                {showFbaMeta && symbology === "code128" && !renderError && (
                  <div className="mt-2 text-center text-black leading-tight">
                    <div className="text-xs font-semibold max-w-[340px] truncate">
                      {productTitle || "Product Title"}
                    </div>
                    <div className="text-xs font-bold mt-0.5">{itemCondition || "New"}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Primary Export Actions (Fitts's Law) */}
            <div className="mt-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={downloadSvg}
                  disabled={!!renderError || !svgOutput}
                  className="py-3.5 px-4 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE0] disabled:opacity-40 text-white font-bold text-sm transition-all cursor-pointer shadow-lg shadow-[#6C3AFF]/20"
                >
                  Download Vector SVG ({widthMm.toFixed(1)} mm)
                </button>
                <button
                  type="button"
                  onClick={() => downloadSheetPdf("avery5160")}
                  disabled={!!renderError || pdfBusy}
                  className="py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-sm transition-all cursor-pointer"
                >
                  {pdfBusy ? "Building PDF..." : "Download Avery 5160 (30-Up PDF)"}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={downloadPng}
                  disabled={!!renderError}
                  className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-gray-200 text-xs font-semibold border border-white/10 cursor-pointer"
                >
                  300 DPI PNG
                </button>
                <button
                  type="button"
                  onClick={() => downloadSheetPdf("a4_24up")}
                  disabled={!!renderError || pdfBusy}
                  className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-gray-200 text-xs font-semibold border border-white/10 cursor-pointer"
                >
                  A4 24-Up PDF
                </button>
                <button
                  type="button"
                  onClick={copySvg}
                  disabled={!!renderError || !svgOutput}
                  className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-gray-200 text-xs font-semibold border border-white/10 cursor-pointer"
                >
                  {copiedSvg ? "✓ Copied SVG" : "Copy SVG Code"}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-gray-500">
                <span>🔒 100% Private — Processed locally in your browser (0 uploads)</span>
                <span>Prepress Notice: Always test-scan 1 physical label before mass printing.</span>
              </div>
            </div>
          </div>
        </div>

        {/* Phase 2B AdSense Slot (>= 40px buffer via my-10) */}
        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* AEO / AIO / GEO Direct Answer Box */}
        <section className="bg-[#12121F] border border-[#6C3AFF]/25 rounded-2xl p-6 mb-10">
          <h2 className="text-xl font-bold text-white mb-2">
            What Makes an Amazon FBA or GS1 Retail Barcode Print-Ready?
          </h2>
          <p className="text-sm text-gray-300 leading-relaxed">
            A print-ready retail or Amazon FBA barcode requires three technical specs: the
            correct symbology (<strong>Code 128</strong> for FNSKUs, <strong>UPC-A/EAN-13</strong>{" "}
            for retail POS, or <strong>ITF-14</strong> for master cartons), pure black bars
            on a matte white background (21:1 contrast), and unobstructed{" "}
            <strong>quiet zones</strong> (at least 6.35 mm left/right for FBA) exported in
            exact physical millimeters so printers never rescale bar widths.
          </p>
        </section>

        {/* 4-Column Specification & Comparison Table (AIO / GEO Extractable) */}
        <section className="mb-10">
          <h2 className="text-2xl font-bold text-white mb-4">
            Amazon FNSKU vs. UPC-A vs. EAN-13 vs. ITF-14 Comparison
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#12121F]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-white/5 text-gray-200">
                  <th className="p-3.5 font-bold">Barcode Standard</th>
                  <th className="p-3.5 font-bold">Primary Use Case</th>
                  <th className="p-3.5 font-bold">Nominal Size (mm)</th>
                  <th className="p-3.5 font-bold">Min Quiet Zone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-300">
                <tr>
                  <td className="p-3.5 font-semibold text-white">Amazon FNSKU (Code 128)</td>
                  <td className="p-3.5">Seller-specific FBA unit labels (X00 / B00)</td>
                  <td className="p-3.5 font-mono">50.8 × 25.4 mm (2×1 in)</td>
                  <td className="p-3.5">6.35 mm H / 3.18 mm V</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-white">UPC-A (12-digit)</td>
                  <td className="p-3.5">US &amp; Canada retail checkout POS</td>
                  <td className="p-3.5 font-mono">37.29 × 25.93 mm</td>
                  <td className="p-3.5">2.97 mm (9X modules)</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-white">EAN-13 (13-digit)</td>
                  <td className="p-3.5">Global retail POS &amp; ISBN books (+5 add-on)</td>
                  <td className="p-3.5 font-mono">37.29 × 25.93 mm</td>
                  <td className="p-3.5">3.63 mm L / 2.31 mm R</td>
                </tr>
                <tr>
                  <td className="p-3.5 font-semibold text-white">ITF-14 (14-digit)</td>
                  <td className="p-3.5">Corrugated master shipping cartons</td>
                  <td className="p-3.5 font-mono">152.4 × 41.4 mm</td>
                  <td className="p-3.5">10.16 mm + bearer bars</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Need healthcare/pharma codes (Laetus Pharmacode, PZN, HIBC) or GS1 Sunrise 2027
            2D Digital Link codes? Dedicated studios are rolling out in PursTech&apos;s{" "}
            <Link href="/categories/print" className="text-[#A78BFA] hover:underline">
              Print &amp; Packaging Hub
            </Link>
            . Proprietary folder-gluer optical marks (Bobst, SICK, Klebrand) should always
            be verified with your press vendor.
          </p>
        </section>

        {/* How-To Workflow */}
        <section className="mb-10 bg-[#12121F] border border-white/10 rounded-2xl p-6">
          <h2 className="text-2xl font-bold text-white mb-4">
            How to Avoid Amazon FBA Label Rejections in 4 Steps
          </h2>
          <ol className="space-y-3 text-sm text-gray-300 list-decimal list-inside">
            <li>
              <strong className="text-white">Pick the exact symbology:</strong> Use Code 128
              for Amazon FNSKU stickers, UPC-A/EAN-13 for retail boxes, and ITF-14 for outer
              master cartons.
            </li>
            <li>
              <strong className="text-white">Keep the traffic-light badge Green:</strong>{" "}
              Never place bars on glossy metallic foil or colored backgrounds—use pure{" "}
              <code className="text-[#A78BFA]">#000000</code> bars on matte white.
            </li>
            <li>
              <strong className="text-white">Export Vector SVG for packaging dielines:</strong>{" "}
              Our SVG exports carry explicit <code className="text-[#A78BFA]">mm</code>{" "}
              dimensions so Adobe Illustrator imports your barcode at exact 1:1 physical scale.
            </li>
            <li>
              <strong className="text-white">Print Avery 5160 sheets at 100% scale:</strong>{" "}
              Disable &ldquo;Fit to Printable Area&rdquo; in Chrome or Acrobat, then test-scan
              one label with a handheld laser scanner or phone app before printing the full batch.
            </li>
          </ol>
        </section>

        {/* FAQ Section (<details>/<summary>) */}
        <section className="mb-12">
          <h2 className="text-2xl font-bold text-white mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQ.map((item) => (
              <details
                key={item.q}
                className="group bg-[#12121F] border border-white/10 rounded-xl p-4"
              >
                <summary className="font-semibold text-sm text-white cursor-pointer list-none flex items-center justify-between gap-4">
                  <span>{item.q}</span>
                  <span className="text-[#6C3AFF] group-open:rotate-45 transition-transform text-lg leading-none">
                    +
                  </span>
                </summary>
                <p className="text-sm text-gray-400 mt-3 leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Related Tools */}
        <section>
          <h2 className="text-lg font-bold text-white mb-4">Related Print &amp; Utility Tools</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {RELATED_TOOLS.map((t) => (
              <Link
                key={t.slug}
                href={`/tools/${t.slug}`}
                className="p-3.5 rounded-xl bg-[#12121F] border border-white/10 hover:border-[#6C3AFF]/50 transition-all text-center"
              >
                <div className="text-2xl mb-1">{t.icon}</div>
                <div className="text-xs font-semibold text-gray-200">{t.name}</div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 mt-20 py-10 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            76+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 text-xs text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
            <Link href="/categories/print" className="hover:text-white transition-colors">Print &amp; Packaging</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog &amp; Guides</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors">Disclaimer</Link>
          </div>
          <p className="text-gray-600 text-xs mt-4">
            © 2026 PursTech · Engineered by{" "}
            <Link href="/about" className="text-gray-500 hover:text-gray-300">
              Mahad Ikram
            </Link>
            . All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
