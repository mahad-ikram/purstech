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

type PresetId = "fnsku" | "walmart" | "upca" | "ean13" | "itf14" | "isbn5";
type LabelPosition = "none" | "above" | "below";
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
  { id: "walmart", label: "Retail / WMT Label", icon: "🏷️", sym: "upca" },
  { id: "upca", label: "Retail UPC-A", icon: "🛒", sym: "upca" },
  { id: "ean13", label: "Global EAN-13", icon: "🌍", sym: "ean13" },
  { id: "itf14", label: "Carton ITF-14", icon: "🚚", sym: "itf14" },
  { id: "isbn5", label: "Book ISBN +5", icon: "📚", sym: "ean13" },
];

interface ColorThemePreset {
  id: string;
  label: string;
  fg: string;
  bg: string;
}

const COLOR_PRESETS: ColorThemePreset[] = [
  { id: "gs1", label: "Classic GS1", fg: "#000000", bg: "#FFFFFF" },
  { id: "navy", label: "Navy Retail", fg: "#0F172A", bg: "#FFFFFF" },
  { id: "forest", label: "Forest Eco", fg: "#064E3B", bg: "#FFFFFF" },
  { id: "kraft", label: "Kraft Tag", fg: "#1C1917", bg: "#F5E6D3" },
  { id: "dark", label: "Inverted Dark", fg: "#FFFFFF", bg: "#000000" },
];

function hexToRgbUnit(hex: string, fallback = "000000"): [number, number, number] {
  const c = safeHex6(hex, fallback);
  return [
    parseInt(c.slice(0, 2), 16) / 255,
    parseInt(c.slice(2, 4), 16) / 255,
    parseInt(c.slice(4, 6), 16) / 255,
  ];
}

const RELATED_TOOLS = [
  { icon: "🔬", name: "Prepress QC Inspector", slug: "prepress-qc-inspector" },
  { icon: "📱", name: "GS1 Digital Link QR", slug: "gs1-digital-link-qr-generator" },
  { icon: "🥗", name: "Nutrition Label Studio", slug: "nutrition-label-generator" },
  { icon: "🔲", name: "QR Code Generator", slug: "qr-code-generator" },
  { icon: "📄", name: "PDF Merger", slug: "pdf-merger" },
];

