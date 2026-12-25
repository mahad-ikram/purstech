"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import AdSlot from "@/components/AdSlot";

type Unit = "mm" | "in";
type CutMode = "individual" | "shared";
type GrainPref = "any" | "long" | "short";

interface SheetSpec {
  id: string;
  label: string;
  wMm: number;
  hMm: number;
  grain: "long" | "short";
  region: string;
}

const PARENT_SHEETS: SheetSpec[] = [
  { id: "sra3", label: "SRA3 (320 × 450 mm)", wMm: 450, hMm: 320, grain: "long", region: "Digital / ISO" },
  { id: "sra4", label: "SRA4 (225 × 320 mm)", wMm: 320, hMm: 225, grain: "long", region: "Digital / ISO" },
  { id: "sra2", label: "SRA2 (450 × 640 mm)", wMm: 640, hMm: 450, grain: "long", region: "Offset / ISO" },
  { id: "b2", label: "B2 (500 × 707 mm)", wMm: 707, hMm: 500, grain: "long", region: "Offset / ISO 216" },
  { id: "b1", label: "B1 (707 × 1000 mm)", wMm: 1000, hMm: 707, grain: "long", region: "Commercial Offset" },
  { id: "us12x18", label: 'US 12 × 18" (304.8 × 457.2 mm)', wMm: 457.2, hMm: 304.8, grain: "long", region: "US Digital" },
  { id: "us13x19", label: 'US 13 × 19" (330.2 × 482.6 mm)', wMm: 482.6, hMm: 330.2, grain: "long", region: "US Super-B" },
  { id: "us25x38", label: 'US 25 × 38" (635 × 965.2 mm)', wMm: 965.2, hMm: 635, grain: "long", region: "US Offset Book" },
];

const ITEM_PRESETS = [
  { label: "US Business Card (88.9 × 50.8 mm)", w: 88.9, h: 50.8 },
  { label: "EU Business Card (85 × 55 mm)", w: 85, h: 55 },
  { label: "A6 Postcard (105 × 148 mm)", w: 105, h: 148 },
  { label: "DL Flyer (99 × 210 mm)", w: 99, h: 210 },
  { label: "A5 Flyer (148 × 210 mm)", w: 148, h: 210 },
  { label: "A4 Brochure (210 × 297 mm)", w: 210, h: 297 },
  { label: "Square Sticker (50 × 50 mm)", w: 50, h: 50 },
];

const MM_PER_IN = 25.4;
const PT_PER_MM = 72 / 25.4;
const MAX_SVG_ITEMS = 500;

function clampNum(v: number, min: number, max: number, fb: number): number {
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb;
}

