"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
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

const ArrowLeftRight = ({ className }: IconProps) => (
  <IconBase className={className}>
    <path d="M8 3 4 7l4 4" />
    <path d="M4 7h16" />
    <path d="m16 21 4-4-4-4" />
    <path d="M20 17H4" />
  </IconBase>
);
const Compass = ({ className }: IconProps) => (
  <IconBase className={className}>
    <circle cx="12" cy="12" r="10" />
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
  </IconBase>
);
const Download = ({ className }: IconProps) => (
  <IconBase className={className}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" x2="12" y1="15" y2="3" />
  </IconBase>
);
const Percent = ({ className }: IconProps) => (
  <IconBase className={className}>
    <line x1="19" x2="5" y1="5" y2="19" />
    <circle cx="6.5" cy="6.5" r="2.5" />
    <circle cx="17.5" cy="17.5" r="2.5" />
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
const Search = ({ className }: IconProps) => (
  <IconBase className={className}>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </IconBase>
);
import AdSlot from "@/components/AdSlot";

type TabId = "convert" | "print-pct" | "finder" | "scale-bar";
type LengthUnit = "mm" | "cm" | "m" | "km" | "in" | "ft" | "yd" | "mi";
type DimensionMode = "linear" | "area" | "volume";

interface ScalePreset {
  id: string;
  label: string;
  group: "ISO 5455 Metric" | "US Architect Imperial" | "US Civil Engineer";
  ratio: number; // 1 : ratio (e.g., 50 for 1:50, 48 for 1/4"=1')
  useCase: string;
}

const SCALE_PRESETS: ScalePreset[] = [
  // ISO 5455 Metric
  { id: "m-1", label: "1:1 (Full Size)", group: "ISO 5455 Metric", ratio: 1, useCase: "Joinery, hardware, packaging dielines" },
  { id: "m-2", label: "1:2", group: "ISO 5455 Metric", ratio: 2, useCase: "Detail sections, furniture parts" },
  { id: "m-5", label: "1:5", group: "ISO 5455 Metric", ratio: 5, useCase: "Wall sections, construction details" },
  { id: "m-10", label: "1:10", group: "ISO 5455 Metric", ratio: 10, useCase: "Millwork, interior elevations" },
  { id: "m-20", label: "1:20", group: "ISO 5455 Metric", ratio: 20, useCase: "Room plans, kitchen/bath layouts" },
  { id: "m-25", label: "1:25", group: "ISO 5455 Metric", ratio: 25, useCase: "Stair details, structural sections" },
  { id: "m-50", label: "1:50", group: "ISO 5455 Metric", ratio: 50, useCase: "Standard residential floor plans (metric)" },
  { id: "m-75", label: "1:75", group: "ISO 5455 Metric", ratio: 75, useCase: "Intermediate floor plans (A3/A2 fit)" },
  { id: "m-100", label: "1:100", group: "ISO 5455 Metric", ratio: 100, useCase: "Building plans, elevations, sections" },
  { id: "m-200", label: "1:200", group: "ISO 5455 Metric", ratio: 200, useCase: "Site plans, commercial layouts" },
  { id: "m-250", label: "1:250", group: "ISO 5455 Metric", ratio: 250, useCase: "Small development site plans" },
  { id: "m-500", label: "1:500", group: "ISO 5455 Metric", ratio: 500, useCase: "Master site plans, grading" },
  { id: "m-1000", label: "1:1000", group: "ISO 5455 Metric", ratio: 1000, useCase: "Urban block & location maps" },
  { id: "m-2500", label: "1:2500", group: "ISO 5455 Metric", ratio: 2500, useCase: "Cadastral & district mapping" },
  // US Architect Imperial
  { id: "a-3", label: '3" = 1\' (1:4)', group: "US Architect Imperial", ratio: 4, useCase: "Large architectural details" },
  { id: "a-1.5", label: '1-1/2" = 1\' (1:8)', group: "US Architect Imperial", ratio: 8, useCase: "Cabinetry & section details" },
  { id: "a-1", label: '1" = 1\' (1:12)', group: "US Architect Imperial", ratio: 12, useCase: "Wall sections, stairs" },
  { id: "a-3/4", label: '3/4" = 1\' (1:16)', group: "US Architect Imperial", ratio: 16, useCase: "Enlarged details" },
  { id: "a-1/2", label: '1/2" = 1\' (1:24)', group: "US Architect Imperial", ratio: 24, useCase: "Interior elevations, baths" },
  { id: "a-3/8", label: '3/8" = 1\' (1:32)', group: "US Architect Imperial", ratio: 32, useCase: "Small residential plans" },
  { id: "a-1/4", label: '1/4" = 1\' (1:48)', group: "US Architect Imperial", ratio: 48, useCase: "Standard US residential floor plans" },
  { id: "a-3/16", label: '3/16" = 1\' (1:64)', group: "US Architect Imperial", ratio: 64, useCase: "Medium commercial floor plans" },
  { id: "a-1/8", label: '1/8" = 1\' (1:96)', group: "US Architect Imperial", ratio: 96, useCase: "Commercial floor plans & elevations" },
  { id: "a-3/32", label: '3/32" = 1\' (1:128)', group: "US Architect Imperial", ratio: 128, useCase: "Large commercial buildings" },
  { id: "a-1/16", label: '1/16" = 1\' (1:192)', group: "US Architect Imperial", ratio: 192, useCase: "Site & campus plans" },
  { id: "a-1/32", label: '1/32" = 1\' (1:384)', group: "US Architect Imperial", ratio: 384, useCase: "Large site overview" },
  // US Civil Engineer
  { id: "e-10", label: '1" = 10\' (1:120)', group: "US Civil Engineer", ratio: 120, useCase: "Site & utility details" },
  { id: "e-20", label: '1" = 20\' (1:240)', group: "US Civil Engineer", ratio: 240, useCase: "Civil grading & lot surveys" },
  { id: "e-30", label: '1" = 30\' (1:360)', group: "US Civil Engineer", ratio: 360, useCase: "Subdivision & street plans" },
  { id: "e-40", label: '1" = 40\' (1:480)', group: "US Civil Engineer", ratio: 480, useCase: "Commercial site engineering" },
  { id: "e-50", label: '1" = 50\' (1:600)', group: "US Civil Engineer", ratio: 600, useCase: "Municipal & road surveys" },
  { id: "e-60", label: '1" = 60\' (1:720)', group: "US Civil Engineer", ratio: 720, useCase: "Large tract civil maps" },
  { id: "e-100", label: '1" = 100\' (1:1200)', group: "US Civil Engineer", ratio: 1200, useCase: "Regional civil & parcel maps" },
];

const UNIT_TO_MM: Record<LengthUnit, number> = {
  mm: 1,
  cm: 10,
  m: 1000,
  km: 1_000_000,
  in: 25.4,
  ft: 304.8,
  yd: 914.4,
  mi: 1_609_344,
};

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function fmt(n: number, dec = 3): string {
  if (!Number.isFinite(n)) return "0";
  if (Math.abs(n) >= 1e9 || (Math.abs(n) > 0 && Math.abs(n) < 1e-5)) {
    return n.toExponential(3);
  }
  return n.toFixed(dec).replace(/\.?0+$/, "") || "0";
}

/** Parse feet-inches or fractions: e.g. `12'-6 1/2"`, `12' 6"`, `3 1/2`, `1/4`, `24.5` */
function parseArchLength(raw: string, defaultUnit: LengthUnit): number | null {
  const s = raw.trim();
  if (!s) return null;

  // Feet & inches pattern: 12'-6 1/2" or 12' 6.5" or 12'-6
  const ftIn = s.match(/^(\d+(?:\.\d+)?)\s*['’]\s*[-\s]?\s*(.*)$/);
  if (ftIn) {
    const feet = Number(ftIn[1]);
    const rest = ftIn[2].replace(/["”]/g, "").trim();
    let inches = 0;
    if (rest) {
      const parsedIn = parseSimpleFraction(rest);
      if (parsedIn === null) return null;
      inches = parsedIn;
    }
    if (!Number.isFinite(feet) || !Number.isFinite(inches)) return null;
    return feet * 304.8 + inches * 25.4;
  }

  // Plain inches with quote: 6 1/2"
  if (/["”]$/.test(s)) {
    const parsed = parseSimpleFraction(s.replace(/["”]/g, "").trim());
    return parsed === null ? null : parsed * 25.4;
  }

  const val = parseSimpleFraction(s);
  if (val === null) return null;
  return val * UNIT_TO_MM[defaultUnit];
}

function parseSimpleFraction(s: string): number | null {
  const mixed = s.match(/^(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const w = Number(mixed[1]);
    const n = Number(mixed[2]);
    const d = Number(mixed[3]);
    if (d > 0 && Number.isFinite(w) && Number.isFinite(n)) return w + n / d;
    return null;
  }
  const frac = s.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (frac) {
    const n = Number(frac[1]);
    const d = Number(frac[2]);
    if (d > 0 && Number.isFinite(n)) return n / d;
    return null;
  }
  const num = Number(s);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

/** Format millimeters to feet & inches rounded to nearest 1/16" */
function parsePositive(raw: string, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return clamp(n, min, max);
}

function formatFeetInches(mm: number): string {
  if (!Number.isFinite(mm) || mm < 0) return `0'-0"`;
  if (mm > 1e10) return `${(mm / 304.8).toExponential(3)} ft`;
  const totalIn = mm / 25.4;
  const totalSixteenths = Math.round(totalIn * 16);
  const feet = Math.floor(totalSixteenths / (12 * 16));
  const remSixteenths = totalSixteenths - feet * 12 * 16;
  const wholeIn = Math.floor(remSixteenths / 16);
  let num = remSixteenths % 16;
  let den = 16;
  while (num > 0 && num % 2 === 0) {
    num /= 2;
    den /= 2;
  }
  const fracPart = num > 0 ? ` ${num}/${den}` : "";
  return `${feet}'-${wholeIn}${fracPart}"`;
}

export default function ScaleCalculatorClient({ children }: { children?: React.ReactNode }) {
  const [tab, setTab] = useState<TabId>("convert");

  // Tab 1: Bidirectional Drawing <-> Real
  const [scaleA, setScaleA] = useState("1");
  const [scaleB, setScaleB] = useState("50");
  const [activePresetId, setActivePresetId] = useState("m-50");
  const [direction, setDirection] = useState<"drawing-to-real" | "real-to-drawing">("real-to-drawing");
  const [dimMode, setDimMode] = useState<DimensionMode>("linear");
  const [inputValStr, setInputValStr] = useState("12.5");
  const [inputUnit, setInputUnit] = useState<LengthUnit>("m");

  // Tab 2: Scale-to-Scale + Print %
  const [fromScaleB, setFromScaleB] = useState("100");
  const [toScaleB, setToScaleB] = useState("50");

  // Tab 3: Scale Factor Finder
  const [finderDrawStr, setFinderDrawStr] = useState("4");
  const [finderDrawUnit, setFinderDrawUnit] = useState<LengthUnit>("in");
  const [finderRealStr, setFinderRealStr] = useState("16");
  const [finderRealUnit, setFinderRealUnit] = useState<LengthUnit>("ft");

  // Tab 4: Graphic Scale Bar SVG
  const [barScaleB, setBarScaleB] = useState("50");
  const [barUnit, setBarUnit] = useState<"m" | "ft">("m");
  const [barMaxReal, setBarMaxReal] = useState("5");
  const [barDivisions, setBarDivisions] = useState("5");

  const applyPreset = (p: ScalePreset) => {
    setActivePresetId(p.id);
    setScaleA("1");
    setScaleB(String(p.ratio));
    if (p.group !== "ISO 5455 Metric") {
      setInputUnit(direction === "real-to-drawing" ? "ft" : "in");
    }
  };

  // Tab 1 Computation
  const conv = useMemo(() => {
    const a = parsePositive(scaleA, 1, 1e-6, 1e8);
    const b = parsePositive(scaleB, 50, 1e-6, 1e8);
    const k = clamp(b / a, 1e-8, 1e8); // Real / Drawing ratio

    if (dimMode === "linear") {
      const mmIn = clamp(parseArchLength(inputValStr, inputUnit) ?? 0, 0, 1e12);
      const mmOut = direction === "real-to-drawing" ? mmIn / k : mmIn * k;
      return {
        a, b, k,
        mmIn,
        mmOut,
        outPrimary: mmOut,
        formula:
          direction === "real-to-drawing"
            ? `Drawing = Real ÷ (${fmt(b, 4)}/${fmt(a, 4)}) = ${fmt(mmIn, 2)} mm ÷ ${fmt(k, 4)} = ${fmt(mmOut, 3)} mm`
            : `Real = Drawing × (${fmt(b, 4)}/${fmt(a, 4)}) = ${fmt(mmIn, 2)} mm × ${fmt(k, 4)} = ${fmt(mmOut, 2)} mm`,
      };
    }

    const exp = dimMode === "area" ? 2 : 3;
    const rawNum = clamp(parseSimpleFraction(inputValStr.trim()) ?? 0, 0, 1e12);
    const factor = Math.pow(k, exp);
    const outVal = direction === "real-to-drawing" ? rawNum / factor : rawNum * factor;
    return {
      a, b, k,
      mmIn: rawNum,
      mmOut: outVal,
      outPrimary: outVal,
      formula:
        direction === "real-to-drawing"
          ? `Drawing ${dimMode} = ${fmt(rawNum, 3)} ${inputUnit}${exp === 2 ? "²" : "³"} ÷ ${fmt(k, 3)}${exp === 2 ? "²" : "³"} (÷ ${fmt(factor, 2)}) = ${fmt(outVal, 6)} ${inputUnit}${exp === 2 ? "²" : "³"}`
          : `Real ${dimMode} = ${fmt(rawNum, 3)} ${inputUnit}${exp === 2 ? "²" : "³"} × ${fmt(k, 3)}${exp === 2 ? "²" : "³"} (× ${fmt(factor, 2)}) = ${fmt(outVal, 3)} ${inputUnit}${exp === 2 ? "²" : "³"}`,
    };
  }, [scaleA, scaleB, dimMode, inputValStr, inputUnit, direction]);

  // Tab 2 Computation: Scale-to-Scale Print %
  const printPct = useMemo(() => {
    const oldB = parsePositive(fromScaleB, 100, 1e-6, 1e8);
    const newB = parsePositive(toScaleB, 50, 1e-6, 1e8);
    const pct = (oldB / newB) * 100;
    const action = pct > 100 ? "Enlarge" : pct < 100 ? "Reduce" : "Print at Actual Size";
    return { oldB, newB, pct, action };
  }, [fromScaleB, toScaleB]);

  // Tab 3 Computation: Scale Factor Finder
  const finder = useMemo(() => {
    const rawDraw = parseArchLength(finderDrawStr, finderDrawUnit);
    const rawReal = parseArchLength(finderRealStr, finderRealUnit);
    const isValid = rawDraw !== null && rawReal !== null && rawDraw > 0 && rawReal > 0;
    const drawMm = clamp(isValid ? rawDraw : 1, 1e-6, 1e12);
    const realMm = clamp(isValid ? rawReal : 1, 1e-6, 1e12);
    const ratio = realMm / drawMm; // 1 : ratio
    const isReduction = ratio >= 1;
    const displayRatio = isReduction ? `1 : ${fmt(ratio, 3)}` : `${fmt(1 / ratio, 3)} : 1`;

    let nearest = SCALE_PRESETS[0];
    let bestPctDiff = Infinity;
    for (const p of SCALE_PRESETS) {
      const pctDiff = (Math.abs(ratio - p.ratio) / p.ratio) * 100;
      if (pctDiff < bestPctDiff) {
        bestPctDiff = pctDiff;
        nearest = p;
      }
    }
    return { isValid, drawMm, realMm, ratio, isReduction, displayRatio, nearest, bestPctDiff };
  }, [finderDrawStr, finderDrawUnit, finderRealStr, finderRealUnit]);

  // Tab 4 Computation: Graphic Scale Bar SVG
  const scaleBar = useMemo(() => {
    const ratio = parsePositive(barScaleB, 50, 1, 100_000);
    const maxReal = parsePositive(barMaxReal, 5, 0.1, 100_000);
    const divs = Math.round(parsePositive(barDivisions, 5, 2, 20)); // strict <= 20 ticks OOM cap
    const realMmTotal = maxReal * (barUnit === "m" ? 1000 : 304.8);
    const truePrintMm = realMmTotal / ratio;
    const printMmTotal = clamp(truePrintMm, 5, 1000);
    const isClamped = Math.abs(truePrintMm - printMmTotal) > 0.05;
    const stepReal = maxReal / divs;
    const stepMm = printMmTotal / divs;
    return { ratio, maxReal, divs, truePrintMm, printMmTotal, isClamped, stepReal, stepMm };
  }, [barScaleB, barUnit, barMaxReal, barDivisions]);

  const handleDownloadScaleBarSvg = () => {
    const padX = 12;
    const padY = 10;
    const barH = 5;
    const svgW = scaleBar.printMmTotal + padX * 2;
    const svgH = 26;

    const rects: string[] = [];
    const labels: string[] = [];
    for (let i = 0; i <= scaleBar.divs; i++) {
      const x = padX + i * scaleBar.stepMm;
      if (i < scaleBar.divs) {
        const fill = i % 2 === 0 ? "#111827" : "#FFFFFF";
        rects.push(
          `<rect x="${fmt(x, 3)}" y="${padY}" width="${fmt(scaleBar.stepMm, 3)}" height="${barH}" fill="${fill}" stroke="#111827" stroke-width="0.25" />`
        );
      }
      const val = fmt(i * scaleBar.stepReal, 2);
      const label = i === scaleBar.divs ? `${val} ${barUnit}` : val;
      labels.push(
        `<text x="${fmt(x, 3)}" y="${padY + barH + 5}" text-anchor="middle" font-family="Arial, sans-serif" font-size="3.2" fill="#111827">${escapeXml(label)}</text>`
      );
    }

    const title = escapeXml(`Graphic Scale Bar 1:${fmt(scaleBar.ratio, 0)} (0 to ${fmt(scaleBar.maxReal, 2)} ${barUnit})`);
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${fmt(svgW, 3)}mm" height="${svgH}mm" viewBox="0 0 ${fmt(svgW, 3)} ${svgH}">
  <title>${title}</title>
  <text x="${padX}" y="6.5" font-family="Arial, sans-serif" font-size="3.6" font-weight="bold" fill="#111827">${escapeXml(`SCALE 1:${fmt(scaleBar.ratio, 0)}`)}</text>
  <g id="scale-bar-segments">
    ${rects.join("\n    ")}
  </g>
  <g id="scale-bar-labels">
    ${labels.join("\n    ")}
  </g>
</svg>`;

    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `graphic-scale-bar-1-${fmt(scaleBar.ratio, 0)}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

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
          <span className="text-gray-200">Architectural &amp; Print Scale Calculator</span>
        </nav>
        {children}

        {/* 4-Tab Navigation */}
        <div className="flex flex-wrap gap-2 mb-6">
          {[
            { id: "convert" as TabId, label: "1. Drawing ↔ Real", icon: ArrowLeftRight },
            { id: "print-pct" as TabId, label: "2. Scale-to-Scale & Print %", icon: Percent },
            { id: "finder" as TabId, label: "3. Scale Factor Finder", icon: Search },
            { id: "scale-bar" as TabId, label: "4. Graphic Scale Bar SVG", icon: Ruler },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition ${
                  tab === t.id
                    ? "bg-[#6C3AFF] border-[#6C3AFF] text-white shadow-lg shadow-[#6C3AFF]/20"
                    : "bg-[#0F1020] border-white/10 text-gray-300 hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: BIDIRECTIONAL CONVERTER */}
        {tab === "convert" && (
          <div className="space-y-6 mb-8">
            {/* Grouped Presets */}
            <section className="bg-[#0F1020] border border-white/10 rounded-2xl p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-gray-300 mb-3 flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#22D3EE]" />
                Standard Scale Presets (ISO 5455 Metric · US Architect · US Engineer)
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {(["ISO 5455 Metric", "US Architect Imperial", "US Civil Engineer"] as const).map((grp) => (
                  <div key={grp} className="bg-black/30 border border-white/5 rounded-xl p-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#A78BFA] mb-2">{grp}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {SCALE_PRESETS.filter((p) => p.group === grp).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => applyPreset(p)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition ${
                            activePresetId === p.id
                              ? "bg-[#6C3AFF]/30 border-[#6C3AFF] text-white"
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

            {/* Converter Workspace */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-[#0F1020] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">Scale Ratio (A : B)</span>
                  <div className="inline-flex rounded-lg bg-black/40 border border-white/10 p-0.5">
                    {(["linear", "area", "volume"] as DimensionMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDimMode(m)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold capitalize transition ${
                          dimMode === m ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
                        }`}
                      >
                        {m === "linear" ? "Length" : m === "area" ? "Area (k²)" : "Vol (k³)"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0.000001}
                    max={100000000}
                    step="any"
                    value={scaleA}
                    onChange={(e) => { setScaleA(e.target.value); setActivePresetId("custom"); }}
                    className="w-24 bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white text-center focus:border-[#6C3AFF] focus:outline-none"
                  />
                  <span className="text-lg font-black text-gray-400">:</span>
                  <input
                    type="number"
                    min={0.000001}
                    max={100000000}
                    step="any"
                    value={scaleB}
                    onChange={(e) => { setScaleB(e.target.value); setActivePresetId("custom"); }}
                    className="flex-1 bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                  />
                </div>

                {/* Direction toggle */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDirection("real-to-drawing")}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                      direction === "real-to-drawing"
                        ? "bg-[#22D3EE]/20 border-[#22D3EE] text-[#22D3EE]"
                        : "bg-white/5 border-white/10 text-gray-300"
                    }`}
                  >
                    Real → Drawing
                  </button>
                  <button
                    type="button"
                    onClick={() => setDirection("drawing-to-real")}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                      direction === "drawing-to-real"
                        ? "bg-[#22D3EE]/20 border-[#22D3EE] text-[#22D3EE]"
                        : "bg-white/5 border-white/10 text-gray-300"
                    }`}
                  >
                    Drawing → Real
                  </button>
                </div>

                {/* Value & Unit */}
                <div className="grid grid-cols-3 gap-2">
                  <label className="col-span-2 block">
                    <span className="text-xs text-gray-400 block mb-1">
                      {direction === "real-to-drawing" ? "Real-World Measurement" : "Drawing / Print Measurement"}
                    </span>
                    <input
                      type="text"
                      value={inputValStr}
                      onChange={(e) => setInputValStr(e.target.value)}
                      placeholder={dimMode === "linear" ? "e.g. 12.5 or 12'-6 1/2\"" : "e.g. 100"}
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-gray-400 block mb-1">Unit</span>
                    <select
                      value={inputUnit}
                      onChange={(e) => setInputUnit(e.target.value as LengthUnit)}
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-2.5 py-2 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                    >
                      {(["mm", "cm", "m", "km", "in", "ft", "yd", "mi"] as LengthUnit[]).map((u) => (
                        <option key={u} value={u} className="bg-[#0F1020]">
                          {u}{dimMode === "area" ? "²" : dimMode === "volume" ? "³" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="bg-black/40 border border-white/10 rounded-xl p-3 text-xs text-gray-300 font-mono tabular-nums break-words">
                  {conv.formula}
                </div>
              </div>

              {/* Simultaneous Multi-Unit Output */}
              <div className="lg:col-span-7 bg-[#0F1020] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#22D3EE] mb-3">
                    {direction === "real-to-drawing" ? "Scaled Drawing / Print Output" : "Real-World Output"} ({dimMode})
                  </div>

                  {dimMode === "linear" ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div className="bg-[#6C3AFF]/15 border border-[#6C3AFF]/40 rounded-xl p-3.5 col-span-2 sm:col-span-3">
                        <div className="text-[11px] uppercase tracking-wider text-[#C4B5FD] font-bold">Architectural Feet &amp; Inches (Nearest 1/16&quot;)</div>
                        <div className="text-2xl sm:text-3xl font-black text-white mt-0.5">{formatFeetInches(conv.mmOut)}</div>
                      </div>
                      {[
                        { label: "Millimeters (mm)", val: `${fmt(conv.mmOut, 3)} mm` },
                        { label: "Centimeters (cm)", val: `${fmt(conv.mmOut / 10, 3)} cm` },
                        { label: "Meters (m)", val: `${fmt(conv.mmOut / 1000, 4)} m` },
                        { label: "Inches (in)", val: `${fmt(conv.mmOut / 25.4, 4)} in` },
                        { label: "Decimal Feet (ft)", val: `${fmt(conv.mmOut / 304.8, 4)} ft` },
                        { label: "Kilometers (km)", val: `${fmt(conv.mmOut / 1_000_000, 6)} km` },
                      ].map((item) => (
                        <div key={item.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
                          <div className="text-[11px] text-gray-400">{item.label}</div>
                          <div className="text-base font-bold text-white mt-0.5">{item.val}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="bg-[#6C3AFF]/15 border border-[#6C3AFF]/40 rounded-2xl p-6">
                      <div className="text-xs uppercase tracking-wider text-[#C4B5FD] font-bold mb-1">
                        Scaled {dimMode === "area" ? "Area (× k²)" : "Volume (× k³)"}
                      </div>
                      <div className="text-3xl font-black text-white">
                        {fmt(conv.outPrimary, 4)} {inputUnit}{dimMode === "area" ? "²" : "³"}
                      </div>
                      <p className="text-xs text-gray-300 mt-2">
                        Scale factor k = {fmt(conv.k, 4)} → {dimMode} factor = {fmt(Math.pow(conv.k, dimMode === "area" ? 2 : 3), 2)}.
                      </p>
                    </div>
                  )}
                </div>

                {/* 1:48 vs 1:50 Pitfall Alert */}
                {(Math.abs(conv.k - 48) < 0.01 || Math.abs(conv.k - 50) < 0.01) && (
                  <div className="bg-amber-500/10 border border-amber-500/35 rounded-xl p-3 text-xs text-amber-200">
                    <strong>Scale Precision Warning:</strong> US <code className="text-white">1/4&quot;=1&apos; (1:48)</code> and Metric <code className="text-white">1:50</code> differ by <strong>4.17%</strong> (a 10 m wall shifts by ~417 mm if swapped). Always lock your PDF plotter to <strong>100% Actual Size</strong>.
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: SCALE-TO-SCALE & PRINT % */}
        {tab === "print-pct" && (
          <section className="bg-[#0F1020] border border-white/10 rounded-2xl p-6 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">Scale-to-Scale Copier &amp; Plotter Print Percentage</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end mb-6">
              <label className="block">
                <span className="text-xs text-gray-400 block mb-1">Original Drawing Scale (1 : N)</span>
                <input
                  type="number"
                  min={0.001}
                  max={100000000}
                  value={fromScaleB}
                  onChange={(e) => setFromScaleB(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400 block mb-1">Target Output Scale (1 : N)</span>
                <input
                  type="number"
                  min={0.001}
                  max={100000000}
                  value={toScaleB}
                  onChange={(e) => setToScaleB(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2.5 text-sm text-white focus:border-[#6C3AFF] focus:outline-none"
                />
              </label>
              <div className="bg-[#6C3AFF]/20 border border-[#6C3AFF]/50 rounded-xl p-3.5 text-center">
                <div className="text-[11px] font-bold uppercase text-[#C4B5FD]">{printPct.action}</div>
                <div className="text-2xl font-black text-white">{fmt(printPct.pct, 2)}%</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {[
                { label: "1:100 → 1:50 (200%)", a: "100", b: "50" },
                { label: "1:50 → 1:100 (50%)", a: "50", b: "100" },
                { label: "1:100 → 1:75 (133.33%)", a: "100", b: "75" },
                { label: "1/4\"=1' (48) → 1/8\"=1' (96) (50%)", a: "48", b: "96" },
                { label: "1:50 → 1:48 (104.17%)", a: "50", b: "48" },
                { label: "A3 → A4 Half-Size (70.71%)", a: "100", b: "141.421" },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => { setFromScaleB(q.a); setToScaleB(q.b); }}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-200"
                >
                  {q.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-400">
              Formula: <code className="text-[#22D3EE]">Print % = (Original Scale Denominator ÷ Target Scale Denominator) × 100</code>. Remember that ISO A-series sheet scaling (e.g., A1 → A2 or A3 → A4) scales linear dimensions by <strong className="text-white">70.71%</strong> (1/√2) and enlarging A4 → A3 scales by <strong className="text-white">141.42%</strong> (√2).
            </p>
          </section>
        )}

        {/* TAB 3: SCALE FACTOR FINDER */}
        {tab === "finder" && (
          <section className="bg-[#0F1020] border border-white/10 rounded-2xl p-6 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">Scale Factor Finder (Mixed Units → Nearest Standard Scale)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="bg-black/30 border border-white/10 rounded-xl p-4">
                <div className="text-xs font-bold text-[#22D3EE] mb-2">Measured on Drawing / Print</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={finderDrawStr}
                    onChange={(e) => setFinderDrawStr(e.target.value)}
                    className="col-span-2 bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  />
                  <select
                    value={finderDrawUnit}
                    onChange={(e) => setFinderDrawUnit(e.target.value as LengthUnit)}
                    className="bg-black/50 border border-white/15 rounded-xl px-2 py-2 text-sm text-white"
                  >
                    {(["mm", "cm", "m", "in", "ft"] as LengthUnit[]).map((u) => (
                      <option key={u} value={u} className="bg-[#0F1020]">{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-black/30 border border-white/10 rounded-xl p-4">
                <div className="text-xs font-bold text-[#A78BFA] mb-2">Known Real-World Length</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={finderRealStr}
                    onChange={(e) => setFinderRealStr(e.target.value)}
                    className="col-span-2 bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                  />
                  <select
                    value={finderRealUnit}
                    onChange={(e) => setFinderRealUnit(e.target.value as LengthUnit)}
                    className="bg-black/50 border border-white/15 rounded-xl px-2 py-2 text-sm text-white"
                  >
                    {(["mm", "cm", "m", "km", "in", "ft", "yd", "mi"] as LengthUnit[]).map((u) => (
                      <option key={u} value={u} className="bg-[#0F1020]">{u}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {!finder.isValid && (
              <div className="mb-4 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/35 rounded-xl p-3">
                Enter positive measurements for both Drawing and Real-World length to calculate an exact scale ratio.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-[#6C3AFF]/20 border border-[#6C3AFF]/45 rounded-xl p-4">
                <div className="text-[11px] font-bold uppercase text-[#C4B5FD]">Exact Scale Ratio</div>
                <div className="text-2xl font-black text-white mt-1">{finder.isValid ? finder.displayRatio : "—"}</div>
                <div className="text-xs text-gray-300 mt-1">{finder.isReduction ? "Reduction Scale" : "Enlargement Scale"}</div>
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-xl p-4">
                <div className="text-[11px] font-bold uppercase text-emerald-300">Nearest Standard Scale</div>
                <div className="text-xl font-black text-white mt-1">{finder.nearest.label}</div>
                <div className="text-xs text-gray-300 mt-1">{finder.nearest.group}</div>
              </div>
              <div className="bg-white/5 border border-white/15 rounded-xl p-4">
                <div className="text-[11px] font-bold uppercase text-gray-300">Deviation from Standard</div>
                <div className="text-2xl font-black text-white mt-1">{fmt(finder.bestPctDiff, 2)}%</div>
                <div className="text-xs text-gray-300 mt-1">
                  {finder.bestPctDiff < 0.5 ? "Exact standard match" : finder.bestPctDiff < 5 ? "Likely scaled by 'Fit to Page' print driver" : "Custom / non-standard scale"}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: GRAPHIC SCALE BAR SVG */}
        {tab === "scale-bar" && (
          <section className="bg-[#0F1020] border border-white/10 rounded-2xl p-6 mb-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-white">1:1 Vector Graphic Scale Bar Generator (SVG)</h2>
              <button
                type="button"
                disabled={scaleBar.isClamped}
                title={scaleBar.isClamped ? "Adjust Total Real Length so printed bar is 5–1000 mm for exact 1:1 SVG export" : "Download exact 1:1 vector SVG scale bar"}
                onClick={handleDownloadScaleBarSvg}
                className="flex items-center gap-2 bg-[#6C3AFF] hover:bg-[#5B2AEF] disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
              >
                <Download className="w-4 h-4" />
                {scaleBar.isClamped ? "Adjust Length for 1:1 SVG" : "Download 1:1 Vector SVG"}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <label className="block">
                <span className="text-xs text-gray-400 block mb-1">Scale (1 : N)</span>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={barScaleB}
                  onChange={(e) => setBarScaleB(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400 block mb-1">Real-World Unit</span>
                <select
                  value={barUnit}
                  onChange={(e) => setBarUnit(e.target.value as "m" | "ft")}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="m" className="bg-[#0F1020]">Meters (m)</option>
                  <option value="ft" className="bg-[#0F1020]">Feet (ft)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-gray-400 block mb-1">Total Real Length ({barUnit})</span>
                <input
                  type="number"
                  min={0.1}
                  max={100000}
                  value={barMaxReal}
                  onChange={(e) => setBarMaxReal(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block">
                <span className="text-xs text-gray-400 block mb-1">Divisions (2–20)</span>
                <input
                  type="number"
                  min={2}
                  max={20}
                  value={barDivisions}
                  onChange={(e) => setBarDivisions(e.target.value)}
                  className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white"
                />
              </label>
            </div>

            <div className="bg-white rounded-xl p-6 text-gray-900 min-h-[140px] flex flex-col items-center justify-center">
              <div className="text-xs font-bold tracking-wider uppercase mb-2 text-center">
                SCALE 1:{fmt(scaleBar.ratio, 0)} · Printed Bar Length = {fmt(scaleBar.printMmTotal, 2)} mm ({fmt(scaleBar.printMmTotal / 25.4, 3)} in)
              </div>
              {scaleBar.isClamped && (
                <div className="text-[11px] font-semibold text-amber-800 bg-amber-100 border border-amber-300 rounded-lg px-3 py-1 mb-3">
                  True 1:1 length would be {fmt(scaleBar.truePrintMm, 1)} mm (outside 5–1000 mm SVG bounds). Adjust Total Real Length for exact 1:1 SVG printing.
                </div>
              )}
              <div className="w-full max-w-xl flex border border-gray-900 h-5">
                {Array.from({ length: scaleBar.divs }).map((_, i) => (
                  <div
                    key={i}
                    className={`flex-1 ${i % 2 === 0 ? "bg-gray-900" : "bg-white"}`}
                  />
                ))}
              </div>
              <div className="w-full max-w-xl flex justify-between text-[11px] font-bold mt-1.5">
                {Array.from({ length: scaleBar.divs + 1 }).map((_, i) => (
                  <span key={i}>
                    {fmt(i * scaleBar.stepReal, 2)}{i === scaleBar.divs ? ` ${barUnit}` : ""}
                  </span>
                ))}
              </div>
            </div>
          </section>
        )}

        <AdSlot slot="1704266115" variant="display" className="my-10" />

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Choose Your Scale Mode Tab</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Switch between Drawing ↔ Real conversion, Scale-to-Scale Print %, Scale Factor Finder, or 1:1 Graphic Scale Bar SVG.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Select Metric, Architect, or Engineer</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Pick ISO 5455 metric (1:50, 1:100), US Architect (1/4"=1'-0"), US Civil Engineer (1"=20'), or a custom 1:N ratio.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Enter Measured or Target Value</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Type lengths in mm, cm, m, decimal inches, or feet-inches to get instant linear, area (N²), and volume (N³) outputs.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Export 1:1 Vector Graphic Scale Bar</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Download an exact millimeter-true SVG graphic scale bar to drop into CAD, Illustrator, or Revit title blocks.</p>
            </div>
            </div>
          </section>


        {/* 3 Standard Scale Reference Tables */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="bg-[#0F1020] border border-white/10 rounded-2xl p-5 overflow-x-auto">
            <h2 className="text-base font-bold text-white mb-3">ISO 5455 Metric Scales</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-1.5 pr-2">Scale</th>
                  <th className="py-1.5 pr-2">1 cm =</th>
                  <th className="py-1.5">Typical Use</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-gray-200">
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1:10</td><td className="py-1.5 pr-2 tabular-nums">0.10 m</td><td className="py-1.5 tabular-nums">Millwork &amp; details</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1:20</td><td className="py-1.5 pr-2 tabular-nums">0.20 m</td><td className="py-1.5 tabular-nums">Room layouts</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1:50</td><td className="py-1.5 pr-2 tabular-nums">0.50 m</td><td className="py-1.5 tabular-nums">Floor plans</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1:75</td><td className="py-1.5 pr-2 tabular-nums">0.75 m</td><td className="py-1.5 tabular-nums">A3/A2 plans</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1:100</td><td className="py-1.5 pr-2 tabular-nums">1.00 m</td><td className="py-1.5 tabular-nums">Elevations</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1:200</td><td className="py-1.5 pr-2 tabular-nums">2.00 m</td><td className="py-1.5 tabular-nums">Site plans</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1:500</td><td className="py-1.5 pr-2 tabular-nums">5.00 m</td><td className="py-1.5 tabular-nums">Master plans</td></tr>
              </tbody>
            </table>
          </div>

          <div className="bg-[#0F1020] border border-white/10 rounded-2xl p-5 overflow-x-auto">
            <h2 className="text-base font-bold text-white mb-3">US Architectural Imperial</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-1.5 pr-2">Imperial</th>
                  <th className="py-1.5 pr-2">Ratio</th>
                  <th className="py-1.5">Typical Use</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-gray-200">
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1&quot; = 1&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:12</td><td className="py-1.5 tabular-nums">Wall sections</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1/2&quot; = 1&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:24</td><td className="py-1.5 tabular-nums">Interior elevations</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1/4&quot; = 1&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:48</td><td className="py-1.5 tabular-nums">Residential plans</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">3/16&quot; = 1&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:64</td><td className="py-1.5 tabular-nums">Medium commercial</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1/8&quot; = 1&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:96</td><td className="py-1.5 tabular-nums">Commercial plans</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1/16&quot; = 1&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:192</td><td className="py-1.5 tabular-nums">Site layouts</td></tr>
              </tbody>
            </table>
          </div>

          <div className="bg-[#0F1020] border border-white/10 rounded-2xl p-5 overflow-x-auto">
            <h2 className="text-base font-bold text-white mb-3">US Civil Engineering Scales</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-1.5 pr-2">Engineer</th>
                  <th className="py-1.5 pr-2">Ratio</th>
                  <th className="py-1.5">Typical Use</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-gray-200">
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1&quot; = 10&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:120</td><td className="py-1.5 tabular-nums">Utility details</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1&quot; = 20&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:240</td><td className="py-1.5 tabular-nums">Lot surveys</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1&quot; = 30&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:360</td><td className="py-1.5 tabular-nums">Street plans</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1&quot; = 40&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:480</td><td className="py-1.5 tabular-nums">Site grading</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1&quot; = 50&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:600</td><td className="py-1.5 tabular-nums">Road surveys</td></tr>
                <tr><td className="py-1.5 pr-2 font-mono tabular-nums">1&quot; = 100&apos;</td><td className="py-1.5 pr-2 tabular-nums">1:1200</td><td className="py-1.5 tabular-nums">Parcel maps</td></tr>
              </tbody>
            </table>
          </div>
        </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">4 Costly Scale Mistakes to Avoid</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">01</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Printing with "Fit to Page" enabled</strong>
                  Printer drivers shrink sheets by 3%–6% to add hardware margins, silently invalidating every ruler measurement. Always print at 100% Actual Size.
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">02</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Treating 1/4"=1' (1:48) as 1:50</strong>
                  They differ by 4.17% — enough to miscalculate doors, framing clearances, and material takeoffs.
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">03</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Scaling Area linearly instead of by k²</strong>
                  At 1:100, 1 cm² on paper represents 10,000 cm² (1 m²), not 100 cm².
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">04</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Omitting a Graphic Scale Bar</strong>
                  Text labels like "1:50 at A1" become wrong the moment someone prints a half-size A3 check set; a graphic bar scales proportionally with the sheet.
                </div>
              </div>
            </div>
          </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">Frequently Asked Questions</h2>
            <div className="space-y-3">
            <details open className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>How do I convert a 1:100 drawing to 1:50 on a photocopier or plotter?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>Divide the original scale denominator by the target denominator and multiply by 100: (100 ÷ 50) × 100 = 200%. Enlarging a 1:100 plan by 200% produces an exact 1:50 print.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>What is 1/4" = 1'-0" as a metric ratio?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>Because 1 foot equals 12 inches, 1/4 inch represents 12 inches, which is 1 : (12 ÷ 0.25) = 1:48. It is close to 1:50, but 4.17% larger.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>Why should I include a graphic scale bar on printed architectural sheets?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>A graphic scale bar enlarges or shrinks alongside the drawing if a contractor prints a half-size set (e.g., ARCH D to 11×17 or A1 to A3), keeping on-site verification accurate.</p>
              </div>
            </details>
            </div>
          </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-3">PursTech Architectural &amp; Print Scale Calculator vs. Competitors</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-2.5 pr-3 ">Feature</th>
                  <th className="py-2.5 pr-3 text-[#22D3EE]">PursTech Scale Calculator</th>
                  <th className="py-2.5 pr-3 ">ScaleCalculator.org / Omni</th>
                  <th className="py-2.5 pr-3 ">Physical Triangular Ruler</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Metric + US Architect + Engineer</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">All 3 systems + custom 1:N</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Partial / split across pages</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Fixed 6–11 etched scales only</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Scale-to-Scale Print % (A1→A3)</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">Yes + ISO 70.71% / 141.42%</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Separate tool or missing</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Manual calculator needed</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Unknown Scale Recovery (Fit-to-Page)</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">Yes (mixed units → nearest std)</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Basic ratio division</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Cannot measure distorted prints</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">1:1 Vector SVG Graphic Scale Bar</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">1-click physical-mm SVG export</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Not available</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Not applicable</td></tr>
                <tr><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Area (N²) & Volume (N³) Scaling</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">Built-in live readout</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Linear only on most tools</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Manual squaring/cubing</td></tr>
              </tbody>
            </table>
          </section>

        {/* Related Guide & Related Tools */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            href="/blog/architectural-print-scale-conversion-guide"
            className="bg-[#6C3AFF]/15 border border-[#6C3AFF]/40 hover:border-[#6C3AFF] rounded-2xl p-5 transition block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-[#C4B5FD] mb-1">Related Technical Guide</div>
            <div className="text-base font-bold text-white mb-1">Architectural &amp; Print Scale Conversion Guide →</div>
            <p className="text-xs text-gray-300">Complete breakdown of ISO 5455 vs US Architect scales, A-series 70.71% / 141.42% print ratios, and why Fit-to-Page breaks blueprints.</p>
          </Link>

          <div className="bg-[#0F1020] border border-white/10 rounded-2xl p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#22D3EE] mb-2">Related Print &amp; Packaging Tools</div>
            <div className="flex flex-wrap gap-2">
              <Link href="/tools/bleed-calculator" className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Print Bleed Calculator</Link>
              <Link href="/tools/print-sheet-imposition-calculator" className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Sheet Imposition Calculator</Link>
              <Link href="/tools/pdf-prepress-box-inspector" className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">PDF Prepress Box Inspector</Link>
              <Link href="/tools/packaging-dieline-generator" className="text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-3 py-1.5 text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Packaging Dieline Generator</Link>
            </div>
          </div>
        </section>



        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">How do you convert 1:50, 1:100, and 1/4" = 1'-0" architectural scales and print percentages?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Multiply paper length by the scale denominator to get real length (1/4" = 1'-0" is exactly 1:48, which is 4.17% larger than metric 1:50). To re-plot from one scale to another, set copier/plotter scaling to (Original Scale ÷ Target Scale) × 100%—such as 200% to enlarge 1:100 to 1:50, or 50% for an exact A1-to-A3 half-size check set.</p>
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