const FAQ = [
  {
    q: "What barcode format does Amazon FBA require for FNSKU labels?",
    a: "Amazon FBA requires Code 128A (standard Code 128) for all Fulfillment Network Stock Keeping Unit (FNSKU) labels starting with X00 or B00. Labels must sit on a non-reflective matte white background with at least 6.35 mm (0.25 in) left/right quiet zones, 3.175 mm (0.125 in) top/bottom margins, the human-readable FNSKU string, the product title, and the item condition such as New.",
  },
  {
    q: "What is the exact physical size of a GS1 UPC-A or EAN-13 retail barcode?",
    a: "At 100% nominal magnification (X-dimension 0.33 mm), a standard GS1 UPC-A or EAN-13 barcode measures 37.29 mm wide by 25.93 mm tall including quiet zones. GS1 permits scaling between 80% minimum (29.83 × 20.74 mm) and 200% maximum (74.58 × 51.86 mm); shrinking below 80% risks retail POS checkout scanner failures.",
  },
  {
    q: "How do I print Avery 5160 30-up FNSKU sheets without alignment drift?",
    a: "Download the Avery 5160 (30-Up US Letter) PDF from this studio, open it in Adobe Acrobat or Chrome, and set Scale to 100% (Actual Size). Never enable Fit to Page or Shrink Oversized Pages, which shifts the 3 × 10 grid off the die-cut sticker edges. Print one test sheet on plain paper and hold it behind a label sheet against a light before mass printing.",
  },
  {
    q: "Can I import the exported SVG directly into Adobe Illustrator or InDesign at 1:1 scale?",
    a: "Yes. Every vector SVG exported by PursTech embeds explicit width and height attributes in millimeters (mm) alongside a clean viewBox. When you File → Place the SVG into Adobe Illustrator, InDesign, or Affinity Designer, it lands at exact physical print dimensions with crisp vector paths.",
  },
  {
    q: "Why should I use 100% K-only black instead of 4-color rich black for printed barcodes?",
    a: "In CMYK offset and flexographic printing, 4-color rich black (for example C60 M40 Y40 K100) prints across four separate plates. Even a ±0.10 mm plate registration shift blurs bar edges and narrows white spaces, failing ANSI/ISO barcode verification grades. Always convert barcode vector fills to 100% K (C0 M0 Y0 K100) in your prepress file.",
  },
  {
    q: "When do I need +2 or +5 supplemental add-on digits on UPC-A or EAN-13?",
    a: "Book publishers use EAN-13 (ISBN-13) with a 5-digit supplemental add-on (Bookland EAN) where the first digit indicates currency (5 for USD) and the next four encode the retail price (for example 51999 = $19.99). Magazine and periodical publishers use a 2-digit add-on to encode the issue number (01–99).",
  },
  {
    q: "Does PursTech upload my FNSKU codes, SKU lists, or product titles to a server?",
    a: "No. Barcode encoding (bwip-js), SVG assembly, 300 DPI PNG rendering, and multi-up PDF sheet creation (pdf-lib) execute 100% locally in your browser memory. Your proprietary SKUs, unreleased product titles, and FNSKUs never leave your device.",
  },
  {
    q: "Do I still need to register official GTINs with GS1 before selling in retail stores?",
    a: "Yes. This tool generates print-ready barcode artwork from numbers you already own. For commercial retail distribution (Amazon brand registry, Walmart, Target, global supermarkets), you must license your unique company prefix and GTIN/UPC/EAN numbers directly from GS1.",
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

function stripControlChars(str: string): string {
  return str
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/[\u200B-\u200D\uFEFF\u202A-\u202E\u2066-\u2069]/g, "");
}

function escapeXml(str: string): string {
  return stripControlChars(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clampFinite(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

/** Standard GS1 Modulo-10 check digit for UPC-A (11->12), EAN-13 (12->13), EAN-8 (7->8), ITF-14 (13->14). */
function computeGs1CheckDigit(bodyDigits: string): number {
  let sum = 0;
  const len = bodyDigits.length;
  for (let i = 0; i < len; i++) {
    const d = bodyDigits.charCodeAt(len - 1 - i) - 48;
    sum += i % 2 === 0 ? d * 3 : d;
  }
  return (10 - (sum % 10)) % 10;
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
  suggestedFix?: string;
  colorIssue?: boolean;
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
  textHex: string,
  hasVisibleText: boolean,
  isFbaMode: boolean
): ComplianceResult {
  const notes: string[] = [];
  let level: "pass" | "warn" | "fail" = "pass";
  let suggestedFix: string | undefined;
  const trimmed = stripControlChars(code).trim();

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

  // Exact GS1 Modulo-10 Check-Digit Verification (catches typos before bwip-js throws)
  if (level !== "fail") {
    const expectedLen =
      sym.id === "upca" ? 12 : sym.id === "ean13" ? 13 : sym.id === "ean8" ? 8 : sym.id === "itf14" ? 14 : 0;
    if (expectedLen > 0 && trimmed.length === expectedLen && /^\d+$/.test(trimmed)) {
      const body = trimmed.slice(0, expectedLen - 1);
      const actual = Number(trimmed[expectedLen - 1]);
      const expected = computeGs1CheckDigit(body);
      if (actual !== expected) {
        level = "fail";
        suggestedFix = `${body}${expected}`;
        notes.push(
          `Invalid GS1 check digit: last digit should be ${expected} (not ${actual}).`
        );
      }
    }
  }

  if (sym.supportsAddon && addonMode !== "none") {
    const reqLen = addonMode === "2" ? 2 : 5;
    if (!new RegExp(`^\\d{${reqLen}}$`).test(addonDigits.trim())) {
      level = "fail";
      notes.push(`Supplemental +${reqLen} add-on requires exactly ${reqLen} digits.`);
    }
  }

  // Contrast check (GS1 / ISO 15416 demands high dark-on-light contrast)
  let colorIssue = false;
  const cr = contrastRatio(fgHex, bgHex);
  const fgLum = hexLuminance(fgHex);
  const bgLum = hexLuminance(bgHex);
  if (fgLum >= bgLum || cr < 7) {
    level = "fail";
    colorIssue = true;
    notes.push(`Low/inverted contrast (${cr.toFixed(1)}:1). Use pure black bars (#000000) on white (#FFFFFF).`);
  } else if (cr < 15) {
    if (level === "pass") level = "warn";
    colorIssue = true;
    notes.push(`Contrast is ${cr.toFixed(1)}:1. Pure #000000 on #FFFFFF (21:1) gives highest scan grade.`);
  }

  // Human-readable & custom label text readability check
  if (hasVisibleText) {
    const textCr = contrastRatio(textHex, bgHex);
    if (textCr < 4.5) {
      level = "fail";
      colorIssue = true;
      notes.push(`Text color contrast (${textCr.toFixed(1)}:1) is too low against background — digits/header may disappear.`);
    }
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

  return { level, headline, notes, suggestedFix, colorIssue };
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
  const [productTitle, setProductTitle] = useState("Organic Matcha Green Tea Powder - 250g Tin");
  const [itemCondition, setItemCondition] = useState("New");
  const [labelPosition, setLabelPosition] = useState<LabelPosition>("below");
  const [showDieCutGuide, setShowDieCutGuide] = useState(true);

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
  const [syncTextWithBars, setSyncTextWithBars] = useState(true);
  const [customTextColor, setCustomTextColor] = useState("#000000");
  const resolvedTextColor = syncTextWithBars ? fgColor : customTextColor;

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
        resolvedTextColor,
        includeText || labelPosition !== "none",
        symbology === "code128" && labelPosition === "below"
      ),
    [
      symMeta,
      codeValue,
      addonMode,
      addonDigits,
      quietMm,
      widthMm,
      fgColor,
      bgColor,
      resolvedTextColor,
      includeText,
      symbology,
      labelPosition,
    ]
  );

  // Apply one-click preset
  const applyPreset = useCallback((p: PresetId) => {
    setPreset(p);
    if (p === "fnsku") {
      setSymbology("code128");
      setCodeValue("X001ABC234");
      setProductTitle("Organic Matcha Green Tea Powder - 250g Tin");
      setItemCondition("New");
      setLabelPosition("below");
      setShowDieCutGuide(true);
      setAddonMode("none");
      setWidthMm(50.8);
      setHeightMm(25.4);
      setQuietMm(6.35);
    } else if (p === "walmart") {
      setSymbology("upca");
      setCodeValue("759126435882");
      setProductTitle("Made Easy Kit DVD Media Storage Bag");
      setItemCondition("Black - 6-Pack (WMT)(New)");
      setLabelPosition("above");
      setShowDieCutGuide(true);
      setAddonMode("none");
      setWidthMm(66.7);
      setHeightMm(25.4);
      setQuietMm(4.0);
    } else if (p === "upca") {
      setSymbology("upca");
      setCodeValue("012345678905");
      setLabelPosition("none");
      setAddonMode("none");
      setWidthMm(37.29);
      setHeightMm(25.93);
      setQuietMm(3.5);
    } else if (p === "ean13") {
      setSymbology("ean13");
      setCodeValue("5901234123457");
      setLabelPosition("none");
      setAddonMode("none");
      setWidthMm(37.29);
      setHeightMm(25.93);
      setQuietMm(4.0);
    } else if (p === "itf14") {
      setSymbology("itf14");
      setCodeValue("10012345678902");
      setLabelPosition("none");
      setAddonMode("none");
      setWidthMm(152.4);
      setHeightMm(41.4);
      setQuietMm(10.2);
    } else if (p === "isbn5") {
      setSymbology("ean13");
      setCodeValue("9780141036144");
      setLabelPosition("none");
      setAddonMode("5");
      setAddonDigits("51999");
      setWidthMm(48.0);
      setHeightMm(25.93);
      setQuietMm(4.0);
    }
    setFgColor("#000000");
    setBgColor("#FFFFFF");
    setSyncTextWithBars(true);
    setCustomTextColor("#000000");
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
      // Preserve user-selected custom label header/footer across symbologies
    }
  };

  // Build exact encoded text (including +2/+5 add-on only when exact digit length is valid)
  const effectiveText = useMemo(() => {
    const rawBase = stripControlChars(codeValue).trim().slice(0, 80);
    const base = symbology === "code39" ? rawBase.toUpperCase() : rawBase;
    const reqLen = addonMode === "2" ? 2 : addonMode === "5" ? 5 : 0;
    const cleanAddon = addonDigits.replace(/\D/g, "");
    if (symMeta.supportsAddon && reqLen > 0 && cleanAddon.length === reqLen) {
      return `${base} ${cleanAddon}`;
    }
    return base;
  }, [codeValue, symbology, symMeta.supportsAddon, addonMode, addonDigits]);

  // Render live barcode using Turbopack-safe dynamic import of bwip-js/browser
  useEffect(() => {
    let cancelled = false;
    async function renderBarcode() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (!effectiveText) {
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.width = 0;
        canvas.height = 0;
        setSvgOutput("");
        setRenderError(null);
        return;
      }
      try {
        const bwipMod = await import("bwip-js/browser");
        const bwipjs = bwipMod.default ?? bwipMod;
        if (cancelled) return;

        // EAN/UPC/ISBN symbologies use native GS1/ISO guard-bar split-digit placement
        // and elevated +2/+5 add-on text. Forcing textxalign:"center" on them causes
        // digits to collide with center guard bars and supplemental add-on bars.
        const isEanUpcFamily =
          symbology === "ean13" ||
          symbology === "ean8" ||
          symbology === "upca" ||
          symbology === "upce";

        const padPx = Math.max(6, Math.round(quietMm * 2.835));
        const opts: Record<string, unknown> = {
          bcid: symbology,
          text: effectiveText,
          scale: 3,
          height: Math.max(8, Math.round(heightMm * 0.65)),
          includetext: includeText,
          rotate: rotation,
          paddingwidth: padPx,
          paddingheight: Math.max(6, Math.round(padPx * 0.65)),
          barcolor: safeHex6(fgColor, "000000"),
          textcolor: safeHex6(resolvedTextColor, "000000"),
          backgroundcolor: safeHex6(bgColor, "FFFFFF"),
          ...(isEanUpcFamily
            ? {
                guardwhitespace:
                  symbology === "ean13" || symbology === "ean8",
              }
            : {
                textxalign: "center",
              }),
        };

        bwipjs.toCanvas(canvas, opts as unknown as Parameters<typeof bwipjs.toCanvas>[1]);

        // Generate print-ready vector SVG with explicit physical mm dimensions
        const rawSvg = bwipjs.toSVG(opts as unknown as Parameters<typeof bwipjs.toSVG>[0]);
        const vbMatch = rawSvg.match(/viewBox="([^"]+)"/);
        const vb = vbMatch ? vbMatch[1] : "0 0 200 100";
        const parts = vb.split(/\s+/).map(Number);
        const vbW = parts[2] || 200;
        const vbH = parts[3] || 100;

        // Add custom 2-line Header (Above) or Footer (Below) cleanly inside physical-mm SVG
        const cleanTitleRaw = stripControlChars(productTitle).trim().slice(0, 64);
        const cleanSubRaw = stripControlChars(itemCondition).trim().slice(0, 56);
        const hasLabelText = labelPosition !== "none" && (cleanTitleRaw.length > 0 || cleanSubRaw.length > 0);
        const safeHeightMm = clampFinite(heightMm, 10, 150, 25);
        const safeWidthMm = clampFinite(widthMm, 15, 250, 50);
        const lineCount = (cleanTitleRaw ? 1 : 0) + (cleanSubRaw ? 1 : 0);
        const extraMm = hasLabelText ? (lineCount === 2 ? 9.5 : 5.5) : 0;
        const totalHeightMm = Number((safeHeightMm + extraMm).toFixed(2));
        const innerBody = rawSvg
          .replace(/^[\s\S]*?<svg[^>]*>/i, "")
          .replace(/<\/svg>\s*$/i, "");

        const extraUnits = extraMm > 0 ? Math.round((extraMm / safeHeightMm) * vbH) : 0;
        const finalVbH = vbH + extraUnits;
        const safeTitle = escapeXml(cleanTitleRaw);
        const safeSub = escapeXml(cleanSubRaw);
        const fgHex = safeHex6(resolvedTextColor, "000000");

        // Auto-fit font size so long product titles never overflow viewBox width
        const maxTextW = vbW * 0.9;
        const baseTitleSize = Math.max(7, Math.round(extraUnits * (lineCount === 2 ? 0.36 : 0.56)));
        const titleSize = cleanTitleRaw
          ? Math.max(5.5, Math.min(baseTitleSize, Number(((maxTextW / (cleanTitleRaw.length * 0.58))).toFixed(1))))
          : baseTitleSize;
        const baseSubSize = Math.max(6.5, Math.round(extraUnits * (lineCount === 2 ? 0.32 : 0.5)));
        const subSize = cleanSubRaw
          ? Math.max(5.5, Math.min(baseSubSize, Number(((maxTextW / (cleanSubRaw.length * 0.54))).toFixed(1))))
          : baseSubSize;

        let labelSvgMarkup = "";
        let barcodeGroup = innerBody;
        if (hasLabelText && extraUnits > 0) {
          const isAbove = labelPosition === "above";
          const yStart = isAbove ? 0 : vbH;
          if (isAbove) {
            barcodeGroup = `<g transform="translate(0, ${extraUnits})">${innerBody}</g>`;
          }
          const y1 = lineCount === 2 ? yStart + extraUnits * 0.42 : yStart + extraUnits * 0.64;
          const y2 = lineCount === 2 ? yStart + extraUnits * 0.84 : yStart + extraUnits * 0.64;
          if (safeTitle) {
            labelSvgMarkup += `<text x="${(vbW / 2).toFixed(1)}" y="${y1.toFixed(
              1
            )}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="${
              isAbove ? "700" : "600"
            }" font-size="${titleSize}" fill="#${fgHex}">${safeTitle}</text>`;
          }
          if (safeSub) {
            labelSvgMarkup += `<text x="${(vbW / 2).toFixed(1)}" y="${(safeTitle ? y2 : y1).toFixed(
              1
            )}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="${
              isAbove ? "400" : "700"
            }" font-size="${subSize}" fill="#${fgHex}">${safeSub}</text>`;
          }
        }

        const physicalSvg =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<svg xmlns="http://www.w3.org/2000/svg" width="${safeWidthMm.toFixed(
            2
          )}mm" height="${totalHeightMm.toFixed(
            2
          )}mm" viewBox="0 0 ${vbW} ${finalVbH}">\n` +
          `<rect width="100%" height="100%" fill="#${safeHex6(bgColor, "FFFFFF")}" />\n` +
          `${barcodeGroup}\n${labelSvgMarkup}\n</svg>`;

        if (!cancelled) {
          setSvgOutput(physicalSvg);
          setRenderError(null);
        }
      } catch (err) {
        if (!cancelled) {
          const ctx = canvas.getContext("2d");
          if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
          canvas.width = 0;
          canvas.height = 0;
          setSvgOutput("");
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
    resolvedTextColor,
    labelPosition,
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

  // Download 300 DPI PNG (with Header Above or Footer Below, auto-fit text, and 4096px safety cap)
  const downloadPng = () => {
    const src = canvasRef.current;
    if (!src || src.width === 0 || src.height === 0) return;
    const cleanLine1 = stripControlChars(productTitle).trim().slice(0, 64);
    const cleanLine2 = stripControlChars(itemCondition).trim().slice(0, 56);
    const hasMeta = labelPosition !== "none" && (cleanLine1.length > 0 || cleanLine2.length > 0);
    const lineCount = (cleanLine1 ? 1 : 0) + (cleanLine2 ? 1 : 0);
    const extraPx = hasMeta ? (lineCount === 2 ? 84 : 48) : 0;

    // Enforce 4096px max canvas dimension to prevent mobile/Safari OOM crashes
    const rawW = Math.max(src.width, hasMeta ? 420 : src.width);
    const rawH = src.height + extraPx;
    const clampScale = Math.min(1, 4096 / rawW, 4096 / rawH);

    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(rawW * clampScale));
    out.height = Math.max(1, Math.round(rawH * clampScale));
    const ctx = out.getContext("2d");
    if (!ctx) return;

    ctx.scale(clampScale, clampScale);
    ctx.fillStyle = `#${safeHex6(bgColor, "FFFFFF")}`;
    ctx.fillRect(0, 0, rawW, rawH);

    const isAbove = labelPosition === "above";
    const drawX = Math.round((rawW - src.width) / 2);
    const drawY = hasMeta && isAbove ? extraPx : 0;
    ctx.drawImage(src, drawX, drawY);

    if (hasMeta && extraPx > 0) {
      const fgHex = `#${safeHex6(resolvedTextColor, "000000")}`;
      ctx.fillStyle = fgHex;
      ctx.textAlign = "center";
      const maxTextW = rawW - 28;

      const drawAutoFitLine = (text: string, weight: string, startPx: number, yPos: number) => {
        let size = startPx;
        ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
        while (size > 10 && ctx.measureText(text).width > maxTextW) {
          size -= 1;
          ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
        }
        ctx.fillText(text, rawW / 2, yPos);
      };

      const baseTop = isAbove ? 0 : src.height;
      const y1 = lineCount === 2 ? baseTop + 32 : baseTop + 30;
      const y2 = lineCount === 2 ? baseTop + 62 : baseTop + 30;
      if (cleanLine1) {
        drawAutoFitLine(cleanLine1, isAbove ? "700" : "600", 20, y1);
      }
      if (cleanLine2) {
        drawAutoFitLine(cleanLine2, isAbove ? "400" : "700", 18, cleanLine1 ? y2 : y1);
      }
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

      const safeTitle = toWinAnsiSafe(stripControlChars(productTitle)).trim().slice(0, 64);
      const safeSub = toWinAnsiSafe(stripControlChars(itemCondition)).trim().slice(0, 56);
      const includeMeta = labelPosition !== "none" && (safeTitle.length > 0 || safeSub.length > 0);
      const isAbove = labelPosition === "above";
      const maxTextW = labelW - 14;

      const fitPdfSize = (txt: string, f: typeof font, startPt: number) => {
        let sz = startPt;
        while (sz > 5.0 && f.widthOfTextAtSize(txt, sz) > maxTextW) {
          sz -= 0.3;
        }
        return Number(sz.toFixed(1));
      };

      const titleFont = isAbove ? boldFont : font;
      const subFont = isAbove ? font : boldFont;
      const titlePt = safeTitle ? fitPdfSize(safeTitle, titleFont, isAbove ? 7.8 : 6.8) : 7;
      const subPt = safeSub ? fitPdfSize(safeSub, subFont, isAbove ? 6.8 : 7.0) : 6.8;
      const textBlockH = includeMeta ? (safeTitle && safeSub ? 22 : 12) : 0;
      const [tr, tg, tb] = hexToRgbUnit(resolvedTextColor, "000000");
      const pdfTextColor = rgb(tr, tg, tb);
      const cleanBgHex = safeHex6(bgColor, "FFFFFF");
      const [br, bgG, bb] = hexToRgbUnit(cleanBgHex, "FFFFFF");
      const pdfBgColor = rgb(br, bgG, bb);
      const fillLabelBg = cleanBgHex !== "FFFFFF";

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = marginX + c * (labelW + colGap);
          const yTop = pageH - marginTop - r * labelH;
          if (fillLabelBg) {
            page.drawRectangle({
              x: x + 2,
              y: yTop - labelH + 2,
              width: labelW - 4,
              height: labelH - 4,
              color: pdfBgColor,
            });
          }
          const padX = 10;
          const availW = labelW - padX * 2;
          const availH = includeMeta ? labelH - textBlockH - 10 : labelH - 10;
          const scale = Math.min(availW / pngImage.width, availH / pngImage.height);
          const drawW = pngImage.width * scale;
          const drawH = pngImage.height * scale;
          const drawX = x + (labelW - drawW) / 2;

          if (includeMeta && isAbove) {
            // Walmart / Retail Sticker Style: 2-line Header ABOVE the barcode
            let cursorY = yTop - 10;
            if (safeTitle) {
              const tw = titleFont.widthOfTextAtSize(safeTitle, titlePt);
              page.drawText(safeTitle, {
                x: x + Math.max(7, (labelW - tw) / 2),
                y: cursorY,
                size: titlePt,
                font: titleFont,
                color: pdfTextColor,
              });
              cursorY -= 9.5;
            }
            if (safeSub) {
              const sw = subFont.widthOfTextAtSize(safeSub, subPt);
              page.drawText(safeSub, {
                x: x + Math.max(7, (labelW - sw) / 2),
                y: cursorY,
                size: subPt,
                font: subFont,
                color: pdfTextColor,
              });
            }
            const barcodeTop = yTop - textBlockH - 3;
            const drawY = barcodeTop - drawH;
            page.drawImage(pngImage, { x: drawX, y: drawY, width: drawW, height: drawH });
          } else {
            // Standard or Amazon FBA Footer Style: Barcode on top, optional Title + Condition below
            const drawY = yTop - 5 - drawH;
            page.drawImage(pngImage, { x: drawX, y: drawY, width: drawW, height: drawH });
            if (includeMeta) {
              if (safeTitle) {
                const tw = titleFont.widthOfTextAtSize(safeTitle, titlePt);
                page.drawText(safeTitle, {
                  x: x + Math.max(7, (labelW - tw) / 2),
                  y: yTop - labelH + (safeSub ? 14 : 8),
                  size: titlePt,
                  font: titleFont,
                  color: pdfTextColor,
                });
              }
              if (safeSub) {
                const sw = subFont.widthOfTextAtSize(safeSub, subPt);
                page.drawText(safeSub, {
                  x: x + Math.max(7, (labelW - sw) / 2),
                  y: yTop - labelH + 5,
                  size: subPt,
                  font: subFont,
                  color: pdfTextColor,
                });
              }
            }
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
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">
      {/* Standard PursTech Navbar */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/tools" className="text-sm text-gray-400 hover:text-white transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">All Tools</Link>
            <Link href="/blog" className="hidden sm:inline text-sm text-gray-400 hover:text-white transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Blog</Link>
            <Link href="/about" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">About</Link>
            <Link href="/contact" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Contact</Link>
            <Link href="/blog" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
              Guides 📖
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-grow w-full min-w-0">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-6 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Tools</Link>
          <span aria-hidden="true">›</span>
          <Link href="/categories/print" className="hover:text-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Print &amp; Packaging</Link>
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
                onChange={(e) => setCodeValue(stripControlChars(e.target.value))}
                placeholder={symMeta.placeholder}
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/10 text-white font-mono tabular-nums text-base tracking-wide focus:outline-none focus:border-[#6C3AFF]"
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
                        onClick={() => {
                          setAddonMode(m);
                          if (m === "2" && addonDigits.length !== 2) setAddonDigits("05");
                          if (m === "5" && addonDigits.length !== 5) setAddonDigits("51999");
                        }}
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
                    className="w-full px-3 py-2 rounded-lg bg-[#12121F] border border-white/10 text-white font-mono tabular-nums text-sm focus:outline-none focus:border-[#6C3AFF]"
                  />
                )}
              </div>
            )}

            {/* 3. Universal Custom Label Text Studio (Works on ALL 11 Symbologies: Above or Below) */}
            <div className="p-3.5 rounded-xl bg-[#0A0A14] border border-white/5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  3. Custom Label Text (Header / Footer)
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Label text placement">
                {(
                  [
                    { id: "none", label: "None" },
                    { id: "above", label: "↑ Above" },
                    { id: "below", label: "↓ Below" },
                  ] as { id: LabelPosition; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLabelPosition(opt.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      labelPosition === opt.id
                        ? "bg-[#6C3AFF] text-white shadow-sm"
                        : "bg-white/5 text-gray-400 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-500">
                {labelPosition === "above"
                  ? "Walmart / Retail sticker style: bold product title & variant printed cleanly above the barcode."
                  : labelPosition === "below"
                  ? "Amazon FBA style: product title & condition printed below the barcode."
                  : "Clean barcode only — ideal for embedding into packaging dielines."}
              </p>
              {labelPosition !== "none" && (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-500 mb-1">
                      <label htmlFor="label-line1">Line 1 (Bold Title)</label>
                      <span>{productTitle.length}/64</span>
                    </div>
                    <input
                      id="label-line1"
                      type="text"
                      maxLength={64}
                      value={productTitle}
                      onChange={(e) => setProductTitle(e.target.value)}
                      placeholder="e.g., Made Easy Kit DVD Media Storage Bag"
                      className="w-full px-3 py-2 rounded-lg bg-[#12121F] border border-white/10 text-white text-xs focus:outline-none focus:border-[#6C3AFF]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-gray-500 mb-1">
                      <label htmlFor="label-line2">Line 2 (Variant / Pack / Condition)</label>
                      <span>{itemCondition.length}/56</span>
                    </div>
                    <input
                      id="label-line2"
                      type="text"
                      maxLength={56}
                      value={itemCondition}
                      onChange={(e) => setItemCondition(e.target.value)}
                      placeholder="e.g., Black - 6-Pack (WMT)(New)"
                      className="w-full px-3 py-2 rounded-lg bg-[#12121F] border border-white/10 text-white text-xs focus:outline-none focus:border-[#6C3AFF]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 4. Recolor & Print Theme Studio */}
            <div className="p-3.5 rounded-xl bg-[#0A0A14] border border-white/5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                  4. Recolor &amp; Print Theme
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const prevFg = fgColor;
                      setFgColor(bgColor);
                      setBgColor(prevFg);
                      if (!syncTextWithBars) setCustomTextColor(bgColor);
                    }}
                    title="Swap bar and background colors"
                    className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-gray-300 hover:text-white cursor-pointer transition-colors"
                  >
                    ⇄ Swap
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFgColor("#000000");
                      setBgColor("#FFFFFF");
                      setSyncTextWithBars(true);
                      setCustomTextColor("#000000");
                    }}
                    title="Reset to GS1 Black on White"
                    className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-gray-300 hover:text-white cursor-pointer transition-colors"
                  >
                    ↺ Reset
                  </button>
                </div>
              </div>

              {/* Quick Prepress Swatches */}
              <div className="flex flex-wrap gap-1.5">
                {COLOR_PRESETS.map((cp) => {
                  const active =
                    fgColor.toUpperCase() === cp.fg &&
                    bgColor.toUpperCase() === cp.bg &&
                    syncTextWithBars;
                  return (
                    <button
                      key={cp.id}
                      type="button"
                      onClick={() => {
                        setFgColor(cp.fg);
                        setBgColor(cp.bg);
                        setSyncTextWithBars(true);
                        setCustomTextColor(cp.fg);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-all ${
                        active
                          ? "bg-[#6C3AFF]/20 border-[#6C3AFF] text-white"
                          : "bg-[#12121F] border-white/10 text-gray-300 hover:border-white/25"
                      }`}
                    >
                      <span
                        className="inline-flex w-3.5 h-3.5 rounded-sm overflow-hidden border border-white/20 flex-shrink-0"
                        aria-hidden="true"
                      >
                        <span className="w-1/2 h-full" style={{ backgroundColor: cp.fg }} />
                        <span className="w-1/2 h-full" style={{ backgroundColor: cp.bg }} />
                      </span>
                      {cp.label}
                    </button>
                  );
                })}
              </div>

              {/* Bar, Background & Text Color Pickers */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2 rounded-lg bg-[#12121F] border border-white/5">
                  <label htmlFor="bar-color-input" className="block text-[10px] text-gray-400 mb-1">
                    Bar Color
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="bar-color-input"
                      type="color"
                      value={fgColor}
                      onChange={(e) => setFgColor(e.target.value)}
                      className="w-6 h-6 rounded bg-transparent cursor-pointer flex-shrink-0"
                    />
                    <span className="text-[11px] font-mono tabular-nums text-gray-200 truncate">{fgColor.toUpperCase()}</span>
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#12121F] border border-white/5">
                  <label htmlFor="bg-color-input" className="block text-[10px] text-gray-400 mb-1">
                    Background
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="bg-color-input"
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="w-6 h-6 rounded bg-transparent cursor-pointer flex-shrink-0"
                    />
                    <span className="text-[11px] font-mono tabular-nums text-gray-200 truncate">{bgColor.toUpperCase()}</span>
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-[#12121F] border border-white/5">
                  <label htmlFor="text-color-input" className="block text-[10px] text-gray-400 mb-1">
                    Text Color
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="text-color-input"
                      type="color"
                      value={resolvedTextColor}
                      onChange={(e) => {
                        setSyncTextWithBars(false);
                        setCustomTextColor(e.target.value);
                      }}
                      className="w-6 h-6 rounded bg-transparent cursor-pointer flex-shrink-0"
                    />
                    <span className="text-[11px] font-mono tabular-nums text-gray-200 truncate">
                      {resolvedTextColor.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-[11px] text-gray-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncTextWithBars}
                  onChange={(e) => {
                    setSyncTextWithBars(e.target.checked);
                    if (e.target.checked) setCustomTextColor(fgColor);
                  }}
                  className="accent-[#6C3AFF] w-3.5 h-3.5"
                />
                <span>Auto-sync barcode &amp; header text color with bar color</span>
              </label>
            </div>

            {/* Collapsible Pro Prepress Drawer (Progressive Disclosure) */}
            <div className="border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => setShowProDrawer((v) => !v)}
                className="w-full flex items-center justify-between gap-3 text-left text-xs font-bold uppercase tracking-wider text-[#A78BFA] hover:text-white cursor-pointer min-h-[44px] py-2 rounded-lg"
              >
                <span>Pro Prepress Settings (mm, Quiet Zone, Rotation)</span>
                <span className="shrink-0 whitespace-nowrap">{showProDrawer ? "− Hide" : "+ Expand"}</span>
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
                        onChange={(e) => setWidthMm(clampFinite(Number(e.target.value), 15, 250, 37.29))}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0A0A14] border border-white/10 text-white text-xs font-mono tabular-nums"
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
                        onChange={(e) => setHeightMm(clampFinite(Number(e.target.value), 10, 150, 25.4))}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0A0A14] border border-white/10 text-white text-xs font-mono tabular-nums"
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
                        onChange={(e) => setQuietMm(clampFinite(Number(e.target.value), 0, 30, 4.0))}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0A0A14] border border-white/10 text-white text-xs font-mono tabular-nums"
                      />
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
                role="status"
                aria-live="polite"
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
                  {renderError ? (
                    <p className="text-xs opacity-90 mt-0.5">{renderError}</p>
                  ) : (
                    <div className="space-y-0.5 mt-0.5">
                      {compliance.notes.map((note, idx) => (
                        <p key={idx} className="text-xs opacity-90">
                          {compliance.notes.length > 1 ? `• ${note}` : note}
                        </p>
                      ))}
                    </div>
                  )}
                  {compliance.suggestedFix && (
                    <button
                      type="button"
                      onClick={() => setCodeValue(compliance.suggestedFix!)}
                      className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[11px] font-bold text-rose-100 cursor-pointer transition-colors"
                    >
                      Auto-Fix Check Digit → {compliance.suggestedFix}
                    </button>
                  )}
                  {compliance.colorIssue && (
                    <button
                      type="button"
                      onClick={() => {
                        setFgColor("#000000");
                        setBgColor("#FFFFFF");
                        setSyncTextWithBars(true);
                        setCustomTextColor("#000000");
                      }}
                      className="mt-1.5 ml-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 text-[11px] font-bold text-white cursor-pointer transition-colors"
                    >
                      Fix Colors → Black on White
                    </button>
                  )}
                </div>
                <span className="text-[11px] font-mono tabular-nums bg-black/30 px-2.5 py-1 rounded-lg flex-shrink-0">
                  {widthMm.toFixed(1)} × {heightMm.toFixed(1)} mm
                </span>
              </div>

              {/* Fixed-Height WYSIWYG Print & Sticker Proof Stage (CLS < 0.02) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-gray-400 px-1">
                  <span>Live Print Proof ({labelPosition === "above" ? "Header Above" : labelPosition === "below" ? "Footer Below" : "Barcode Only"})</span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer hover:text-white transition-colors">
                    <input
                      type="checkbox"
                      checked={showDieCutGuide}
                      onChange={(e) => setShowDieCutGuide(e.target.checked)}
                      className="accent-[#6C3AFF] w-3.5 h-3.5"
                    />
                    <span>Show Die-Cut Safe Guide</span>
                  </label>
                </div>
                <div className="min-h-[290px] rounded-2xl bg-[#EAECEF] p-4 sm:p-6 flex items-center justify-center border border-white/10 overflow-x-auto">
                  <div
                    style={{ backgroundColor: `#${safeHex6(bgColor, "FFFFFF")}` }}
                    className={`w-full max-w-[460px] rounded-xl shadow-md px-5 py-4 flex flex-col items-center justify-center transition-all ${
                      showDieCutGuide ? "ring-1 ring-gray-400/60" : ""
                    }`}
                  >
                    <div
                      className={`w-full flex flex-col items-center justify-center px-3 py-2.5 rounded-lg ${
                        showDieCutGuide ? "border border-dashed border-rose-400/80" : ""
                      }`}
                    >
                      {labelPosition === "above" && !renderError && (productTitle.trim() || itemCondition.trim()) && (
                        <div
                          style={{ color: `#${safeHex6(resolvedTextColor, "000000")}` }}
                          className="mb-1.5 text-center leading-snug w-full px-1"
                        >
                          {productTitle.trim() && (
                            <div className="text-sm font-bold tracking-tight break-words">
                              {productTitle.trim()}
                            </div>
                          )}
                          {itemCondition.trim() && (
                            <div className="text-xs font-normal opacity-90 mt-0.5 break-words">
                              {itemCondition.trim()}
                            </div>
                          )}
                        </div>
                      )}

                      <canvas
                        ref={canvasRef}
                        aria-label={`Live ${symMeta.label} barcode preview`}
                        className="max-w-full h-auto"
                      />

                      {labelPosition === "below" && !renderError && (productTitle.trim() || itemCondition.trim()) && (
                        <div
                          style={{ color: `#${safeHex6(resolvedTextColor, "000000")}` }}
                          className="mt-1.5 text-center leading-snug w-full px-1"
                        >
                          {productTitle.trim() && (
                            <div className="text-xs font-semibold break-words">
                              {productTitle.trim()}
                            </div>
                          )}
                          {itemCondition.trim() && (
                            <div className="text-xs font-bold mt-0.5 break-words">
                              {itemCondition.trim()}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Primary Export Actions (Fitts's Law) */}
            <div className="mt-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={downloadSvg}
                  disabled={!!renderError || compliance.level === "fail" || !svgOutput}
                  className="py-3.5 px-4 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE0] disabled:opacity-40 text-white font-bold text-sm transition-all cursor-pointer shadow-lg shadow-[#6C3AFF]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
                >
                  Download Vector SVG ({widthMm.toFixed(1)} mm)
                </button>
                <button
                  type="button"
                  onClick={() => downloadSheetPdf("avery5160")}
                  disabled={!!renderError || compliance.level === "fail" || pdfBusy}
                  className="py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-bold text-sm transition-all cursor-pointer"
                >
                  {pdfBusy ? "Building PDF..." : "Download Avery 5160 (30-Up PDF)"}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={downloadPng}
                  disabled={!!renderError || compliance.level === "fail"}
                  className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-gray-200 text-xs font-semibold border border-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
                >
                  300 DPI PNG
                </button>
                <button
                  type="button"
                  onClick={() => downloadSheetPdf("a4_24up")}
                  disabled={!!renderError || compliance.level === "fail" || pdfBusy}
                  className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-gray-200 text-xs font-semibold border border-white/10 cursor-pointer"
                >
                  A4 24-Up PDF
                </button>
                <button
                  type="button"
                  onClick={copySvg}
                  disabled={!!renderError || compliance.level === "fail" || !svgOutput}
                  className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-gray-200 text-xs font-semibold border border-white/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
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

        {/* ── AIO / SEO / GEO Deep-Dive Editorial Content ── */}
        <article className="mt-10 space-y-10 text-gray-300 leading-relaxed">
          {/* Direct-Answer Section 1: FNSKU vs UPC/EAN */}
          <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-2xl font-extrabold text-white mb-3">
              What Is the Difference Between an Amazon FNSKU, UPC-A, EAN-13, and ITF-14 Barcode?
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed mb-4">
              An <strong className="text-white">Amazon FNSKU</strong> (Fulfillment Network Stock Keeping Unit) is a
              Code 128 barcode starting with <code className="text-[#00D4FF]">X00</code> or{" "}
              <code className="text-[#00D4FF]">B00</code> that links a physical unit directly to your specific Seller
              Central account so Amazon fulfillment centers never commingle your inventory. In contrast,{" "}
              <strong className="text-white">UPC-A</strong> (12 digits, North America) and{" "}
              <strong className="text-white">EAN-13</strong> (13 digits, global retail) identify the product GTIN across
              all retailers, while <strong className="text-white">ITF-14</strong> encodes 14-digit case quantities on
              corrugated outer master cartons.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
              <div className="rounded-xl bg-[#0A0A14] border border-white/5 p-4">
                <h3 className="text-sm font-bold text-white mb-1.5">When Amazon FBA Requires an FNSKU Sticker</h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Private-label products, expiration-dated consumables, topical skincare, and any SKU where you want
                  strict inventory attribution require an FNSKU label covering any existing manufacturer UPC/EAN
                  barcode on the retail box.
                </p>
              </div>
              <div className="rounded-xl bg-[#0A0A14] border border-white/5 p-4">
                <h3 className="text-sm font-bold text-white mb-1.5">When GS1 UPC-A / EAN-13 Goes Directly on Packaging</h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  When printing retail folding cartons, pouches, or books sold across multiple channels (brick-and-mortar
                  stores, wholesale distributors, and Brand Registry), embed your licensed GS1 UPC-A, EAN-13, or ISBN +5
                  vector SVG directly into the dieline artwork.
                </p>
              </div>
            </div>
          </section>

          {/* Technical Reference Table: GS1 & Amazon FBA Specifications */}
          <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-2xl font-extrabold text-white mb-2">
              Official Amazon FBA &amp; GS1 Retail Barcode Dimension Specifications
            </h2>
            <p className="text-sm text-gray-400 mb-5">
              Every retail POS laser scanner and Amazon fulfillment center conveyor camera relies on strict bar-width
              ratios (X-dimension) and blank white quiet zones. Use the verified physical dimensions below before
              releasing packaging dielines to print:
            </p>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#0A0A14] text-gray-300 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 border-b border-white/10">Symbology</th>
                    <th className="px-4 py-3 border-b border-white/10">Format / Length</th>
                    <th className="px-4 py-3 border-b border-white/10">Nominal Size (mm)</th>
                    <th className="px-4 py-3 border-b border-white/10">Min Quiet Zone</th>
                    <th className="px-4 py-3 border-b border-white/10">Primary Use Case</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-gray-300">
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">Code 128 (FNSKU)</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#00D4FF]">10-char X00/B00</td>
                    <td className="px-4 py-3 tabular-nums">50.0 × 25.0 mm (1″×2.625″)</td>
                    <td className="px-4 py-3 tabular-nums">6.35 mm L/R · 3.18 mm T/B</td>
                    <td className="px-4 py-3 tabular-nums">Amazon FBA unit labels (Avery 5160 / thermal)</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">UPC-A</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#00D4FF]">12 numeric digits</td>
                    <td className="px-4 py-3 tabular-nums">37.29 × 25.93 mm (100%)</td>
                    <td className="px-4 py-3 tabular-nums">2.97 mm L/R (9× X-dim)</td>
                    <td className="px-4 py-3 tabular-nums">US &amp; Canada retail POS checkout</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">EAN-13 / ISBN-13</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#00D4FF]">13 digits (+2/+5)</td>
                    <td className="px-4 py-3 tabular-nums">37.29 × 25.93 mm (100%)</td>
                    <td className="px-4 py-3 tabular-nums">3.63 mm Left · 2.31 mm Right</td>
                    <td className="px-4 py-3 tabular-nums">Global retail packaging, books &amp; magazines</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">UPC-E / EAN-8</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#00D4FF]">8 numeric digits</td>
                    <td className="px-4 py-3 tabular-nums">22.11 / 26.73 × 21.31 mm</td>
                    <td className="px-4 py-3 tabular-nums">2.31 mm L/R</td>
                    <td className="px-4 py-3 tabular-nums">Cosmetics, lip balms &amp; compact packaging</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">ITF-14 (SCC-14)</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#00D4FF]">14 numeric digits</td>
                    <td className="px-4 py-3 tabular-nums">152.4 × 41.4 mm (100%)</td>
                    <td className="px-4 py-3 tabular-nums">10.16 mm L/R + bearer bar</td>
                    <td className="px-4 py-3 tabular-nums">Corrugated shipping cartons &amp; pallet cases</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">GS1-128</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#00D4FF]">AI (01)(17)(10)</td>
                    <td className="px-4 py-3 tabular-nums">70.0 × 32.0 mm+</td>
                    <td className="px-4 py-3 tabular-nums">5.0 mm+ L/R</td>
                    <td className="px-4 py-3 tabular-nums">Logistics SSCC, batch/lot &amp; expiry tracking</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Prepress Troubleshooting Matrix */}
          <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-2xl font-extrabold text-white mb-2">
              Why Do Printed Barcodes Fail Amazon FBA &amp; Retail Scans? (Prepress Fixes)
            </h2>
            <p className="text-sm text-gray-400 mb-5">
              Most barcode rejections happen during prepress layout or home/office printing rather than code generation.
              Check these five failure points before committing to a print run:
            </p>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#0A0A14] text-gray-300 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 border-b border-white/10">Scan Failure Cause</th>
                    <th className="px-4 py-3 border-b border-white/10">What Happens on Press / Scanner</th>
                    <th className="px-4 py-3 border-b border-white/10">Verified Prepress Fix</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-gray-300">
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">Clipped Quiet Zone</td>
                    <td className="px-4 py-3 tabular-nums">Dark artwork or die-cut borders touch the outer bars, preventing scanner start/stop sync.</td>
                    <td className="px-4 py-3 tabular-nums">Keep a solid white box with ≥4.0 mm (6.35 mm for FBA) clear margin around all bars.</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">4-Color Rich Black Bars</td>
                    <td className="px-4 py-3 tabular-nums">CMYK plate misregistration of ±0.10 mm creates colored halos that shrink white spaces.</td>
                    <td className="px-4 py-3 tabular-nums">Assign vector bars to <code className="text-[#00D4FF]">0C 0M 0Y 100K</code> (100% K-only black) and overprint off.</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">Fit-to-Page PDF Scaling</td>
                    <td className="px-4 py-3 tabular-nums">Printer driver shrinks Avery 5160 sheets by 3–5%, causing rows 6–10 to drift off stickers.</td>
                    <td className="px-4 py-3 tabular-nums">Select <strong className="text-white">Actual Size (100%)</strong> in Adobe Acrobat or browser print dialog.</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">Low-Contrast / Metallic Stock</td>
                    <td className="px-4 py-3 tabular-nums">Red laser scanners cannot read red/orange bars or glossy foil reflections.</td>
                    <td className="px-4 py-3 tabular-nums">Knock out a matte white ink flood beneath pure black bars (≥12:1 contrast ratio).</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">Curved or Seam Placement</td>
                    <td className="px-4 py-3 tabular-nums">Bars wrapped around bottle curves or box fold creases distort bar-width ratios.</td>
                    <td className="px-4 py-3 tabular-nums">Rotate 90° (&ldquo;ladder&rdquo; orientation) on cylinders and stay ≥12 mm clear of box corners.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 4-Step Workflow */}
          <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-2xl font-extrabold text-white mb-4">
              How to Prepare &amp; Print Zero-Rejection Barcodes in 4 Steps
            </h2>
            <ol className="space-y-3 text-sm text-gray-300 list-decimal list-inside">
              <li>
                <strong className="text-white">Select the exact symbology preset:</strong> Choose{" "}
                <em>Amazon FBA FNSKU</em> (Code 128) for fulfillment stickers, <em>UPC-A / EAN-13</em> for retail
                packaging, or <em>ITF-14</em> for corrugated shipping cartons.
              </li>
              <li>
                <strong className="text-white">Confirm the Green Print &amp; Scan Ready badge:</strong> Our live
                validator checks check-digit math, GS1 quiet-zone minimums, and WCAG/ANSI contrast ratio in real time.
              </li>
              <li>
                <strong className="text-white">Place the physical-mm SVG in Adobe Illustrator or InDesign:</strong>{" "}
                Because the SVG declares explicit <code className="text-[#00D4FF]">width</code> and{" "}
                <code className="text-[#00D4FF]">height</code> in millimeters, it imports at true 1:1 scale—simply
                convert the black fill to 100% K before exporting your PDF/X-4 press file.
              </li>
              <li>
                <strong className="text-white">Print Avery 5160 or A4 24-up sheets at 100% scale:</strong> Disable
                &ldquo;Fit to Printable Area&rdquo;, test-scan one printed label with a handheld scanner or smartphone
                barcode reader, and verify that the decoded digits match your Seller Central FNSKU exactly.
              </li>
            </ol>
          </section>

          {/* FAQ Section (<details>/<summary>) */}
          <section>
            <h2 className="text-2xl font-extrabold text-white mb-4">Frequently Asked Questions</h2>
            <div className="space-y-3">
              {FAQ.map((item) => (
                <details
                  key={item.q}
                  className="group bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/30 rounded-2xl p-5 transition-all"
                >
                  <summary className="font-semibold text-sm text-white cursor-pointer list-none flex items-center justify-between gap-4">
                    <span>{item.q}</span>
                    <span className="text-[#6C3AFF] group-open:rotate-45 transition-transform text-lg leading-none flex-shrink-0">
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
            <h2 className="text-lg font-extrabold text-white mb-4">Related Print &amp; Packaging Tools</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {RELATED_TOOLS.map((t) => (
                <Link
                  key={t.slug}
                  href={`/tools/${t.slug}`}
                  className="p-4 rounded-2xl bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 transition-all text-center group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
                >
                  <div className="text-2xl mb-1.5">{t.icon}</div>
                  <div className="text-xs font-bold text-gray-200 group-hover:text-white">{t.name}</div>
                </Link>
              ))}
            </div>
          </section>

          {/* Related PursTech Blog Guides */}
          <section className="min-w-0 w-full">
            <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 w-full">
              <Link
                href="/blog/amazon-fnsku-barcode-requirements"
                className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                  <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">
                    Amazon FBA FNSKU Barcode Requirements: Sizes, Quiet Zones &amp; Avery 5160
                  </div>
                </div>
                <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
              </Link>
              <Link
                href="/blog/prepress-tac-ink-limits-guide"
                className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                  <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">
                    Prepress TAC Ink Limits Explained: 240% Flexo vs 280% Uncoated vs 300% Coated
                  </div>
                </div>
                <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
              </Link>
            </div>
          </section>

          {/* Editorial E-E-A-T & Verification Attribution */}
          <div className="bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">
                MI
              </span>
              <div>
                <span className="text-white font-semibold">
                  Engineered &amp; Verified by{" "}
                  <Link href="/about" className="text-[#00D4FF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
                    Mahad Ikram
                  </Link>
                </span>
                <span className="block text-[11px] text-gray-500">
                  Founder &amp; Prepress Packaging Specialist at PursTech · 100% Client-Side Browser Execution Verified (Dec 2026)
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
              <Link href="/about" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Editorial Standards</Link>
              <span>·</span>
              <Link href="/privacy" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Privacy Architecture</Link>
            </div>
          </div>
        </article>
      </main>

      {/* Standard PursTech Footer */}
      <footer className="border-t border-white/5 mt-20 py-10 pb-24 sm:pb-14 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            84+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 text-xs text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Blog &amp; Guides</Link>
            <Link href="/about" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">About Us</Link>
            <Link href="/contact" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Contact</Link>
            <Link href="/privacy" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Terms of Service</Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Disclaimer</Link>
          </div>
          <p className="text-gray-600 text-xs mt-4">
            © 2026 PursTech · Engineered by{" "}
            <Link href="/about" className="text-gray-500 hover:text-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
              Mahad Ikram
            </Link>
            . All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
