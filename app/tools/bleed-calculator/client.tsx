"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { PDFDocument, rgb } from "pdf-lib";
type IconProps = { className?: string };

function IconBase({ className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

const Check = ({ className }: IconProps) => (
  <IconBase className={className}><path d="M20 6 9 17l-5-5" /></IconBase>
);
const Copy = ({ className }: IconProps) => (
  <IconBase className={className}>
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </IconBase>
);
const FileCode2 = ({ className }: IconProps) => (
  <IconBase className={className}>
    <path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4" />
    <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    <path d="m5 12-3 3 3 3" />
    <path d="m9 18 3-3-3-3" />
  </IconBase>
);
const FileText = ({ className }: IconProps) => (
  <IconBase className={className}>
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
    <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    <path d="M10 9H8" />
    <path d="M16 13H8" />
    <path d="M16 17H8" />
  </IconBase>
);
const Layers = ({ className }: IconProps) => (
  <IconBase className={className}>
    <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
    <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
    <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
  </IconBase>
);
const Ruler = ({ className }: IconProps) => (
  <IconBase className={className}>
    <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" />
    <path d="m14.5 12.5 2-2" />
    <path d="m11.5 9.5 2-2" />
    <path d="m8.5 6.5 2-2" />
    <path d="m17.5 15.5 2-2" />
  </IconBase>
);
const Scissors = ({ className }: IconProps) => (
  <IconBase className={className}>
    <circle cx="6" cy="6" r="3" />
    <path d="M8.12 8.12 12 12" />
    <path d="M20 4 8.12 15.88" />
    <circle cx="6" cy="18" r="3" />
    <path d="M14.8 14.8 20 20" />
  </IconBase>
);
const SlidersHorizontal = ({ className }: IconProps) => (
  <IconBase className={className}>
    <line x1="21" x2="14" y1="4" y2="4" />
    <line x1="10" x2="3" y1="4" y2="4" />
    <line x1="21" x2="12" y1="12" y2="12" />
    <line x1="8" x2="3" y1="12" y2="12" />
    <line x1="21" x2="16" y1="20" y2="20" />
    <line x1="12" x2="3" y1="20" y2="20" />
    <line x1="14" x2="14" y1="2" y2="6" />
    <line x1="8" x2="8" y1="10" y2="14" />
    <line x1="16" x2="16" y1="18" y2="22" />
  </IconBase>
);
import AdSlot from "@/components/AdSlot";

type Unit = "mm" | "in";

interface PrintPreset {
  id: string;
  label: string;
  group: "Commercial Print" | "Packaging & Labels";
  unit: Unit;
  w: number;
  h: number;
  bleed: number;
  safe: number;
  dpi: number;
  note: string;
}

const PRESETS: PrintPreset[] = [
  { id: "us-bc", label: "US Business Card (3.5×2 in)", group: "Commercial Print", unit: "in", w: 3.5, h: 2, bleed: 0.125, safe: 0.125, dpi: 300, note: "Standard North America 1/8 in bleed" },
  { id: "eu-bc", label: "EU Business Card (85×55 mm)", group: "Commercial Print", unit: "mm", w: 85, h: 55, bleed: 3, safe: 4, dpi: 300, note: "ISO standard 3 mm bleed" },
  { id: "us-letter", label: "US Letter (8.5×11 in)", group: "Commercial Print", unit: "in", w: 8.5, h: 11, bleed: 0.125, safe: 0.25, dpi: 300, note: "2625×3375 px exact at 300 DPI" },
  { id: "us-tabloid", label: "US Tabloid (11×17 in)", group: "Commercial Print", unit: "in", w: 11, h: 17, bleed: 0.125, safe: 0.25, dpi: 300, note: "3375×5175 px exact at 300 DPI" },
  { id: "a6", label: "A6 Postcard (105×148 mm)", group: "Commercial Print", unit: "mm", w: 105, h: 148, bleed: 3, safe: 4, dpi: 300, note: "ISO 216 A6 with 3 mm bleed" },
  { id: "a5", label: "A5 Flyer (148×210 mm)", group: "Commercial Print", unit: "mm", w: 148, h: 210, bleed: 3, safe: 5, dpi: 300, note: "ISO 216 A5 with 3 mm bleed" },
  { id: "a4", label: "A4 Brochure (210×297 mm)", group: "Commercial Print", unit: "mm", w: 210, h: 297, bleed: 3, safe: 5, dpi: 300, note: "ISO 216 A4 with 3 mm bleed" },
  { id: "a3", label: "A3 Poster (297×420 mm)", group: "Commercial Print", unit: "mm", w: 297, h: 420, bleed: 3, safe: 6, dpi: 300, note: "ISO 216 A3 with 3 mm bleed" },
  { id: "dl", label: "DL Rack Card (99×210 mm)", group: "Commercial Print", unit: "mm", w: 99, h: 210, bleed: 3, safe: 4, dpi: 300, note: "Standard tri-fold / envelope insert" },
  { id: "poster-18x24", label: "Poster (18×24 in)", group: "Commercial Print", unit: "in", w: 18, h: 24, bleed: 0.125, safe: 0.5, dpi: 150, note: "Large-format 150–300 DPI" },
  { id: "folding-carton", label: "Folding Carton Panel (120×180 mm)", group: "Packaging & Labels", unit: "mm", w: 120, h: 180, bleed: 3, safe: 4, dpi: 300, note: "SBS / FBB carton: 3 mm bleed, 4 mm safe" },
  { id: "corrugated-mailer", label: "Corrugated Mailer (280×200 mm)", group: "Packaging & Labels", unit: "mm", w: 280, h: 200, bleed: 6, safe: 8, dpi: 200, note: "E/B-flute die-cut tolerance: 6 mm (0.25 in)" },
  { id: "roll-label", label: "Roll Label (76×51 mm / 3×2 in)", group: "Packaging & Labels", unit: "mm", w: 76, h: 51, bleed: 1.5, safe: 2, dpi: 300, note: "Flexo / digital roll label: 1.5 mm (1/16 in)" },
  { id: "rigid-box", label: "Rigid Box Wrap Turn-In (200×150 mm)", group: "Packaging & Labels", unit: "mm", w: 200, h: 150, bleed: 20, safe: 6, dpi: 300, note: "Greyboard wrap turn-in: 15–20 mm (0.75 in)" },
];

const DPI_CHIPS = [72, 96, 150, 200, 300, 600];

const SOFTWARE_TABS = [
  {
    id: "illustrator",
    label: "Adobe Illustrator",
    steps: [
      "Open File → New (or File → Document Setup for an existing file).",
      "Enter the exact Trim Width and Trim Height (do not add bleed to the artboard size).",
      "Set Top, Bottom, Left, and Right Bleed to your target value (3 mm or 0.125 in).",
      "When exporting PDF: File → Save As → Adobe PDF → Marks and Bleeds → check 'Use Document Bleed Settings' and 'Trim Marks'.",
    ],
  },
  {
    id: "indesign",
    label: "Adobe InDesign",
    steps: [
      "Open File → New → Document and enter the finished Trim dimensions.",
      "Expand 'Bleed and Slug' and enter 3 mm (or 0.125 in) on all four edges (set Inside Bleed to 0 mm only for perfect-bound/saddle-stitched spreads if requested by your bindery).",
      "Set Margins to your Safe Zone value so live text frames snap safely inside trim.",
      "Export via File → Export → Adobe PDF (Print) → PDF/X-4:2008 → Marks and Bleeds → check 'Use Document Bleed Settings'.",
    ],
  },
  {
    id: "photoshop",
    label: "Adobe Photoshop",
    steps: [
      "Photoshop has no native PDF BleedBox setting — create your canvas directly at the Full Bleed pixel size shown above (e.g., 2625×3375 px for US Letter at 300 DPI).",
      "Place guides via View → Guides → New Guide Layout at your Bleed offset (trim line) and Bleed + Safe offset (safe zone).",
      "Keep all raster backgrounds extending to the canvas edge and keep text strictly inside the inner safe guides.",
      "Save as flattened PDF or TIFF (300 DPI, CMYK profile requested by your press) or place into InDesign/Illustrator to write proper PDF/X TrimBox/BleedBox.",
    ],
  },
  {
    id: "figma",
    label: "Figma",
    steps: [
      "Figma operates in CSS pixels (72/96 DPI) and lacks native CMYK or PDF BleedBox metadata.",
      "Set your Frame size to the Full Bleed size (or use a print plugin) and draw a non-exportable guide rectangle inset by the bleed value to mark Trim.",
      "Add a second inner guide inset by Bleed + Safe Margin to keep copy and logos safe.",
      "Export high-res PDF or 300 DPI PNG, then run through Illustrator/InDesign or inspect boxes in PursTech PDF Prepress Box Inspector.",
    ],
  },
  {
    id: "canva",
    label: "Canva",
    steps: [
      "Create your design at the exact finished Trim size (e.g., 8.5×11 in or 210×297 mm).",
      "Enable File → Settings → Show print bleed (adds a dashed outer bleed boundary) and Show margins.",
      "Extend background colors and photos all the way to the outer edge past the dashed bleed line.",
      "Download as 'PDF Print', check 'Crop marks and bleed', and select CMYK color profile (Pro) before sending to press.",
    ],
  },
];

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Parse decimal or fractional numeric input (e.g. "1/8", "3 1/2", "0.125", "8.5") */
function parseSmartNumber(raw: string): number | null {
  const s = raw.trim().replace(/["'”’]/g, "");
  if (!s) return null;
  // Mixed fraction e.g. "3 1/2" or "3-1/2"
  const mixed = s.match(/^(-?\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const whole = Number(mixed[1]);
    const num = Number(mixed[2]);
    const den = Number(mixed[3]);
    if (den !== 0 && Number.isFinite(whole) && Number.isFinite(num) && Number.isFinite(den)) {
      const sign = whole < 0 ? -1 : 1;
      return whole + sign * (num / den);
    }
    return null;
  }
  // Simple fraction e.g. "1/8", "3/16"
  const frac = s.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    if (den !== 0 && Number.isFinite(num) && Number.isFinite(den)) {
      return num / den;
    }
    return null;
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function fmt(n: number, dec = 2): string {
  if (!Number.isFinite(n)) return "0";
  const fixed = n.toFixed(dec);
  return fixed.replace(/\.?0+$/, "") || "0";
}

const MM_PER_IN = 25.4;
const PT_PER_IN = 72;

export default function BleedCalculatorClient({ children }: { children?: React.ReactNode }) {
  const [unit, setUnit] = useState<Unit>("in");
  const [activePreset, setActivePreset] = useState<string>("us-letter");

  const [trimWStr, setTrimWStr] = useState("8.5");
  const [trimHStr, setTrimHStr] = useState("11");
  const [asymmetric, setAsymmetric] = useState(false);
  const [bleedAllStr, setBleedAllStr] = useState("1/8");
  const [bleedTopStr, setBleedTopStr] = useState("1/8");
  const [bleedRightStr, setBleedRightStr] = useState("1/8");
  const [bleedBottomStr, setBleedBottomStr] = useState("1/8");
  const [bleedLeftStr, setBleedLeftStr] = useState("1/8");
  const [safeStr, setSafeStr] = useState("1/4");
  const [dpiStr, setDpiStr] = useState<string>("300");

  const [softwareTab, setSoftwareTab] = useState<string>("illustrator");
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState("");

  const applyPreset = (p: PrintPreset) => {
    setActivePreset(p.id);
    setUnit(p.unit);
    setTrimWStr(String(p.w));
    setTrimHStr(String(p.h));
    setAsymmetric(false);
    setBleedAllStr(String(p.bleed));
    setBleedTopStr(String(p.bleed));
    setBleedRightStr(String(p.bleed));
    setBleedBottomStr(String(p.bleed));
    setBleedLeftStr(String(p.bleed));
    setSafeStr(String(p.safe));
    setDpiStr(String(p.dpi));
  };

  const handleUnitSwitch = (next: Unit) => {
    if (next === unit) return;
    const factor = next === "mm" ? MM_PER_IN : 1 / MM_PER_IN;
    const conv = (s: string, dec: number) => {
      const parsed = parseSmartNumber(s);
      if (parsed === null) return s;
      return fmt(parsed * factor, dec);
    };
    const dec = next === "mm" ? 2 : 4;
    setTrimWStr(conv(trimWStr, dec));
    setTrimHStr(conv(trimHStr, dec));
    setBleedAllStr(conv(bleedAllStr, dec));
    setBleedTopStr(conv(bleedTopStr, dec));
    setBleedRightStr(conv(bleedRightStr, dec));
    setBleedBottomStr(conv(bleedBottomStr, dec));
    setBleedLeftStr(conv(bleedLeftStr, dec));
    setSafeStr(conv(safeStr, dec));
    setUnit(next);
    setActivePreset("custom");
  };

  const calc = useMemo(() => {
    const maxDim = unit === "mm" ? 5000 : 5000 / MM_PER_IN;
    const minDim = unit === "mm" ? 1 : 1 / MM_PER_IN;
    const maxMargin = unit === "mm" ? 100 : 100 / MM_PER_IN;

    const rawW = parseSmartNumber(trimWStr);
    const rawH = parseSmartNumber(trimHStr);
    const rawSafe = parseSmartNumber(safeStr);
    const rawAll = parseSmartNumber(bleedAllStr);

    const trimW = clamp(rawW ?? (unit === "mm" ? 210 : 8.5), minDim, maxDim);
    const trimH = clamp(rawH ?? (unit === "mm" ? 297 : 11), minDim, maxDim);
    const maxSafeBound = Math.max(0, Math.min(maxMargin, trimW / 2 - 0.01, trimH / 2 - 0.01));
    const safe = clamp(rawSafe ?? (unit === "mm" ? 4 : 0.125), 0, maxSafeBound);

    const bTop = clamp((asymmetric ? parseSmartNumber(bleedTopStr) : rawAll) ?? (unit === "mm" ? 3 : 0.125), 0, maxMargin);
    const bRight = clamp((asymmetric ? parseSmartNumber(bleedRightStr) : rawAll) ?? (unit === "mm" ? 3 : 0.125), 0, maxMargin);
    const bBottom = clamp((asymmetric ? parseSmartNumber(bleedBottomStr) : rawAll) ?? (unit === "mm" ? 3 : 0.125), 0, maxMargin);
    const bLeft = clamp((asymmetric ? parseSmartNumber(bleedLeftStr) : rawAll) ?? (unit === "mm" ? 3 : 0.125), 0, maxMargin);

    const rawDpi = Number(dpiStr);
    const safeDpi = Number.isFinite(rawDpi) && rawDpi > 0 ? clamp(rawDpi, 36, 1200) : 300;

    // Native-unit exact arithmetic (avoids intermediate mm rounding error on US Letter!)
    const bleedW = trimW + bLeft + bRight;
    const bleedH = trimH + bTop + bBottom;
    const safeW = Math.max(0, trimW - 2 * safe);
    const safeH = Math.max(0, trimH - 2 * safe);

    const toIn = (v: number) => (unit === "in" ? v : v / MM_PER_IN);
    const toMm = (v: number) => (unit === "mm" ? v : v * MM_PER_IN);

    const trimWIn = toIn(trimW);
    const trimHIn = toIn(trimH);
    const bleedWIn = toIn(bleedW);
    const bleedHIn = toIn(bleedH);
    const safeWIn = toIn(safeW);
    const safeHIn = toIn(safeH);

    const trimWMm = toMm(trimW);
    const trimHMm = toMm(trimH);
    const bleedWMm = toMm(bleedW);
    const bleedHMm = toMm(bleedH);
    const safeWMm = toMm(safeW);
    const safeHMm = toMm(safeH);

    const bTopMm = toMm(bTop);
    const bRightMm = toMm(bRight);
    const bBottomMm = toMm(bBottom);
    const bLeftMm = toMm(bLeft);
    const safeMm = toMm(safe);

    // Exact decimal pixels and rounded integer pixels
    const bleedPxWExact = bleedWIn * safeDpi;
    const bleedPxHExact = bleedHIn * safeDpi;
    const trimPxWExact = trimWIn * safeDpi;
    const trimPxHExact = trimHIn * safeDpi;
    const safePxWExact = safeWIn * safeDpi;
    const safePxHExact = safeHIn * safeDpi;

    // PostScript points (1 in = 72 pt)
    const bleedPtW = bleedWIn * PT_PER_IN;
    const bleedPtH = bleedHIn * PT_PER_IN;
    const trimPtW = trimWIn * PT_PER_IN;
    const trimPtH = trimHIn * PT_PER_IN;

    // PDF MediaBox includes 10 mm (~28.35 pt) slug for crop marks around BleedBox
    const cropSlugIn = 10 / MM_PER_IN;
    const mediaPtW = (bleedWIn + 2 * cropSlugIn) * PT_PER_IN;
    const mediaPtH = (bleedHIn + 2 * cropSlugIn) * PT_PER_IN;
    const slugPt = cropSlugIn * PT_PER_IN;
    const bleedPxWRound = Math.round(bleedPxWExact);
    const bleedPxHRound = Math.round(bleedPxHExact);
    const megapixels = (bleedPxWRound * bleedPxHRound) / 1_000_000;
    const cmyk8BitMb = (bleedPxWRound * bleedPxHRound * 4) / (1024 * 1024);
    const isUniformBleed =
      Math.abs(bTopMm - bRightMm) < 0.001 &&
      Math.abs(bTopMm - bBottomMm) < 0.001 &&
      Math.abs(bTopMm - bLeftMm) < 0.001;
    const trimGuideOffsetMm = bTopMm;
    const trimGuideOffsetPx = Math.round((trimGuideOffsetMm / MM_PER_IN) * safeDpi);
    const safeGuideOffsetMm = trimGuideOffsetMm + safeMm;
    const safeGuideOffsetPx = Math.round((safeGuideOffsetMm / MM_PER_IN) * safeDpi);

    return {
      unit,
      dpi: safeDpi,
      trimW, trimH, bleedW, bleedH, safeW, safeH,
      bTop, bRight, bBottom, bLeft, safe,
      trimWIn, trimHIn, bleedWIn, bleedHIn, safeWIn, safeHIn,
      trimWMm, trimHMm, bleedWMm, bleedHMm, safeWMm, safeHMm,
      bTopMm, bRightMm, bBottomMm, bLeftMm, safeMm,
      bleedPxWExact, bleedPxHExact,
      bleedPxW: Math.round(bleedPxWExact),
      bleedPxH: Math.round(bleedPxHExact),
      trimPxWExact, trimPxHExact,
      trimPxW: Math.round(trimPxWExact),
      trimPxH: Math.round(trimPxHExact),
      safePxWExact, safePxHExact,
      safePxW: Math.round(safePxWExact),
      safePxH: Math.round(safePxHExact),
      bleedPtW, bleedPtH, trimPtW, trimPtH,
      mediaPtW, mediaPtH, slugPt,
      megapixels,
      cmyk8BitMb,
      isUniformBleed,
      trimGuideOffsetMm,
      trimGuideOffsetPx,
      safeGuideOffsetMm,
      safeGuideOffsetPx,
      bLeftPt: toIn(bLeft) * PT_PER_IN,
      bBottomPt: toIn(bBottom) * PT_PER_IN,
      bRightPt: toIn(bRight) * PT_PER_IN,
      bTopPt: toIn(bTop) * PT_PER_IN,
      safePt: toIn(safe) * PT_PER_IN,
    };
  }, [unit, trimWStr, trimHStr, asymmetric, bleedAllStr, bleedTopStr, bleedRightStr, bleedBottomStr, bleedLeftStr, safeStr, dpiStr]);

  const handleCopySpec = async () => {
    const spec = [
      `PursTech Print Bleed Specification`,
      `----------------------------------`,
      `Trim Size:  ${fmt(calc.trimWMm, 2)} × ${fmt(calc.trimHMm, 2)} mm (${fmt(calc.trimWIn, 4)} × ${fmt(calc.trimHIn, 4)} in) | ${calc.trimPxW} × ${calc.trimPxH} px @ ${calc.dpi} DPI`,
      `Bleed Size: ${fmt(calc.bleedWMm, 2)} × ${fmt(calc.bleedHMm, 2)} mm (${fmt(calc.bleedWIn, 4)} × ${fmt(calc.bleedHIn, 4)} in) | ${calc.bleedPxW} × ${calc.bleedPxH} px @ ${calc.dpi} DPI`,
      `Safe Zone:  ${fmt(calc.safeWMm, 2)} × ${fmt(calc.safeHMm, 2)} mm (${fmt(calc.safeWIn, 4)} × ${fmt(calc.safeHIn, 4)} in) | ${calc.safePxW} × ${calc.safePxH} px @ ${calc.dpi} DPI`,
      `Bleed Edges (T/R/B/L): ${fmt(calc.bTopMm, 3)} / ${fmt(calc.bRightMm, 3)} / ${fmt(calc.bBottomMm, 3)} / ${fmt(calc.bLeftMm, 3)} mm`,
      `Safe Margin: ${fmt(calc.safeMm, 2)} mm (${fmt(calc.safeMm / MM_PER_IN, 4)} in)`,
      `Raster Payload: ${calc.megapixels.toFixed(2)} MP (~${calc.cmyk8BitMb.toFixed(1)} MB flattened 8-bit CMYK @ ${calc.dpi} DPI)`,
      `PDF Boxes (pt): TrimBox [${fmt(calc.slugPt + calc.bLeftPt, 2)} ${fmt(calc.slugPt + calc.bBottomPt, 2)} ${fmt(calc.slugPt + calc.bLeftPt + calc.trimPtW, 2)} ${fmt(calc.slugPt + calc.bBottomPt + calc.trimPtH, 2)}] | BleedBox [${fmt(calc.slugPt, 2)} ${fmt(calc.slugPt, 2)} ${fmt(calc.slugPt + calc.bleedPtW, 2)} ${fmt(calc.slugPt + calc.bleedPtH, 2)}]`,
    ].join("\n");
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(spec);
      } else {
        const ta = document.createElement("textarea");
        ta.value = spec;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedSpec(true);
      setTimeout(() => setCopiedSpec(false), 2000);
    } catch {
      setPdfNotice("Clipboard access was blocked by browser permissions.");
    }
  };

  const handleDownloadSvg = () => {
    const slug = 10; // 10 mm slug around bleed for crop marks
    const totalW = calc.bleedWMm + 2 * slug;
    const totalH = calc.bleedHMm + 2 * slug;
    const bleedX = slug;
    const bleedY = slug;
    const trimX = slug + calc.bLeftMm;
    const trimY = slug + calc.bTopMm;
    const safeX = trimX + calc.safeMm;
    const safeY = trimY + calc.safeMm;
    const markLen = 6;
    const gapT = Math.max(2, calc.bTopMm + 1.5);
    const gapR = Math.max(2, calc.bRightMm + 1.5);
    const gapB = Math.max(2, calc.bBottomMm + 1.5);
    const gapL = Math.max(2, calc.bLeftMm + 1.5);

    const cropLines = [
      // Top-left
      `<line x1="${fmt(trimX, 3)}" y1="${fmt(trimY - gapT, 3)}" x2="${fmt(trimX, 3)}" y2="${fmt(Math.max(0.5, trimY - gapT - markLen), 3)}" />`,
      `<line x1="${fmt(trimX - gapL, 3)}" y1="${fmt(trimY, 3)}" x2="${fmt(Math.max(0.5, trimX - gapL - markLen), 3)}" y2="${fmt(trimY, 3)}" />`,
      // Top-right
      `<line x1="${fmt(trimX + calc.trimWMm, 3)}" y1="${fmt(trimY - gapT, 3)}" x2="${fmt(trimX + calc.trimWMm, 3)}" y2="${fmt(Math.max(0.5, trimY - gapT - markLen), 3)}" />`,
      `<line x1="${fmt(trimX + calc.trimWMm + gapR, 3)}" y1="${fmt(trimY, 3)}" x2="${fmt(Math.min(totalW - 0.5, trimX + calc.trimWMm + gapR + markLen), 3)}" y2="${fmt(trimY, 3)}" />`,
      // Bottom-left
      `<line x1="${fmt(trimX, 3)}" y1="${fmt(trimY + calc.trimHMm + gapB, 3)}" x2="${fmt(trimX, 3)}" y2="${fmt(Math.min(totalH - 0.5, trimY + calc.trimHMm + gapB + markLen), 3)}" />`,
      `<line x1="${fmt(trimX - gapL, 3)}" y1="${fmt(trimY + calc.trimHMm, 3)}" x2="${fmt(Math.max(0.5, trimX - gapL - markLen), 3)}" y2="${fmt(trimY + calc.trimHMm, 3)}" />`,
      // Bottom-right
      `<line x1="${fmt(trimX + calc.trimWMm, 3)}" y1="${fmt(trimY + calc.trimHMm + gapB, 3)}" x2="${fmt(trimX + calc.trimWMm, 3)}" y2="${fmt(Math.min(totalH - 0.5, trimY + calc.trimHMm + gapB + markLen), 3)}" />`,
      `<line x1="${fmt(trimX + calc.trimWMm + gapR, 3)}" y1="${fmt(trimY + calc.trimHMm, 3)}" x2="${fmt(Math.min(totalW - 0.5, trimX + calc.trimWMm + gapR + markLen), 3)}" y2="${fmt(trimY + calc.trimHMm, 3)}" />`,
    ].join("\n    ");

    const titleText = escapeXml(
      `1:1 Print Template — Trim ${fmt(calc.trimWMm, 2)}x${fmt(calc.trimHMm, 2)}mm | Bleed ${fmt(calc.bleedWMm, 2)}x${fmt(calc.bleedHMm, 2)}mm`
    );

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(totalW, 3)}mm" height="${fmt(totalH, 3)}mm" viewBox="0 0 ${fmt(totalW, 3)} ${fmt(totalH, 3)}">
  <title>${titleText}</title>
  <g id="bleed" fill="none" stroke="#EF4444" stroke-width="0.25">
    <rect x="${fmt(bleedX, 3)}" y="${fmt(bleedY, 3)}" width="${fmt(calc.bleedWMm, 3)}" height="${fmt(calc.bleedHMm, 3)}" />
  </g>
  <g id="trim" fill="none" stroke="#111827" stroke-width="0.25" stroke-dasharray="2 1.5">
    <rect x="${fmt(trimX, 3)}" y="${fmt(trimY, 3)}" width="${fmt(calc.trimWMm, 3)}" height="${fmt(calc.trimHMm, 3)}" />
  </g>
  <g id="safe-zone" fill="none" stroke="#10B981" stroke-width="0.25" stroke-dasharray="1.5 1.5">
    <rect x="${fmt(safeX, 3)}" y="${fmt(safeY, 3)}" width="${fmt(calc.safeWMm, 3)}" height="${fmt(calc.safeHMm, 3)}" />
  </g>
  <g id="crop-marks" fill="none" stroke="#000000" stroke-width="0.2">
    ${cropLines}
  </g>
</svg>`;

    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bleed-template-${fmt(calc.trimWMm, 0)}x${fmt(calc.trimHMm, 0)}mm.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadPdf = async () => {
    setPdfNotice("");
    if (calc.mediaPtW > 14400 || calc.mediaPtH > 14400) {
      setPdfNotice("Page exceeds PDF 1.7 limit of 14,400 pt (200 in / 5,080 mm). Export Layered SVG instead or reduce size.");
      return;
    }
    setExportingPdf(true);
    try {
      const pdfDoc = await PDFDocument.create();
      pdfDoc.setTitle(`Print Bleed Template ${fmt(calc.trimWMm, 2)}x${fmt(calc.trimHMm, 2)}mm`);
      pdfDoc.setCreator("PursTech Bleed Calculator");

      const page = pdfDoc.addPage([calc.mediaPtW, calc.mediaPtH]);

      // Set real ISO 15930 PDF page geometry boxes
      const bleedX = calc.slugPt;
      const bleedY = calc.slugPt;
      const trimX = bleedX + calc.bLeftPt;
      const trimY = bleedY + calc.bBottomPt;
      const safeX = trimX + calc.safePt;
      const safeY = trimY + calc.safePt;

      page.setBleedBox(bleedX, bleedY, calc.bleedPtW, calc.bleedPtH);
      page.setTrimBox(trimX, trimY, calc.trimPtW, calc.trimPtH);
      page.setArtBox(safeX, safeY, Math.max(1, calc.trimPtW - 2 * calc.safePt), Math.max(1, calc.trimPtH - 2 * calc.safePt));

      // Draw BleedBox (red)
      page.drawRectangle({
        x: bleedX,
        y: bleedY,
        width: calc.bleedPtW,
        height: calc.bleedPtH,
        borderColor: rgb(0.94, 0.27, 0.27),
        borderWidth: 0.75,
      });

      // Draw TrimBox (black)
      page.drawRectangle({
        x: trimX,
        y: trimY,
        width: calc.trimPtW,
        height: calc.trimPtH,
        borderColor: rgb(0.08, 0.08, 0.08),
        borderWidth: 0.75,
        borderDashArray: [4, 3],
      });

      // Draw Safe Zone (emerald)
      if (calc.trimPtW > 2 * calc.safePt && calc.trimPtH > 2 * calc.safePt) {
        page.drawRectangle({
          x: safeX,
          y: safeY,
          width: calc.trimPtW - 2 * calc.safePt,
          height: calc.trimPtH - 2 * calc.safePt,
          borderColor: rgb(0.06, 0.72, 0.51),
          borderWidth: 0.65,
          borderDashArray: [3, 3],
        });
      }

      // Draw Trim Crop Marks in slug (per-edge gaps so asymmetric bleeds stay cleanly on-canvas)
      const gapL = Math.max(6, calc.bLeftPt + 4);
      const gapR = Math.max(6, calc.bRightPt + 4);
      const gapB = Math.max(6, calc.bBottomPt + 4);
      const gapT = Math.max(6, calc.bTopPt + 4);
      const len = 14;
      const markColor = rgb(0, 0, 0);
      const drawMark = (x1: number, y1: number, x2: number, y2: number) =>
        page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.5, color: markColor });

      // Bottom-left
      drawMark(trimX, trimY - gapB, trimX, Math.max(2, trimY - gapB - len));
      drawMark(trimX - gapL, trimY, Math.max(2, trimX - gapL - len), trimY);
      // Bottom-right
      drawMark(trimX + calc.trimPtW, trimY - gapB, trimX + calc.trimPtW, Math.max(2, trimY - gapB - len));
      drawMark(trimX + calc.trimPtW + gapR, trimY, Math.min(calc.mediaPtW - 2, trimX + calc.trimPtW + gapR + len), trimY);
      // Top-left
      drawMark(trimX, trimY + calc.trimPtH + gapT, trimX, Math.min(calc.mediaPtH - 2, trimY + calc.trimPtH + gapT + len));
      drawMark(trimX - gapL, trimY + calc.trimPtH, Math.max(2, trimX - gapL - len), trimY + calc.trimPtH);
      // Top-right
      drawMark(trimX + calc.trimPtW, trimY + calc.trimPtH + gapT, trimX + calc.trimPtW, Math.min(calc.mediaPtH - 2, trimY + calc.trimPtH + gapT + len));
      drawMark(trimX + calc.trimPtW + gapR, trimY + calc.trimPtH, Math.min(calc.mediaPtW - 2, trimX + calc.trimPtW + gapR + len), trimY + calc.trimPtH);

      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bleed-template-${fmt(calc.trimWMm, 0)}x${fmt(calc.trimHMm, 0)}mm.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setPdfNotice("Could not build PDF template — please check dimensions.");
    } finally {
      setExportingPdf(false);
    }
  };

  // Interactive 3-zone preview geometry (proportional inside 440×320 SVG viewport)
  const preview = useMemo(() => {
    const vbW = 440;
    const vbH = 320;
    const pad = 42;
    const maxW = vbW - pad * 2;
    const maxH = vbH - pad * 2;
    const scale = Math.min(maxW / Math.max(1, calc.bleedWMm), maxH / Math.max(1, calc.bleedHMm));
    const bw = calc.bleedWMm * scale;
    const bh = calc.bleedHMm * scale;
    const bx = (vbW - bw) / 2;
    const by = (vbH - bh) / 2;

    // Ensure bleed & safe offsets are visually legible even on large posters
    const visBLeft = calc.bLeftMm > 0 ? Math.max(6, calc.bLeftMm * scale) : 0;
    const visBRight = calc.bRightMm > 0 ? Math.max(6, calc.bRightMm * scale) : 0;
    const visBTop = calc.bTopMm > 0 ? Math.max(6, calc.bTopMm * scale) : 0;
    const visBBottom = calc.bBottomMm > 0 ? Math.max(6, calc.bBottomMm * scale) : 0;

    const tx = bx + Math.min(visBLeft, bw * 0.2);
    const ty = by + Math.min(visBTop, bh * 0.2);
    const tw = Math.max(24, bw - Math.min(visBLeft + visBRight, bw * 0.4));
    const th = Math.max(24, bh - Math.min(visBTop + visBBottom, bh * 0.4));

    const visSafe = calc.safeMm > 0 ? Math.max(6, Math.min(calc.safeMm * scale, tw * 0.22, th * 0.22)) : 0;
    const sx = tx + visSafe;
    const sy = ty + visSafe;
    const sw = Math.max(12, tw - 2 * visSafe);
    const sh = Math.max(12, th - 2 * visSafe);

    return { vbW, vbH, bx, by, bw, bh, tx, ty, tw, th, sx, sy, sw, sh };
  }, [calc]);

  const activeSoftware = SOFTWARE_TABS.find((t) => t.id === softwareTab) ?? SOFTWARE_TABS[0];

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col">
      {/* Navbar */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">
            Purs<span className="text-[#A78BFA]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6 text-sm">
            <Link href="/tools" className="text-gray-400 hover:text-white transition-colors font-medium py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">All Tools</Link>
            <Link href="/categories/print" className="hidden sm:inline text-gray-400 hover:text-white transition-colors font-medium py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Print &amp; Packaging</Link>
            <Link href="/blog" className="text-gray-400 hover:text-white transition-colors font-medium py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Blog</Link>
            <Link href="/tools" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">
              84+ Free Tools ⚡
            </Link>
          </div>
        </div>
      </nav>

    <main className="py-8 px-4 sm:px-6 lg:px-8 flex-1 w-full min-w-0">
      <div className="max-w-7xl mx-auto">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-400 mb-4 flex items-center gap-2">
          <Link href="/" className="hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Home</Link>
          <span>/</span>
          <Link href="/tools" className="hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Tools</Link>
          <span>/</span>
          <Link href="/categories/print" className="hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Print &amp; Packaging</Link>
          <span>/</span>
          <span className="text-gray-200">Print Bleed Calculator</span>
        </nav>
        {children}

        {/* Preset Ribbon */}
        <section className="bg-[#0F1020] border border-white/10 rounded-2xl p-4 sm:p-5 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gray-300">
              <Layers className="w-4 h-4 text-[#A78BFA]" />
              Commercial Print &amp; Packaging Presets
            </div>
            <div className="inline-flex rounded-xl bg-black/40 border border-white/10 p-1">
              {(["in", "mm"] as Unit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => handleUnitSwitch(u)}
                  className={`px-3.5 py-1 rounded-lg text-xs font-bold transition ${
                    unit === u
                      ? "bg-[#6C3AFF] text-white shadow"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  {u === "in" ? "Inches (in)" : "Millimeters (mm)"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(["Commercial Print", "Packaging & Labels"] as const).map((grp) => (
              <div key={grp} className="bg-black/30 border border-white/5 rounded-xl p-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#22D3EE] mb-2">{grp}</div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.filter((p) => p.group === grp).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                        activePreset === p.id
                          ? "bg-[#6C3AFF]/25 border-[#6C3AFF] text-white"
                          : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Main Workspace: Inputs + Live 3-Zone SVG Diagram */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
          {/* Left Controls */}
          <section className="lg:col-span-5 bg-[#0F1020] border border-white/10 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <SlidersHorizontal className="w-4 h-4 text-[#22D3EE]" />
              Trim, Bleed &amp; Resolution Inputs
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-gray-400 font-medium block mb-1">
                  Trim Width ({unit})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={trimWStr}
                  onChange={(e) => { setTrimWStr(e.target.value); setActivePreset("custom"); }}
                  placeholder={unit === "in" ? "e.g. 8.5 or 3 1/2" : "e.g. 210"}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400 font-medium block mb-1">
                  Trim Height ({unit})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={trimHStr}
                  onChange={(e) => { setTrimHStr(e.target.value); setActivePreset("custom"); }}
                  placeholder={unit === "in" ? "e.g. 11" : "e.g. 297"}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                />
              </label>
            </div>

            {/* Bleed controls */}
            <div className="bg-black/30 border border-white/10 rounded-xl p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-300">
                  Bleed Allowance ({unit}) — supports fractions like <code className="text-[#22D3EE]">1/8</code>
                </span>
                <button
                  type="button"
                  onClick={() => setAsymmetric(!asymmetric)}
                  className="text-[11px] font-semibold text-[#A78BFA] hover:underline"
                >
                  {asymmetric ? "Use Uniform Bleed" : "4-Edge Asymmetric"}
                </button>
              </div>

              {!asymmetric ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={bleedAllStr}
                    onChange={(e) => {
                      setBleedAllStr(e.target.value);
                      setBleedTopStr(e.target.value);
                      setBleedRightStr(e.target.value);
                      setBleedBottomStr(e.target.value);
                      setBleedLeftStr(e.target.value);
                      setActivePreset("custom");
                    }}
                    className="w-28 bg-black/60 border border-white/15 rounded-lg px-3 py-1.5 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                  />
                  {(unit === "in" ? ["1/16", "1/8", "3/16", "1/4"] : ["1.5", "3", "5", "6", "20"]).map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => {
                        setBleedAllStr(chip);
                        setBleedTopStr(chip);
                        setBleedRightStr(chip);
                        setBleedBottomStr(chip);
                        setBleedLeftStr(chip);
                        setActivePreset("custom");
                      }}
                      className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-gray-200"
                    >
                      {chip} {unit}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: "Top", val: bleedTopStr, set: setBleedTopStr },
                    { label: "Right", val: bleedRightStr, set: setBleedRightStr },
                    { label: "Bottom", val: bleedBottomStr, set: setBleedBottomStr },
                    { label: "Left", val: bleedLeftStr, set: setBleedLeftStr },
                  ].map((edge) => (
                    <label key={edge.label} className="block">
                      <span className="text-[11px] text-gray-400 block mb-1">{edge.label}</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={edge.val}
                        onChange={(e) => { edge.set(e.target.value); setActivePreset("custom"); }}
                        className="w-full bg-black/60 border border-white/15 rounded-lg px-2 py-1.5 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>

            {/* Safe Zone & DPI */}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs text-gray-400 font-medium block mb-1">
                  Inner Safe Margin ({unit})
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={safeStr}
                  onChange={(e) => { setSafeStr(e.target.value); setActivePreset("custom"); }}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400 font-medium block mb-1">
                  Resolution (DPI, 36–1200)
                </span>
                <input
                  type="number"
                  min={36}
                  max={1200}
                  value={dpiStr}
                  onChange={(e) => setDpiStr(e.target.value)}
                  onBlur={() => setDpiStr(String(calc.dpi))}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DPI_CHIPS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDpiStr(String(d))}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                    calc.dpi === d
                      ? "bg-[#22D3EE]/20 border-[#22D3EE] text-[#22D3EE]"
                      : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                  }`}
                >
                  {d} DPI
                </button>
              ))}
            </div>

            {/* Export Buttons */}
            <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="flex items-center justify-center gap-1.5 bg-[#6C3AFF] hover:bg-[#5B2AEF] text-white font-bold text-xs py-2.5 px-3 rounded-xl transition cursor-pointer transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
              >
                <FileCode2 className="w-4 h-4" />
                Layered SVG
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={exportingPdf}
                className="flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs py-2.5 px-3 rounded-xl transition cursor-pointer transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
              >
                <FileText className="w-4 h-4" />
                {exportingPdf ? "Building..." : "1:1 Box PDF"}
              </button>
              <button
                type="button"
                onClick={handleCopySpec}
                className="flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs py-2.5 px-3 rounded-xl transition cursor-pointer transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
              >
                {copiedSpec ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copiedSpec ? "Copied!" : "Copy Spec"}
              </button>
            </div>
            {pdfNotice && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
                {pdfNotice}
              </p>
            )}
          </section>

          {/* Right Live Preview + Exact Output Readout */}
          <section className="lg:col-span-7 bg-[#0F1020] border border-white/10 rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Scissors className="w-4 h-4 text-rose-400" />
                Live 3-Zone Prepress Geometry Preview
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium">
                <span className="flex items-center gap-1 text-rose-400"><span className="w-2.5 h-2.5 rounded-sm bg-rose-500/40 border border-rose-400 inline-block" /> Bleed</span>
                <span className="flex items-center gap-1 text-white"><span className="w-2.5 h-2.5 rounded-sm border border-dashed border-white inline-block" /> Trim</span>
                <span className="flex items-center gap-1 text-emerald-400"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500/20 border border-dashed border-emerald-400 inline-block" /> Safe Zone</span>
              </div>
            </div>

            {/* Fixed-height container to guarantee CLS < 0.02 */}
            <div className="w-full min-h-[320px] bg-[#080912] border border-white/10 rounded-xl flex items-center justify-center p-2">
              <svg
                viewBox={`0 0 ${preview.vbW} ${preview.vbH}`}
                className="w-full h-[300px]"
                role="img"
                aria-label="Interactive print bleed, trim, and safe zone diagram"
              >
                {/* Bleed outer rectangle */}
                <rect
                  x={preview.bx}
                  y={preview.by}
                  width={preview.bw}
                  height={preview.bh}
                  fill="rgba(239, 68, 68, 0.14)"
                  stroke="#F87171"
                  strokeWidth="1.5"
                />
                {/* Trim rectangle */}
                <rect
                  x={preview.tx}
                  y={preview.ty}
                  width={preview.tw}
                  height={preview.th}
                  fill="rgba(17, 24, 39, 0.85)"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                  strokeDasharray="5 3"
                />
                {/* Safe Zone rectangle */}
                <rect
                  x={preview.sx}
                  y={preview.sy}
                  width={preview.sw}
                  height={preview.sh}
                  fill="rgba(16, 185, 129, 0.12)"
                  stroke="#34D399"
                  strokeWidth="1.25"
                  strokeDasharray="4 3"
                />
                {/* Crop marks */}
                <g stroke="#9CA3AF" strokeWidth="1">
                  <line x1={preview.tx} y1={preview.by - 4} x2={preview.tx} y2={preview.by - 14} />
                  <line x1={preview.bx - 4} y1={preview.ty} x2={preview.bx - 14} y2={preview.ty} />
                  <line x1={preview.tx + preview.tw} y1={preview.by - 4} x2={preview.tx + preview.tw} y2={preview.by - 14} />
                  <line x1={preview.bx + preview.bw + 4} y1={preview.ty} x2={preview.bx + preview.bw + 14} y2={preview.ty} />
                  <line x1={preview.tx} y1={preview.by + preview.bh + 4} x2={preview.tx} y2={preview.by + preview.bh + 14} />
                  <line x1={preview.bx - 4} y1={preview.ty + preview.th} x2={preview.bx - 14} y2={preview.ty + preview.th} />
                  <line x1={preview.tx + preview.tw} y1={preview.by + preview.bh + 4} x2={preview.tx + preview.tw} y2={preview.by + preview.bh + 14} />
                  <line x1={preview.bx + preview.bw + 4} y1={preview.ty + preview.th} x2={preview.bx + preview.bw + 14} y2={preview.ty + preview.th} />
                </g>
                {/* Dimension labels */}
                <text x={preview.vbW / 2} y={preview.by - 16} textAnchor="middle" fill="#F87171" fontSize="11" fontWeight="700">
                  Full Bleed: {fmt(calc.bleedWMm, 2)} × {fmt(calc.bleedHMm, 2)} mm ({calc.bleedPxW} × {calc.bleedPxH} px @ {calc.dpi} DPI)
                </text>
                <text x={preview.vbW / 2} y={preview.vbH / 2 - 6} textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
                  Trim: {fmt(calc.trimWMm, 2)} × {fmt(calc.trimHMm, 2)} mm
                </text>
                <text x={preview.vbW / 2} y={preview.vbH / 2 + 12} textAnchor="middle" fill="#34D399" fontSize="11" fontWeight="600">
                  Safe Area: {fmt(calc.safeWMm, 2)} × {fmt(calc.safeHMm, 2)} mm
                </text>
                <text x={preview.vbW / 2} y={preview.by + preview.bh + 24} textAnchor="middle" fill="#9CA3AF" fontSize="10">
                  Inches: {fmt(calc.bleedWIn, 4)}″ × {fmt(calc.bleedHIn, 4)}″ (Bleed) · {fmt(calc.trimWIn, 4)}″ × {fmt(calc.trimHIn, 4)}″ (Trim)
                </text>
              </svg>
            </div>

            {/* Output Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300 mb-1">Full Bleed (Document Size)</div>
                <div className="text-lg font-black text-white">{fmt(calc.bleedWMm, 2)} × {fmt(calc.bleedHMm, 2)} mm</div>
                <div className="text-xs text-gray-300 mt-0.5">{fmt(calc.bleedWIn, 4)} × {fmt(calc.bleedHIn, 4)} in</div>
                <div className="text-xs text-[#22D3EE] font-semibold mt-1">
                  {calc.bleedPxW} × {calc.bleedPxH} px
                  <span className="text-[10px] text-gray-400 block">
                    Exact: {fmt(calc.bleedPxWExact, 2)} × {fmt(calc.bleedPxHExact, 2)} px · {fmt(calc.bleedPtW, 1)}×{fmt(calc.bleedPtH, 1)} pt
                  </span>
                </div>
              </div>

              <div className="bg-white/5 border border-white/15 rounded-xl p-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-gray-300 mb-1">Finished Trim (TrimBox)</div>
                <div className="text-lg font-black text-white">{fmt(calc.trimWMm, 2)} × {fmt(calc.trimHMm, 2)} mm</div>
                <div className="text-xs text-gray-300 mt-0.5">{fmt(calc.trimWIn, 4)} × {fmt(calc.trimHIn, 4)} in</div>
                <div className="text-xs text-gray-200 font-semibold mt-1">
                  {calc.trimPxW} × {calc.trimPxH} px
                  <span className="text-[10px] text-gray-400 block">
                    Exact: {fmt(calc.trimPxWExact, 2)} × {fmt(calc.trimPxHExact, 2)} px · {fmt(calc.trimPtW, 1)}×{fmt(calc.trimPtH, 1)} pt
                  </span>
                </div>
              </div>

              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1">Safe Zone (Live Copy)</div>
                <div className="text-lg font-black text-white">{fmt(calc.safeWMm, 2)} × {fmt(calc.safeHMm, 2)} mm</div>
                <div className="text-xs text-gray-300 mt-0.5">{fmt(calc.safeWIn, 4)} × {fmt(calc.safeHIn, 4)} in</div>
                <div className="text-xs text-emerald-300 font-semibold mt-1">
                  {calc.safePxW} × {calc.safePxH} px
                  <span className="text-[10px] text-gray-400 block">
                    Margin: {fmt(calc.safeMm, 2)} mm ({fmt(calc.safeMm / MM_PER_IN, 4)} in) inside trim
                  </span>
                </div>
              </div>
            </div>
          
            {/* Raster Payload & Photoshop/Affinity Guide Offsets */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs pt-2 border-t border-white/10">
              <div className="bg-black/40 border border-white/10 rounded-xl p-3">
                <div className="text-[10px] uppercase tracking-wider text-gray-400">Artboard Raster Payload</div>
                <div className="font-mono tabular-nums font-bold text-white mt-0.5">{calc.megapixels.toFixed(2)} MP · {calc.cmyk8BitMb.toFixed(1)} MB</div>
                <div className="text-[11px] text-gray-400">Flattened 8-bit CMYK @ {calc.dpi} DPI</div>
              </div>
              <div className="bg-black/40 border border-white/10 rounded-xl p-3">
                <div className="text-[10px] uppercase tracking-wider text-gray-400">Trim Guide (from Edge)</div>
                <div className="font-mono tabular-nums font-bold text-[#22D3EE] mt-0.5">
                  {calc.isUniformBleed
                    ? `${calc.trimGuideOffsetMm.toFixed(2)} mm (${calc.trimGuideOffsetPx} px)`
                    : `T ${calc.bTopMm.toFixed(1)} / R ${calc.bRightMm.toFixed(1)} / B ${calc.bBottomMm.toFixed(1)} / L ${calc.bLeftMm.toFixed(1)} mm`}
                </div>
                <div className="text-[11px] text-gray-400">Photoshop / Affinity trim guide</div>
              </div>
              <div className="bg-black/40 border border-white/10 rounded-xl p-3">
                <div className="text-[10px] uppercase tracking-wider text-gray-400">Safe Guide (from Edge)</div>
                <div className="font-mono tabular-nums font-bold text-emerald-400 mt-0.5">
                  {calc.isUniformBleed
                    ? `${calc.safeGuideOffsetMm.toFixed(2)} mm (${calc.safeGuideOffsetPx} px)`
                    : `Bleed + ${calc.safeMm.toFixed(1)} mm per edge`}
                </div>
                <div className="text-[11px] text-gray-400">Keep live type &amp; logos inside</div>
              </div>
            </div>
          </section>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Pick a Preset or Trim Size</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Select EU/US Business Card, A4, US Letter, Packaging Carton, or enter custom trim dimensions in mm or inches.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Choose Bleed & Safe Margin</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Use 3 mm (ISO), 1/8 in (US), 5 mm (packaging), or switch to 4-Edge Asymmetric bleed for book spines.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Set Output DPI & Check Guides</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Pick 300 DPI (commercial) or 150 DPI (large format) to read exact pixel dimensions, CMYK MB payload, and Photoshop guide offsets.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Export Layered SVG or 1:1 PDF</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Download a 1:1 layered SVG or PDF with explicit MediaBox, BleedBox, TrimBox, and offset crop marks.</p>
            </div>
            </div>
          </section>


        {/* Software Setup Mini-Tabs */}
        <section className="bg-[#0F1020] border border-white/10 rounded-2xl p-6 mb-8">
          <h2 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
            <Ruler className="w-5 h-5 text-[#A78BFA]" />
            How to Apply These Bleed Settings in Your Design App
          </h2>
          <div className="flex flex-wrap gap-2 mb-4">
            {SOFTWARE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSoftwareTab(t.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                  softwareTab === t.id
                    ? "bg-[#6C3AFF] border-[#6C3AFF] text-white"
                    : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <ol className="list-decimal list-inside space-y-2 text-sm text-gray-300">
            {activeSoftware.steps.map((s, idx) => (
              <li key={idx} className="leading-relaxed">{s}</li>
            ))}
          </ol>
        </section>

        {/* Reference Tables (Tier-1 SSR / AEO Grounding) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-[#0F1020] border border-white/10 rounded-2xl p-6 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-3">Standard Print &amp; Packaging Bleed Reference</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-2 pr-3">Application</th>
                  <th className="py-2 pr-3">Metric Bleed</th>
                  <th className="py-2 pr-3">Imperial Bleed</th>
                  <th className="py-2">Safe Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-gray-200">
                <tr><td className="py-2 pr-3 font-medium tabular-nums">Business Cards &amp; Flyers</td><td className="py-2 pr-3 tabular-nums">3 mm</td><td className="py-2 pr-3 tabular-nums">0.125 in (1/8″)</td><td className="py-2 tabular-nums">3–5 mm</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">Brochures &amp; Books</td><td className="py-2 pr-3 tabular-nums">3 mm</td><td className="py-2 pr-3 tabular-nums">0.125 in (1/8″)</td><td className="py-2 tabular-nums">5–6 mm</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">Folding Cartons (SBS/FBB)</td><td className="py-2 pr-3 tabular-nums">3 mm</td><td className="py-2 pr-3 tabular-nums">0.125 in</td><td className="py-2 tabular-nums">4–5 mm</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">Corrugated Mailer Boxes</td><td className="py-2 pr-3 tabular-nums">6 mm</td><td className="py-2 pr-3 tabular-nums">0.25 in (1/4″)</td><td className="py-2 tabular-nums">6–10 mm</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">Roll Labels (Flexo/Digital)</td><td className="py-2 pr-3 tabular-nums">1.5 mm</td><td className="py-2 pr-3 tabular-nums">0.0625 in (1/16″)</td><td className="py-2 tabular-nums">2 mm</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">Rigid Box Paper Wrap</td><td className="py-2 pr-3 tabular-nums">15–20 mm</td><td className="py-2 pr-3 tabular-nums">0.625–0.75 in</td><td className="py-2 tabular-nums">6 mm</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">Large-Format Banners</td><td className="py-2 pr-3 tabular-nums">12–25 mm</td><td className="py-2 pr-3 tabular-nums">0.5–1.0 in</td><td className="py-2 tabular-nums">25–50 mm</td></tr>
              </tbody>
            </table>
          </div>

          <div className="bg-[#0F1020] border border-white/10 rounded-2xl p-6 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-3">Exact 300 DPI Full-Bleed Pixel Sizes</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-2 pr-3">Format</th>
                  <th className="py-2 pr-3">Trim Size</th>
                  <th className="py-2 pr-3">Bleed Size</th>
                  <th className="py-2">300 DPI Pixels</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-gray-200">
                <tr><td className="py-2 pr-3 font-medium tabular-nums">US Business Card</td><td className="py-2 pr-3 tabular-nums">3.5 × 2.0 in</td><td className="py-2 pr-3 tabular-nums">3.75 × 2.25 in</td><td className="py-2 text-[#22D3EE] font-mono tabular-nums">1125 × 675 px</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">EU Business Card</td><td className="py-2 pr-3 tabular-nums">85 × 55 mm</td><td className="py-2 pr-3 tabular-nums">91 × 61 mm</td><td className="py-2 text-[#22D3EE] font-mono tabular-nums">1075 × 720 px</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">US Letter</td><td className="py-2 pr-3 tabular-nums">8.5 × 11.0 in</td><td className="py-2 pr-3 tabular-nums">8.75 × 11.25 in</td><td className="py-2 text-[#22D3EE] font-mono tabular-nums">2625 × 3375 px</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">US Tabloid</td><td className="py-2 pr-3 tabular-nums">11.0 × 17.0 in</td><td className="py-2 pr-3 tabular-nums">11.25 × 17.25 in</td><td className="py-2 text-[#22D3EE] font-mono tabular-nums">3375 × 5175 px</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">ISO A5</td><td className="py-2 pr-3 tabular-nums">148 × 210 mm</td><td className="py-2 pr-3 tabular-nums">154 × 216 mm</td><td className="py-2 text-[#22D3EE] font-mono tabular-nums">1819 × 2551 px</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">ISO A4</td><td className="py-2 pr-3 tabular-nums">210 × 297 mm</td><td className="py-2 pr-3 tabular-nums">216 × 303 mm</td><td className="py-2 text-[#22D3EE] font-mono tabular-nums">2551 × 3579 px</td></tr>
                <tr><td className="py-2 pr-3 font-medium tabular-nums">ISO A3</td><td className="py-2 pr-3 tabular-nums">297 × 420 mm</td><td className="py-2 pr-3 tabular-nums">303 × 426 mm</td><td className="py-2 text-[#22D3EE] font-mono tabular-nums">3579 × 5031 px</td></tr>
              </tbody>
            </table>
          </div>
        </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">4 Common Bleed Mistakes That Cause Press Rejections</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">01</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Mixing 3 mm and 0.125 in</strong>
                  0.125 in equals 3.175 mm — a 0.175 mm per-edge delta that triggers automated JDF/PDF/X preflight errors on strict online print portals.
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">02</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Putting white borders inside bleed</strong>
                  Adding extra canvas margin without extending background ink still produces white slivers after guillotine trim variance (±0.5–1.0 mm).
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">03</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Crop marks sitting inside the bleed zone</strong>
                  Always offset trim marks outside the bleed edge so marks never show up if the cutter shifts.
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">04</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Thin borders near the trim line</strong>
                  Narrow decorative frames within 3 mm of trim look visibly uneven when guillotined; keep borders at least 5–6 mm inside trim.
                </div>
              </div>
            </div>
          </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">Frequently Asked Questions</h2>
            <div className="space-y-3">
            <details open className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>What is the difference between 3 mm bleed and 0.125 inch bleed?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>0.125 in equals 3.175 mm, making North American 1/8-inch bleed 0.175 mm wider per edge (0.35 mm wider overall) than European 3 mm ISO bleed. Always match the unit system your print vendor&apos;s preflight profile expects.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>Why is US Letter with 0.125 in bleed 2625×3375 px at 300 DPI?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>Because 8.5 + 0.25 = 8.75 in and 11.0 + 0.25 = 11.25 in. Multiplying natively by 300 DPI yields 2625 × 3375 px with zero fractional rounding error.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>Does this tool upload my specs or files to any server?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>No. All dimension math, SVG template generation, and pure-JS PDF box creation run 100% locally in your browser with zero server uploads.</p>
              </div>
            </details>
            </div>
          </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-3">PursTech Print Bleed Calculator vs. Competitors</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-2.5 pr-3 ">Feature</th>
                  <th className="py-2.5 pr-3 text-[#22D3EE]">PursTech Bleed Calculator</th>
                  <th className="py-2.5 pr-3 ">AltFTool / Basic Calculators</th>
                  <th className="py-2.5 pr-3 ">Canva / Photoshop Manual</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Price & Account</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">100% Free, No Login</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Free (web calculator only)</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Paid Pro / $20+/mo CC</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">4-Edge Asymmetric Spine Bleed</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">Yes (independent T/R/B/L)</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Uniform bleed only</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Manual guide math</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">1:1 Vector SVG & Box PDF Export</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">Yes (explicit TrimBox/BleedBox)</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">No file export</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Photoshop lacks PDF TrimBox</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">300 DPI Pixels + CMYK MB Payload</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">Live MP, MB & Guide px offsets</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Basic pixel readout</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Manual calculation</td></tr>
                <tr><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Client-Side Privacy</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">100% Local Browser</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Browser</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Cloud upload (Canva)</td></tr>
              </tbody>
            </table>
          </section>

        {/* Related Guide & Related Tools */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            href="/blog/print-bleed-trim-safe-zone-guide"
            className="bg-[#6C3AFF]/15 border border-[#6C3AFF]/40 hover:border-[#6C3AFF] rounded-2xl p-5 transition block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-[#C4B5FD] mb-1">Related Prepress Guide</div>
            <div className="text-base font-bold text-white mb-1">Print Bleed, Trim &amp; Safe Zone Engineering Guide →</div>
            <p className="text-xs text-gray-300">Deep dive into 3 mm vs 0.125 in preflight tolerances, corrugated vs folding carton bleed, and PDF/X-4 export settings.</p>
          </Link>

          <div className="bg-[#0F1020] border border-white/10 rounded-2xl p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#22D3EE] mb-2">Related Print &amp; Packaging Tools</div>
            <div className="flex flex-wrap gap-2">
              <Link href="/tools/pdf-prepress-box-inspector" className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">PDF Prepress Box Inspector</Link>
              <Link href="/tools/print-sheet-imposition-calculator" className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Sheet Imposition Calculator</Link>
              <Link href="/tools/packaging-dieline-generator" className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Packaging Dieline Generator</Link>
              <Link href="/tools/scale-calculator" className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Scale Calculator</Link>
            </div>
          </div>
        </section>



        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">How much bleed and safe margin do I need for 300 DPI commercial printing?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Standard ISO/European printers require 3 mm bleed per edge (e.g., A4 becomes 216×303 mm or 2,551×3,579 px at 300 DPI), North American presses require 0.125 in / 3.175 mm (US Letter becomes 8.75×11.25 in or 2,625×3,375 px), and folding cartons require 5 mm bleed with a 3–5 mm inner safe margin for text and logos.</p>
        </section>

        {/* Editorial E-E-A-T & Verification Attribution */}
        <div className="mt-10 bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">MI</span>
            <div>
              <span className="text-white font-semibold">Engineered &amp; Verified by <Link href="/about" className="text-[#00D4FF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Mahad Ikram</Link></span>
              <span className="block text-[11px] text-gray-500">Founder &amp; Lead Developer at PursTech · 100% Client-Side Browser Execution Verified (Dec 2026)</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
            <Link href="/about" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Editorial Standards</Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Privacy Architecture</Link>
          </div>
        </div>
      </div>
    </main>
      <footer className="border-t border-white/5 mt-20 py-10 pb-24 sm:pb-14 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            84+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 text-xs text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Blog &amp; Guides</Link>
            <Link href="/about" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">About Us</Link>
            <Link href="/contact" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Contact</Link>
            <Link href="/privacy" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Terms of Service</Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Disclaimer</Link>
          </div>
          <p className="text-gray-600 text-xs mt-4">
            © 2026 PursTech · Engineered by <Link href="/about" className="text-gray-500 hover:text-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Mahad Ikram</Link>. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