function escapeXml(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

interface OrientationResult {
  cols: number;
  rows: number;
  count: number;
  cellW: number;
  cellH: number;
  rotated: boolean;
  grainOk: boolean;
}

interface SheetCalcResult {
  sheet: SheetSpec;
  usableW: number;
  usableH: number;
  upright: OrientationResult;
  rotated: OrientationResult;
  best: OrientationResult;
  wastePct: number;
  efficiencyPct: number;
  sheetsNeeded: number;
}

function computeImposition(
  sheet: SheetSpec,
  trimW: number,
  trimH: number,
  bleed: number,
  gutter: number,
  gripper: number,
  tail: number,
  left: number,
  right: number,
  cutMode: CutMode,
  grainPref: GrainPref,
  orderQty: number
): SheetCalcResult {
  const usableW = Math.max(0, sheet.wMm - left - right);
  const usableH = Math.max(0, sheet.hMm - gripper - tail);

  const calcDir = (w: number, h: number, isRot: boolean): OrientationResult => {
    const outerBleed = cutMode === "shared" ? 2 * bleed : 0;
    const stepW = cutMode === "individual" ? w + 2 * bleed + gutter : w + gutter;
    const stepH = cutMode === "individual" ? h + 2 * bleed + gutter : h + gutter;
    const availW = usableW - outerBleed;
    const availH = usableH - outerBleed;
    const cols = availW >= (cutMode === "individual" ? w + 2 * bleed : w) && stepW > 0
      ? Math.floor((availW + gutter) / stepW)
      : 0;
    const rows = availH >= (cutMode === "individual" ? h + 2 * bleed : h) && stepH > 0
      ? Math.floor((availH + gutter) / stepH)
      : 0;
    // Grain check: assuming parent sheet grain runs along sheet.wMm when grain === 'long'
    const itemRunsAlongSheetW = !isRot;
    const grainOk =
      grainPref === "any" ||
      (grainPref === "long" && itemRunsAlongSheetW) ||
      (grainPref === "short" && !itemRunsAlongSheetW);
    return {
      cols: Math.max(0, cols),
      rows: Math.max(0, rows),
      count: Math.max(0, cols) * Math.max(0, rows),
      cellW: cutMode === "individual" ? w + 2 * bleed : w,
      cellH: cutMode === "individual" ? h + 2 * bleed : h,
      rotated: isRot,
      grainOk,
    };
  };

  const upright = calcDir(trimW, trimH, false);
  const rotated = calcDir(trimH, trimW, true);

  let best = upright;
  if (grainPref === "any") {
    best = rotated.count > upright.count ? rotated : upright;
  } else {
    if (upright.grainOk && !rotated.grainOk) best = upright;
    else if (rotated.grainOk && !upright.grainOk) best = rotated;
    else best = rotated.count > upright.count ? rotated : upright;
  }

  const sheetArea = sheet.wMm * sheet.hMm;
  const usedArea = best.count * trimW * trimH;
  const efficiencyPct = sheetArea > 0 ? Math.min(100, (usedArea / sheetArea) * 100) : 0;
  const wastePct = Math.max(0, 100 - efficiencyPct);
  const sheetsNeeded = best.count > 0 ? Math.ceil(orderQty / best.count) : 0;

  return { sheet, usableW, usableH, upright, rotated, best, wastePct, efficiencyPct, sheetsNeeded };
}

export default function PrintSheetImpositionClient({ children }: { children?: React.ReactNode }) {
  const [unit, setUnit] = useState<Unit>("mm");
  const [selectedSheetId, setSelectedSheetId] = useState<string>("sra3");
  const [customSheetW, setCustomSheetW] = useState<number>(450);
  const [customSheetH, setCustomSheetH] = useState<number>(320);

  const [trimW, setTrimW] = useState<number>(85);
  const [trimH, setTrimH] = useState<number>(55);
  const [bleed, setBleed] = useState<number>(3);
  const [gutter, setGutter] = useState<number>(2);
  const [gripper, setGripper] = useState<number>(12);
  const [tail, setTail] = useState<number>(8);
  const [sideMargin, setSideMargin] = useState<number>(8);
  const [cutMode, setCutMode] = useState<CutMode>("individual");
  const [grainPref, setGrainPref] = useState<GrainPref>("any");
  const [orderQty, setOrderQty] = useState<number>(1000);
  const [exportStatus, setExportStatus] = useState<string>("");

  const toDisp = (mm: number): string | number => {
    if (!Number.isFinite(mm)) return "";
    return unit === "mm" ? Number(mm.toFixed(2)) : Number((mm / MM_PER_IN).toFixed(3));
  };
  const fromDisp = (val: number) => (unit === "mm" ? val : val * MM_PER_IN);

  const safeTrimW = clampNum(trimW, 5, 3000, 85);
  const safeTrimH = clampNum(trimH, 5, 3000, 55);
  const safeBleed = clampNum(bleed, 0, 50, 3);
  const safeGutter = clampNum(gutter, 0, 50, 2);
  const safeGripper = clampNum(gripper, 0, 100, 12);
  const safeTail = clampNum(tail, 0, 100, 8);
  const safeSide = clampNum(sideMargin, 0, 100, 8);
  const safeQty = clampNum(Math.round(orderQty), 1, 10_000_000, 1000);

  const allSheets = useMemo<SheetSpec[]>(() => {
    return [
      ...PARENT_SHEETS,
      {
        id: "custom",
        label: `Custom (${clampNum(customSheetW, 10, 3000, 450)} × ${clampNum(customSheetH, 10, 3000, 320)} mm)`,
        wMm: clampNum(customSheetW, 10, 3000, 450),
        hMm: clampNum(customSheetH, 10, 3000, 320),
        grain: "long",
        region: "Custom",
      },
    ];
  }, [customSheetW, customSheetH]);

  const matrix = useMemo(() => {
    return allSheets.map((s) =>
      computeImposition(s, safeTrimW, safeTrimH, safeBleed, safeGutter, safeGripper, safeTail, safeSide, safeSide, cutMode, grainPref, safeQty)
    );
  }, [allSheets, safeTrimW, safeTrimH, safeBleed, safeGutter, safeGripper, safeTail, safeSide, cutMode, grainPref, safeQty]);

  const active = useMemo(
    () => matrix.find((m) => m.sheet.id === selectedSheetId) || matrix[0],
    [matrix, selectedSheetId]
  );

  const buildSvgString = () => {
    const { sheet, best } = active;
    const sw = sheet.wMm;
    const sh = sheet.hMm;
    const itemW = best.rotated ? safeTrimH : safeTrimW;
    const itemH = best.rotated ? safeTrimW : safeTrimH;
    const stepW = cutMode === "individual" ? itemW + 2 * safeBleed + safeGutter : itemW + safeGutter;
    const stepH = cutMode === "individual" ? itemH + 2 * safeBleed + safeGutter : itemH + safeGutter;
    const gridW = best.cols > 0 ? best.cols * stepW - safeGutter + (cutMode === "shared" ? 2 * safeBleed : 0) : 0;
    const gridH = best.rows > 0 ? best.rows * stepH - safeGutter + (cutMode === "shared" ? 2 * safeBleed : 0) : 0;
    const startX = safeSide + (active.usableW - gridW) / 2;
    const startY = safeTail + (active.usableH - gridH) / 2;

    const rects: string[] = [];
    if (best.count <= MAX_SVG_ITEMS) {
      for (let r = 0; r < best.rows; r++) {
        for (let c = 0; c < best.cols; c++) {
          const bx = startX + c * stepW + (cutMode === "shared" ? safeBleed : 0);
          const by = startY + r * stepH + (cutMode === "shared" ? safeBleed : 0);
          const tx = cutMode === "individual" ? bx + safeBleed : bx;
          const ty = cutMode === "individual" ? by + safeBleed : by;
          if (cutMode === "individual" && safeBleed > 0) {
            rects.push(
              `<rect x="${bx.toFixed(2)}" y="${by.toFixed(2)}" width="${(itemW + 2 * safeBleed).toFixed(2)}" height="${(itemH + 2 * safeBleed).toFixed(2)}" fill="rgba(239,68,68,0.12)" stroke="#EF4444" stroke-width="0.35" stroke-dasharray="1.5,1"/>`
            );
          }
          rects.push(
            `<rect x="${tx.toFixed(2)}" y="${ty.toFixed(2)}" width="${itemW.toFixed(2)}" height="${itemH.toFixed(2)}" fill="rgba(34,211,238,0.16)" stroke="#22D3EE" stroke-width="0.45"/>`
          );
        }
      }
    }

    return [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}mm" height="${sh}mm" viewBox="0 0 ${sw} ${sh}">`,
      `<title>${escapeXml(sheet.label)} — ${best.count} up (${safeTrimW}x${safeTrimH}mm)</title>`,
      `<rect x="0" y="0" width="${sw}" height="${sh}" fill="#0F172A" stroke="#94A3B8" stroke-width="0.8"/>`,
      `<rect x="0" y="${(sh - safeGripper).toFixed(2)}" width="${sw}" height="${safeGripper}" fill="rgba(245,158,11,0.22)" stroke="#F59E0B" stroke-width="0.5"/>`,
      `<rect x="${safeSide}" y="${safeTail}" width="${active.usableW.toFixed(2)}" height="${active.usableH.toFixed(2)}" fill="none" stroke="#64748B" stroke-width="0.4" stroke-dasharray="3,2"/>`,
      ...rects,
      `<text x="6" y="${(sh - Math.max(2, safeGripper / 3)).toFixed(2)}" fill="#FCD34D" font-family="sans-serif" font-size="${Math.max(3, Math.min(8, safeGripper * 0.55)).toFixed(1)}">GRIPPER EDGE (${safeGripper} mm) · ${best.count} UP · ${active.efficiencyPct.toFixed(1)}% YIELD</text>`,
      `</svg>`,
    ].join("\n");
  };

  const handleDownloadSvg = () => {
    const svg = buildSvgString();
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purstech-imposition-${active.sheet.id}-${active.best.count}up.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportStatus(
      active.best.count > MAX_SVG_ITEMS
        ? `Downloaded 1:1 SVG sheet outline (grid capped at ${MAX_SVG_ITEMS} items for browser safety).`
        : "Downloaded 1:1 Vector SVG layout."
    );
  };

  const handleDownloadPdf = async () => {
    try {
      const { sheet, best } = active;
      const pdfDoc = await PDFDocument.create();
      const pageW = sheet.wMm * PT_PER_MM;
      const pageH = sheet.hMm * PT_PER_MM;
      const page = pdfDoc.addPage([pageW, pageH]);
      const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      // Sheet border
      page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, borderColor: rgb(0.2, 0.2, 0.2), borderWidth: 1 });
      // Gripper zone (bottom edge in PDF coordinates)
      if (safeGripper > 0) {
        page.drawRectangle({
          x: 0,
          y: 0,
          width: pageW,
          height: safeGripper * PT_PER_MM,
          color: rgb(0.99, 0.94, 0.8),
          borderColor: rgb(0.85, 0.55, 0.05),
          borderWidth: 0.5,
        });
      }

      const itemW = best.rotated ? safeTrimH : safeTrimW;
      const itemH = best.rotated ? safeTrimW : safeTrimH;
      const stepW = cutMode === "individual" ? itemW + 2 * safeBleed + safeGutter : itemW + safeGutter;
      const stepH = cutMode === "individual" ? itemH + 2 * safeBleed + safeGutter : itemH + safeGutter;
      const gridW = best.cols > 0 ? best.cols * stepW - safeGutter + (cutMode === "shared" ? 2 * safeBleed : 0) : 0;
      const gridH = best.rows > 0 ? best.rows * stepH - safeGutter + (cutMode === "shared" ? 2 * safeBleed : 0) : 0;
      const startX = safeSide + (active.usableW - gridW) / 2;
      const startY = safeGripper + (active.usableH - gridH) / 2;

      if (best.count <= MAX_SVG_ITEMS) {
        for (let r = 0; r < best.rows; r++) {
          for (let c = 0; c < best.cols; c++) {
            const bx = startX + c * stepW + (cutMode === "shared" ? safeBleed : 0);
            const by = startY + r * stepH + (cutMode === "shared" ? safeBleed : 0);
            const tx = cutMode === "individual" ? bx + safeBleed : bx;
            const ty = cutMode === "individual" ? by + safeBleed : by;
            if (cutMode === "individual" && safeBleed > 0) {
              page.drawRectangle({
                x: bx * PT_PER_MM,
                y: by * PT_PER_MM,
                width: (itemW + 2 * safeBleed) * PT_PER_MM,
                height: (itemH + 2 * safeBleed) * PT_PER_MM,
                borderColor: rgb(0.86, 0.15, 0.15),
                borderWidth: 0.4,
              });
            }
            page.drawRectangle({
              x: tx * PT_PER_MM,
              y: ty * PT_PER_MM,
              width: itemW * PT_PER_MM,
              height: itemH * PT_PER_MM,
              borderColor: rgb(0.05, 0.45, 0.7),
              borderWidth: 0.6,
            });
          }
        }
      }

      const rawFooter = `PursTech Imposition | ${sheet.label} | ${best.count} UP (${best.cols}x${best.rows}) | Trim ${safeTrimW}x${safeTrimH}mm | Bleed ${safeBleed}mm | Yield ${active.efficiencyPct.toFixed(1)}%`;
      const asciiFooter = rawFooter.replace(/[^\x20-\x7E]/g, "x");
      page.drawText(
        asciiFooter,
        { x: 10, y: Math.max(4, (safeGripper * PT_PER_MM) / 3), size: 8, font, color: rgb(0.15, 0.15, 0.15) }
      );

      const bytes = await pdfDoc.save();
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-imposition-${sheet.id}-${best.count}up.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportStatus(
        best.count > MAX_SVG_ITEMS
          ? `Downloaded 1:1 PDF sheet outline (grid capped at ${MAX_SVG_ITEMS} items for browser safety).`
          : "Downloaded 1:1 Press-Ready PDF layout."
      );
    } catch {
      setExportStatus("Could not generate PDF — check dimensions.");
    }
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full min-w-0">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-400 mb-4 flex items-center gap-2">
          <Link href="/" className="hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Home</Link>
          <span>/</span>
          <Link href="/tools" className="hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Tools</Link>
          <span>/</span>
          <Link href="/categories/print" className="hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Print &amp; Packaging</Link>
          <span>/</span>
          <span className="text-gray-200">Print Sheet Imposition Calculator</span>
        </nav>

        {children}

        {/* Interactive Split-Pane Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
          <form
            className="lg:col-span-5 bg-[#131322] border border-white/10 rounded-2xl p-5 space-y-4"
            onSubmit={(e) => e.preventDefault()}
            data-webmcp-tool="print_sheet_imposition_calculator"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Job &amp; Press Parameters</h2>
              <div className="inline-flex rounded-lg bg-black/40 border border-white/10 p-0.5 text-xs">
                {(["mm", "in"] as Unit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`px-3 py-1 rounded-md font-semibold transition-colors ${unit === u ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"}`}
                  >
                    {u.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-300 font-semibold mb-1.5">Quick Finished Piece Preset</label>
              <select
                className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-3 py-2 text-sm text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
                onChange={(e) => {
                  const p = ITEM_PRESETS[Number(e.target.value)];
                  if (p) { setTrimW(p.w); setTrimH(p.h); }
                }}
                defaultValue=""
              >
                <option value="" disabled>Choose a standard print item…</option>
                {ITEM_PRESETS.map((p, i) => (
                  <option key={p.label} value={i}>{p.label}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-300 mb-1">Trim Width ({unit})</label>
                <input
                  type="number"
                  step="any"
                  min={1}
                  value={toDisp(trimW)}
                  onChange={(e) => setTrimW(fromDisp(parseFloat(e.target.value)))}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">Trim Height ({unit})</label>
                <input
                  type="number"
                  step="any"
                  min={1}
                  value={toDisp(trimH)}
                  onChange={(e) => setTrimH(fromDisp(parseFloat(e.target.value)))}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-300 mb-1">Bleed / Edge ({unit})</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={toDisp(bleed)}
                  onChange={(e) => setBleed(fromDisp(parseFloat(e.target.value)))}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">Gutter ({unit})</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={toDisp(gutter)}
                  onChange={(e) => setGutter(fromDisp(parseFloat(e.target.value)))}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-gray-300 mb-1">Gripper ({unit})</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={toDisp(gripper)}
                  onChange={(e) => setGripper(fromDisp(parseFloat(e.target.value)))}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-2.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">Tail ({unit})</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={toDisp(tail)}
                  onChange={(e) => setTail(fromDisp(parseFloat(e.target.value)))}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-2.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">Left/Right ({unit})</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={toDisp(sideMargin)}
                  onChange={(e) => setSideMargin(fromDisp(parseFloat(e.target.value)))}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-2.5 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-300 mb-1">Cut Mode</label>
                <select
                  value={cutMode}
                  onChange={(e) => setCutMode(e.target.value as CutMode)}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  <option value="individual">Individual Trim / Die-Cut (2× bleed)</option>
                  <option value="shared">Shared Cut Line (Single guillotine)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">Grain Direction Lock</label>
                <select
                  value={grainPref}
                  onChange={(e) => setGrainPref(e.target.value as GrainPref)}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  <option value="any">Max Yield (Auto-rotate)</option>
                  <option value="long">Lock Long Grain (Upright)</option>
                  <option value="short">Lock Short Grain (Rotated)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-300 mb-1">Order Quantity (Pieces)</label>
                <input
                  type="number"
                  min={1}
                  value={orderQty}
                  onChange={(e) => setOrderQty(parseInt(e.target.value, 10) || 1)}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-300 mb-1">Active Preview Sheet</label>
                <select
                  value={selectedSheetId}
                  onChange={(e) => setSelectedSheetId(e.target.value)}
                  className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white"
                >
                  {allSheets.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {selectedSheetId === "custom" && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs text-gray-300 mb-1">Custom Sheet W ({unit})</label>
                  <input
                    type="number"
                    step="any"
                    value={toDisp(customSheetW)}
                    onChange={(e) => setCustomSheetW(fromDisp(parseFloat(e.target.value)))}
                    className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-300 mb-1">Custom Sheet H ({unit})</label>
                  <input
                    type="number"
                    step="any"
                    value={toDisp(customSheetH)}
                    onChange={(e) => setCustomSheetH(fromDisp(parseFloat(e.target.value)))}
                    className="w-full bg-[#0A0A14] border border-white/15 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
            )}
          </form>

          {/* Preview & KPI Panel */}
          <div className="lg:col-span-7 bg-[#131322] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                <div className="text-[11px] text-gray-400">Yield / Sheet</div>
                <div className="text-2xl font-black text-[#22D3EE]">{active.best.count} up</div>
                <div className="text-[11px] text-gray-400">{active.best.cols} × {active.best.rows} ({active.best.rotated ? "Rotated" : "Upright"})</div>
              </div>
              <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                <div className="text-[11px] text-gray-400">Sheet Efficiency</div>
                <div className="text-2xl font-black text-emerald-400">{active.efficiencyPct.toFixed(1)}%</div>
                <div className="text-[11px] text-gray-400">Waste: {active.wastePct.toFixed(1)}%</div>
              </div>
              <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                <div className="text-[11px] text-gray-400">Sheets Needed</div>
                <div className="text-2xl font-black text-white">{active.sheetsNeeded.toLocaleString()}</div>
                <div className="text-[11px] text-gray-400">For {safeQty.toLocaleString()} pcs</div>
              </div>
              <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                <div className="text-[11px] text-gray-400">Grain Status</div>
                <div className={`text-sm font-bold mt-1 ${active.best.grainOk ? "text-emerald-400" : "text-amber-400"}`}>
                  {active.best.grainOk ? "Aligned ✓" : "Grain Conflict ⚠"}
                </div>
                <div className="text-[11px] text-gray-400">Usable: {toDisp(active.usableW)}×{toDisp(active.usableH)} {unit}</div>
              </div>
            </div>

            {/* Live Scaled 2D Press Sheet SVG Preview (Fixed min-height for CLS < 0.02) */}
            <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-4 min-h-[300px] flex flex-col items-center justify-center">
              {active.best.count > MAX_SVG_ITEMS ? (
                <p className="text-xs text-amber-300 text-center">
                  Layout exceeds {MAX_SVG_ITEMS} items ({active.best.count} up). Visual wireframe paused to prevent browser lag — exact tabular counts remain active.
                </p>
              ) : (
                <div className="w-full max-w-[540px]" aria-label="Press sheet imposition layout diagram">
                  <svg
                    viewBox={`0 0 ${active.sheet.wMm} ${active.sheet.hMm}`}
                    className="w-full h-auto max-h-[280px] rounded border border-white/15"
                  >
                    <rect x={0} y={0} width={active.sheet.wMm} height={active.sheet.hMm} fill="#0F172A" />
                    <rect
                      x={0}
                      y={active.sheet.hMm - safeGripper}
                      width={active.sheet.wMm}
                      height={safeGripper}
                      fill="rgba(245,158,11,0.25)"
                      stroke="#F59E0B"
                      strokeWidth={Math.max(0.6, active.sheet.wMm * 0.002)}
                    />
                    <rect
                      x={safeSide}
                      y={safeTail}
                      width={active.usableW}
                      height={active.usableH}
                      fill="none"
                      stroke="#64748B"
                      strokeDasharray="4,3"
                      strokeWidth={Math.max(0.5, active.sheet.wMm * 0.0015)}
                    />
                    {(() => {
                      const itemW = active.best.rotated ? safeTrimH : safeTrimW;
                      const itemH = active.best.rotated ? safeTrimW : safeTrimH;
                      const stepW = cutMode === "individual" ? itemW + 2 * safeBleed + safeGutter : itemW + safeGutter;
                      const stepH = cutMode === "individual" ? itemH + 2 * safeBleed + safeGutter : itemH + safeGutter;
                      const gridW = active.best.cols > 0 ? active.best.cols * stepW - safeGutter + (cutMode === "shared" ? 2 * safeBleed : 0) : 0;
                      const gridH = active.best.rows > 0 ? active.best.rows * stepH - safeGutter + (cutMode === "shared" ? 2 * safeBleed : 0) : 0;
                      const startX = safeSide + (active.usableW - gridW) / 2;
                      const startY = safeTail + (active.usableH - gridH) / 2;
                      const els: React.ReactNode[] = [];
                      for (let r = 0; r < active.best.rows; r++) {
                        for (let c = 0; c < active.best.cols; c++) {
                          const bx = startX + c * stepW + (cutMode === "shared" ? safeBleed : 0);
                          const by = startY + r * stepH + (cutMode === "shared" ? safeBleed : 0);
                          const tx = cutMode === "individual" ? bx + safeBleed : bx;
                          const ty = cutMode === "individual" ? by + safeBleed : by;
                          els.push(
                            <g key={`${r}-${c}`}>
                              {cutMode === "individual" && safeBleed > 0 && (
                                <rect
                                  x={bx}
                                  y={by}
                                  width={itemW + 2 * safeBleed}
                                  height={itemH + 2 * safeBleed}
                                  fill="rgba(239,68,68,0.12)"
                                  stroke="#EF4444"
                                  strokeWidth={Math.max(0.4, active.sheet.wMm * 0.0012)}
                                />
                              )}
                              <rect
                                x={tx}
                                y={ty}
                                width={itemW}
                                height={itemH}
                                fill="rgba(34,211,238,0.18)"
                                stroke="#22D3EE"
                                strokeWidth={Math.max(0.5, active.sheet.wMm * 0.0016)}
                              />
                            </g>
                          );
                        }
                      }
                      return els;
                    })()}
                  </svg>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-4 text-[11px] text-gray-400 mt-3">
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-[#22D3EE]/30 border border-[#22D3EE]" /> Trim Area</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-red-500/20 border border-red-500" /> Bleed Box</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-sm bg-amber-500/30 border border-amber-500" /> Gripper Edge ({safeGripper} mm)</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="px-4 py-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2BE0] text-xs font-bold text-white transition-colors cursor-pointer duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
                >
                  Download 1:1 SVG
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition-colors cursor-pointer duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
                >
                  Download Press PDF
                </button>
              </div>
              {exportStatus && <span className="text-xs text-emerald-400">{exportStatus}</span>}
            </div>
          </div>
        </div>

        {/* Simultaneous Multi-Sheet Comparison Table */}
        <section className="bg-[#131322] border border-white/10 rounded-2xl p-5 mb-8 overflow-x-auto">
          <h2 className="text-lg font-bold text-white mb-3">Simultaneous Parent Sheet Yield Comparison (ISO 216 &amp; US Press Sizes)</h2>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/15 text-gray-400">
                <th className="py-2.5 pr-3">Parent Sheet</th>
                <th className="py-2.5 pr-3">Region / Class</th>
                <th className="py-2.5 pr-3">Upright</th>
                <th className="py-2.5 pr-3">Rotated</th>
                <th className="py-2.5 pr-3">Best Yield</th>
                <th className="py-2.5 pr-3">Waste %</th>
                <th className="py-2.5">Sheets for {safeQty.toLocaleString()}</th>
              </tr>
            </thead>
            <tbody>
              {matrix.map((row) => (
                <tr
                  key={row.sheet.id}
                  onClick={() => setSelectedSheetId(row.sheet.id)}
                  className={`border-b border-white/5 cursor-pointer transition-colors ${row.sheet.id === active.sheet.id ? "bg-[#6C3AFF]/20" : "hover:bg-white/5"}`}
                >
                  <td className="py-2.5 pr-3 font-semibold text-white tabular-nums">{row.sheet.label}</td>
                  <td className="py-2.5 pr-3 text-gray-400 tabular-nums">{row.sheet.region}</td>
                  <td className="py-2.5 pr-3 text-gray-300 tabular-nums">{row.upright.count} up</td>
                  <td className="py-2.5 pr-3 text-gray-300 tabular-nums">{row.rotated.count} up</td>
                  <td className="py-2.5 pr-3 font-bold text-[#22D3EE] tabular-nums">{row.best.count} up</td>
                  <td className="py-2.5 pr-3 text-gray-300 tabular-nums">{row.wastePct.toFixed(1)}%</td>
                  <td className="py-2.5 font-semibold text-emerald-400 tabular-nums">{row.sheetsNeeded.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Enter Finished Trim & Units</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Type your trimmed piece width and height in mm or inches, or load a preset (A4, A5, EU/US Business Card).</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Set Bleed, Gutter & Cut Mode</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Choose Double-Cut (2× bleed) for full-bleed color jobs or Shared Cut Line for white-border sheets.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Configure Gripper & Grain Lock</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Set asymmetric offset gripper vs. tail margins (e.g., 12 mm / 6 mm) and lock paper grain parallel to folds.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Compare & Export 1:1 Layout</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Compare B1, B2, SRA3, SRA2, and US 12×18/13×19 yields side by side, then download 1:1 Vector SVG or Print PDF.</p>
            </div>
            </div>
          </section>


        {/* 6-Section Floor: Workflow, Mistakes, Reference Table, FAQs, Related Guides & Tools */}
        <article className="space-y-10 text-sm text-gray-300">
          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">4 Press-Rejection Mistakes This Prevents</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">01</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Forgetting the gripper bar</strong>
                  Offset presses need 10–15 mm of unprintable lead edge for mechanical sheet grippers.
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">02</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Cross-grain folding</strong>
                  Rotating for 2 extra pieces per sheet can crack coated stock along the spine if fibers run perpendicular to the fold.
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">03</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Double-counting bleed on shared cuts</strong>
                  On 50×50 mm stickers on SRA3, shared cut lines vs. 3 mm individual bleed can swing yield by over 30%.
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0B14]/80 border border-white/10 hover:border-amber-400/35 transition-colors duration-200 p-4 flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-7 h-7 shrink-0 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold tabular-nums">04</span>
                <div className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                  <strong className="text-white block mb-1">Missing color bar clearance</strong>
                  Tail edges often require 8–12 mm for densitometer control strips.
                </div>
              </div>
            </div>
          </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">Frequently Asked Questions</h2>
            <div className="space-y-3">
            <details open className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>When should I use Shared Cut Line vs. Individual Trim?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>Use <strong>Individual Trim</strong> whenever artwork has full-bleed color running to the edge or uses a custom steel-rule die (each item needs 2× bleed + gutter). Use <strong>Shared Cut Line</strong> only for white-margin jobs where one guillotine cut separates adjacent pieces.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>Why does SRA3 (320 × 450 mm) fit 2× A4 with bleed when A3 cannot?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>Standard A3 is exactly 297 × 420 mm—zero room left for 3 mm bleed, crop marks, or digital gripper margins. SRA3 adds 23 mm width and 30 mm height specifically to hold 2-up A4 with full bleed and trim marks.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>Are my dimensions or exported PDF layouts uploaded to a server?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>No. Every calculation, SVG wireframe, and PDF export executes 100% locally in your browser with zero server uploads.</p>
              </div>
            </details>
            </div>
          </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-3">PursTech Sheet Imposition Calculator vs. Competitors</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-2.5 pr-3 ">Feature</th>
                  <th className="py-2.5 pr-3 text-[#22D3EE]">PursTech Imposition</th>
                  <th className="py-2.5 pr-3 ">PressClerk / Free Calculators</th>
                  <th className="py-2.5 pr-3 ">Quite Imposing / PitStop</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Price & Login</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">100% Free, No Login</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Free (upsells shop SaaS)</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">$400–$800+ desktop license</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Asymmetric Gripper vs. Tail</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">Yes (exact leading-edge bite)</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Symmetric outer margin only</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Yes (complex setup)</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Paper Grain Direction Lock</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">Yes (Long/Short grain guard)</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Manual check only</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Yes</td></tr>
                <tr className="border-b border-white/5 hover:bg-white/[0.02] transition-colors"><td className="py-2.5 pr-3 font-medium text-white tabular-nums">Multi-Sheet Yield Matrix</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">7 ISO/US sheets simultaneously</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">1 sheet at a time</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">1 sheet per template</td></tr>
                <tr><td className="py-2.5 pr-3 font-medium text-white tabular-nums">1:1 Vector SVG & Print PDF</td><td className="py-2.5 pr-3 text-emerald-400 font-semibold tabular-nums">1-click browser-local export</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">Diagram preview only</td><td className="py-2.5 pr-3 text-gray-300 tabular-nums">PDF output inside Acrobat</td></tr>
              </tbody>
            </table>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link href="/blog/print-sheet-imposition-yield-guide" className="bg-[#131322] border border-white/10 hover:border-[#22D3EE]/50 rounded-2xl p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#22D3EE]">Related Guide</span>
              <h3 className="text-sm font-bold text-white mt-1">Print Sheet Imposition &amp; Yield Guide: B1, B2, SRA3 &amp; Grain Direction</h3>
              <p className="text-xs text-gray-400 mt-1">Step-by-step offset &amp; digital imposition formulas, gripper rules, and paper-waste reduction tactics.</p>
            </Link>
            <div className="bg-[#131322] border border-white/10 rounded-2xl p-5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#C4B5FD]">Related Print &amp; Prepress Tools</span>
              <div className="flex flex-wrap gap-2 mt-2 text-xs">
                <Link href="/tools/bleed-calculator" className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Print Bleed Calculator</Link>
                <Link href="/tools/pdf-prepress-box-inspector" className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">PDF Prepress Box Inspector</Link>
                <Link href="/tools/scale-calculator" className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Scale Calculator</Link>
                <Link href="/tools/packaging-dieline-generator" className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Packaging Dieline Studio</Link>
              </div>
            </div>
          </section>
        </article>



        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">How do you calculate how many pieces fit on a B1, B2, or SRA3 press sheet?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Subtract non-printable press margins first (usable width = sheet width − left − right; usable height = sheet height − gripper − tail), then divide each axis by trim plus bleed step and gutter. Always compare 0° straight vs. 90° rotated yields while locking paper grain parallel to the primary fold on stocks above 130 gsm.</p>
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
