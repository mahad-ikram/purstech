"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { PDFDocument } from "pdf-lib";
import AdSlot from "@/components/AdSlot";
import {
  buildDieline,
  exportDxfR12,
  exportCf2,
  DIELINE_STYLES,
  safeHex,
  type BoxStyle,
} from "@/lib/dieline-cad";

type Unit = "mm" | "in";
type ViewMode = "2d" | "3d";

interface SubstratePreset {
  id: string;
  label: string;
  bg: string;
  cut: string;
  crease: string;
  bleed: string;
  safe: string;
  text: string;
}

const SUBSTRATE_PRESETS: SubstratePreset[] = [
  { id: "sbs", label: "White SBS Board", bg: "#FFFFFF", cut: "#E11D48", crease: "#0284C7", bleed: "#7C3AED", safe: "#059669", text: "#1E293B" },
  { id: "kraft", label: "Natural Kraft", bg: "#D6B78D", cut: "#991B1B", crease: "#1D4ED8", bleed: "#5B21B6", safe: "#065F46", text: "#292524" },
  { id: "matte-black", label: "Dyed Black Card", bg: "#18181B", cut: "#FB7185", crease: "#38BDF8", bleed: "#C4B5FD", safe: "#34D399", text: "#E4E4E7" },
  { id: "blueprint", label: "CAD Blueprint", bg: "#0F172A", cut: "#F43F5E", crease: "#22D3EE", bleed: "#A78BFA", safe: "#34D399", text: "#CBD5E1" },
];

const BOARD_STOCKS = [
  { id: "sbs300", label: "300 gsm SBS Folding Carton (0.40 mm)", mm: 0.4 },
  { id: "sbs350", label: "350 gsm SBS / 18 pt Board (0.48 mm)", mm: 0.48 },
  { id: "kraft400", label: "400 gsm Kraft / 24 pt Board (0.58 mm)", mm: 0.58 },
  { id: "eflute", label: "E-Flute Corrugated Mailer (1.50 mm)", mm: 1.5 },
  { id: "bflute", label: "B-Flute Shipping Corrugated (3.00 mm)", mm: 3.0 },
  { id: "cflute", label: "C-Flute Heavy Corrugated (4.00 mm)", mm: 4.0 },
  { id: "pouch", label: "Flexible PET/PE Barrier Film (0.12 mm)", mm: 0.12 },
];

const QUICK_PRESETS: Array<{
  label: string;
  style: BoxStyle;
  l: number;
  w: number;
  h: number;
  cal: number;
  bleed: number;
}> = [
  { label: "Cosmetic Bottle (RTE)", style: "rte", l: 60, w: 45, h: 125, cal: 0.48, bleed: 3 },
  { label: "Supplement Box (STE)", style: "ste", l: 70, w: 70, h: 130, cal: 0.48, bleed: 3 },
  { label: "Heavy Glass Jar (Auto-Lock)", style: "autolock", l: 85, w: 85, h: 115, cal: 0.58, bleed: 3 },
  { label: "E-Commerce Mailer (0427)", style: "mailer", l: 220, w: 160, h: 65, cal: 1.5, bleed: 5 },
  { label: "Tray Belly Band (Sleeve)", style: "sleeve", l: 140, w: 45, h: 90, cal: 0.4, bleed: 3 },
  { label: "Master Shipper (FEFCO 0201)", style: "rsc", l: 300, w: 200, h: 180, cal: 3.0, bleed: 5 },
  { label: "250 g Coffee Pouch", style: "pouch", l: 130, w: 70, h: 200, cal: 0.12, bleed: 3 },
];

const FAQS = [
  {
    q: "Should I measure the inside or outside of my product when entering L × W × H?",
    a: "Always measure the product itself and enter internal dimensions, adding 1–2 mm of breathing room for rigid bottles or blister packs. This studio automatically calculates the outer dimensions (L + 2t, W + 2t, H + 2t) and Bobst creasing channel width from your selected board caliper.",
  },
  {
    q: "What is the difference between SVG, DXF R12, and CF2 exports?",
    a: "Use Vector SVG (1:1 mm) or Print PDF when placing artwork in Adobe Illustrator or CorelDRAW — each layer (CUT, CREASE, BLEED, SAFE_ZONE) is grouped cleanly. Use DXF R12 when sending structural CAD lines to Esko ArtiosCAD, AutoCAD, or Rhino (ACI 1 = Cut, ACI 2 = Crease). Use CFF2 (.cf2) when your die-maker asks for a laser-die or Kongsberg/Zünd flatbed cutting table file.",
  },
  {
    q: "Why does the Bobst creasing channel formula matter before ordering dies?",
    a: "On a flatbed die-cutter, the board is pressed into a steel creasing matrix channel. If the channel is too narrow for thick 400 gsm or E-flute board, the printed ink cracks right along the fold. The industry rule — Channel Width = (1.5 × Caliper) + 0.71 mm — keeps creases crisp without splitting coated varnish.",
  },
  {
    q: "Which direction should paperboard grain (MD) run on a folding carton?",
    a: "On vertical retail cartons (RTE, STE, Auto-Lock), Machine Direction (MD) should run vertically parallel to the height H so the box resists top-to-bottom pallet stacking crush and doesn't bulge on retail shelves. Keep the MD arrow visible on your proof sheet when signing off with your converter.",
  },
  {
    q: "Why do I see a flap collision or flute cracking preflight warning?",
    a: "Our structural preflight checks catch two real press-floor failures before you pay for a steel cutting die: shallow boxes whose top and bottom dust flaps overlap inside the carton, and thick corrugated E/B-flute board used on narrow folding panels under 80 mm where tight 180° tuck folds crack the outer liner.",
  },
  {
    q: "Are my custom box dimensions or CAD files uploaded to any server?",
    a: "No. Every geometry calculation, 3D fold preview, SVG layer build, DXF R12/CF2 export, and 1:1 Print PDF runs locally in your browser RAM. Nothing is sent over the network or stored on any server.",
  },
];

// Pure zero-dependency 3D isometric folding preview (reverse-engineered from pde & pacxio fold-math)
function FoldPreview3D({
  style,
  L,
  W,
  H,
  foldPct,
  yawDeg,
  bgColor,
  cutColor,
  creaseColor,
}: {
  style: BoxStyle;
  L: number;
  W: number;
  H: number;
  foldPct: number;
  yawDeg: number;
  bgColor: string;
  cutColor: string;
  creaseColor: string;
}) {
  const f = Math.max(0, Math.min(1, foldPct / 100));
  const maxDim = Math.max(L, W, H, 1);
  const s = 150 / maxDim;
  const l = L * s;
  const w = W * s;
  const h = H * s;

  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (26 * Math.PI) / 180;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  const proj = (x: number, y: number, z: number): [number, number] => {
    const xr = x * cy - z * sy;
    const zr = x * sy + z * cy;
    const yr = y * cp - zr * sp;
    return [240 + xr, 195 - yr];
  };

  const toPoints = (pts: Array<[number, number, number]>) =>
    pts.map(([x, y, z]) => proj(x, y, z).map((v) => v.toFixed(1)).join(",")).join(" ");

  const safeBg = safeHex(bgColor, "#FFFFFF");
  const safeCut = safeHex(cutColor, "#E11D48");
  const safeCrease = safeHex(creaseColor, "#0284C7");

  // Fold angle theta: 0 -> flat sheet, PI/2 -> 90° vertical walls
  const theta = f * (Math.PI / 2);
  const lidTheta = Math.max(0, (f - 0.35) / 0.65) * (Math.PI / 2);

  // Center the base panel on XZ plane (y = -h/2)
  const hx = l / 2;
  const hz = w / 2;
  const y0 = -h / 2;

  // Base / Back / Front / Left / Right panels hinging smoothly from flat to 3D box
  const basePts: Array<[number, number, number]> = [
    [-hx, y0, -hz],
    [hx, y0, -hz],
    [hx, y0, hz],
    [-hx, y0, hz],
  ];

  // Front wall hinges around z = +hz
  const fy = y0 + h * Math.sin(theta);
  const fz = hz + h * Math.cos(theta);
  const frontPts: Array<[number, number, number]> = [
    [-hx, y0, hz],
    [hx, y0, hz],
    [hx, fy, fz],
    [-hx, fy, fz],
  ];

  // Back wall hinges around z = -hz
  const by = y0 + h * Math.sin(theta);
  const bz = -hz - h * Math.cos(theta);
  const backPts: Array<[number, number, number]> = [
    [-hx, y0, -hz],
    [hx, y0, -hz],
    [hx, by, bz],
    [-hx, by, bz],
  ];

  // Right wall hinges around x = +hx
  const rx = hx + h * Math.cos(theta);
  const ry = y0 + h * Math.sin(theta);
  const rightPts: Array<[number, number, number]> = [
    [hx, y0, -hz],
    [hx, y0, hz],
    [rx, ry, hz],
    [rx, ry, -hz],
  ];

  // Left wall hinges around x = -hx
  const lx = -hx - h * Math.cos(theta);
  const ly = y0 + h * Math.sin(theta);
  const leftPts: Array<[number, number, number]> = [
    [-hx, y0, -hz],
    [-hx, y0, hz],
    [lx, ly, hz],
    [lx, ly, -hz],
  ];

  // Top lid hinges from top edge of Back wall
  const lidDirY = Math.cos(theta + lidTheta);
  const lidDirZ = Math.sin(theta + lidTheta);
  const lidPts: Array<[number, number, number]> = [
    [-hx, by, bz],
    [hx, by, bz],
    [hx, by + w * lidDirY, bz + w * lidDirZ],
    [-hx, by + w * lidDirY, bz + w * lidDirZ],
  ];

  const panels: Array<{ name: string; pts: Array<[number, number, number]>; shade: number }> = [
    { name: "BASE", pts: basePts, shade: 0.78 },
    { name: "BACK", pts: backPts, shade: 0.84 },
    { name: "LEFT", pts: leftPts, shade: 0.88 },
    { name: "RIGHT", pts: rightPts, shade: 0.92 },
    { name: "FRONT", pts: frontPts, shade: 1.0 },
  ];
  if (style !== "sleeve") {
    panels.push({ name: "LID", pts: lidPts, shade: 0.96 });
  }

  // Painter's algorithm depth sort by average rotated Z
  const sorted = panels
    .map((p) => {
      const avgZ =
        p.pts.reduce((acc, [x, , z]) => acc + (x * sy + z * cy), 0) / p.pts.length;
      return { ...p, avgZ };
    })
    .sort((a, b) => a.avgZ - b.avgZ);

  return (
    <svg
      viewBox="0 0 480 340"
      className="w-full h-auto max-h-[420px] select-none"
      role="img"
      aria-label={`3D folding preview of ${style} packaging at ${foldPct}% fold`}
    >
      <defs>
        <radialGradient id="stageGlow" cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="#6C3AFF" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#0A0A14" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="480" height="340" fill="#0B0B16" rx="12" />
      <rect width="480" height="340" fill="url(#stageGlow)" rx="12" />
      {sorted.map((panel) => (
        <g key={panel.name}>
          <polygon
            points={toPoints(panel.pts)}
            fill={safeBg}
            fillOpacity={panel.shade * 0.92}
            stroke={safeCut}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polyline
            points={toPoints([panel.pts[0], panel.pts[1]])}
            fill="none"
            stroke={safeCrease}
            strokeWidth="1.3"
            strokeDasharray="4 3"
          />
        </g>
      ))}
      <text
        x="240"
        y="324"
        textAnchor="middle"
        fontSize="11"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
        fill="#94A3B8"
      >
        3D Fold: {foldPct}% · Yaw: {yawDeg}° · {L}×{W}×{H} mm
      </text>
    </svg>
  );
}

export default function PackagingDielineClient({ children }: { children?: React.ReactNode }) {
  const [style, setStyle] = useState<BoxStyle>("rte");
  const [unit, setUnit] = useState<Unit>("mm");
  const [viewMode, setViewMode] = useState<ViewMode>("2d");
  const [foldPct, setFoldPct] = useState<number>(85);
  const [yawDeg, setYawDeg] = useState<number>(34);

  const [lengthMm, setLengthMm] = useState<number>(60);
  const [widthMm, setWidthMm] = useState<number>(45);
  const [heightMm, setHeightMm] = useState<number>(125);
  const [lenStr, setLenStr] = useState<string>("60");
  const [widStr, setWidStr] = useState<string>("45");
  const [hgtStr, setHgtStr] = useState<string>("125");
  const [caliperMm, setCaliperMm] = useState<number>(0.48);
  const [bleedMm, setBleedMm] = useState<number>(3);

  const [showBleed, setShowBleed] = useState<boolean>(true);
  const [showSafeZone, setShowSafeZone] = useState<boolean>(true);
  const [showDimensions, setShowDimensions] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showGrain, setShowGrain] = useState<boolean>(true);

  const [substrateId, setSubstrateId] = useState<string>("sbs");
  const [bgColor, setBgColor] = useState<string>("#FFFFFF");
  const [cutColor, setCutColor] = useState<string>("#E11D48");
  const [creaseColor, setCreaseColor] = useState<string>("#0284C7");
  const [bleedColor, setBleedColor] = useState<string>("#7C3AED");
  const [safeColor, setSafeColor] = useState<string>("#059669");
  const [textColor, setTextColor] = useState<string>("#1E293B");

  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const formatDim = (mm: number, u: Unit) =>
    u === "mm" ? String(Math.round(mm * 10) / 10) : (mm / 25.4).toFixed(2);

  const switchUnit = (nextUnit: Unit) => {
    setUnit(nextUnit);
    setLenStr(formatDim(lengthMm, nextUnit));
    setWidStr(formatDim(widthMm, nextUnit));
    setHgtStr(formatDim(heightMm, nextUnit));
  };

  const applySubstrate = (preset: SubstratePreset) => {
    setSubstrateId(preset.id);
    setBgColor(preset.bg);
    setCutColor(preset.cut);
    setCreaseColor(preset.crease);
    setBleedColor(preset.bleed);
    setSafeColor(preset.safe);
    setTextColor(preset.text);
  };

  const applyQuickPreset = (p: (typeof QUICK_PRESETS)[number]) => {
    setStyle(p.style);
    setLengthMm(p.l);
    setWidthMm(p.w);
    setHeightMm(p.h);
    setLenStr(formatDim(p.l, unit));
    setWidStr(formatDim(p.w, unit));
    setHgtStr(formatDim(p.h, unit));
    setCaliperMm(p.cal);
    setBleedMm(p.bleed);
  };

  const parseDim = (raw: string, fallback: number, min: number, max: number) => {
    const n = parseFloat(raw);
    if (!Number.isFinite(n) || n <= 0) return fallback;
    const mm = unit === "mm" ? n : n * 25.4;
    return Math.max(min, Math.min(max, Math.round(mm * 10) / 10));
  };

  const built = useMemo(
    () =>
      buildDieline({
        style,
        L: lengthMm,
        W: widthMm,
        H: heightMm,
        caliper: caliperMm,
        bleed: bleedMm,
        showBleed,
        showSafeZone,
        showDimensions,
        showLabels,
        showGrain,
        bgColor,
        cutColor,
        creaseColor,
        bleedColor,
        safeColor,
        textColor,
      }),
    [
      style,
      lengthMm,
      widthMm,
      heightMm,
      caliperMm,
      bleedMm,
      showBleed,
      showSafeZone,
      showDimensions,
      showLabels,
      showGrain,
      bgColor,
      cutColor,
      creaseColor,
      bleedColor,
      safeColor,
      textColor,
    ]
  );

  const activeStyleMeta = DIELINE_STYLES.find((s) => s.id === style) ?? DIELINE_STYLES[0];
  const svgDataUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(built.svg)}`,
    [built.svg]
  );

  const fileSlug = `purstech-dieline-${style}-${Math.round(lengthMm)}x${Math.round(widthMm)}x${Math.round(heightMm)}mm`;

  const triggerDownload = (content: BlobPart, mime: string, filename: string) => {
    setExportErr(null);
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copySvg = async () => {
    try {
      await navigator.clipboard.writeText(built.svg);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setExportErr("Clipboard blocked by browser permissions. Use Vector SVG download instead.");
    }
  };

  const downloadSvg = () =>
    triggerDownload(built.svg, "image/svg+xml;charset=utf-8", `${fileSlug}.svg`);

  const downloadDxf = () =>
    triggerDownload(
      exportDxfR12(built, showBleed, showSafeZone),
      "application/dxf;charset=utf-8",
      `${fileSlug}-artioscad.dxf`
    );

  const downloadCf2 = () =>
    triggerDownload(exportCf2(built), "text/plain;charset=utf-8", `${fileSlug}.cf2`);

  const renderPngBytes = async (): Promise<Uint8Array> => {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not rasterize SVG dieline"));
      img.src = svgDataUrl;
    });
    const maxPx = 3600;
    const rawW = Math.max(1, Math.round((built.canvasWidthMm / 25.4) * 300));
    const rawH = Math.max(1, Math.round((built.canvasHeightMm / 25.4) * 300));
    const maxDim = Math.max(rawW, rawH);
    const scale = maxDim > maxPx ? maxPx / maxDim : maxDim < 1200 ? 1200 / maxDim : 1;
    const cw = Math.max(1, Math.round(rawW * scale));
    const ch = Math.max(1, Math.round(rawH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.fillStyle = safeHex(bgColor, "#FFFFFF");
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    if (!blob) throw new Error("PNG encode failed");
    return new Uint8Array(await blob.arrayBuffer());
  };

  const downloadPng = async () => {
    setExporting("png");
    setExportErr(null);
    try {
      const bytes = await renderPngBytes();
      triggerDownload(bytes.buffer as ArrayBuffer, "image/png", `${fileSlug}-300dpi.png`);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PNG export failed");
    } finally {
      setExporting(null);
    }
  };

  const downloadPdf = async () => {
    setExporting("pdf");
    setExportErr(null);
    try {
      const pngBytes = await renderPngBytes();
      const pdf = await PDFDocument.create();
      const ptW = (built.canvasWidthMm / 25.4) * 72;
      const ptH = (built.canvasHeightMm / 25.4) * 72;
      const page = pdf.addPage([ptW, ptH]);
      const embedded = await pdf.embedPng(pngBytes);
      page.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
      const pdfBytes = await pdf.save();
      triggerDownload(pdfBytes.buffer as ArrayBuffer, "application/pdf", `${fileSlug}-1to1.pdf`);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PDF export failed");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col">
      {/* Navbar */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0">
            Purs<span className="text-[#A78BFA]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6 text-sm">
            <Link href="/tools" className="text-gray-400 hover:text-white transition-colors font-medium py-1.5">All Tools</Link>
            <Link href="/categories/print-packaging" className="hidden sm:inline text-gray-400 hover:text-white transition-colors font-medium py-1.5">Print &amp; Packaging</Link>
            <Link href="/blog" className="text-gray-400 hover:text-white transition-colors font-medium py-1.5">Blog</Link>
            <Link href="/tools" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0">
              80+ Free Tools ⚡
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8 flex-1 w-full min-w-0">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-400 mb-6 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-white transition-colors">Tools</Link>
          <span aria-hidden="true">›</span>
          <Link href="/categories/print-packaging" className="hover:text-white transition-colors">Print &amp; Packaging</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300">Packaging Dieline Generator</span>
        </nav>

        {children}

        {/* Style Selector Bar (7 Industry ECMA / FEFCO Styles) */}
        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4 mb-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-gray-300">
              Structural Style:{" "}
              <span className="text-[#00D4FF] font-mono">{activeStyleMeta.code}</span>{" "}
              <span className="text-gray-400 font-normal">— {activeStyleMeta.summary}</span>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {DIELINE_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                aria-pressed={style === st.id}
                onClick={() => setStyle(st.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  style === st.id
                    ? "bg-[#6C3AFF]/20 border-[#6C3AFF] text-white"
                    : "bg-[#0A0A14] border-white/10 text-gray-400 hover:text-white"
                }`}
              >
                {st.shortLabel}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/5">
            <span className="text-[11px] font-semibold text-gray-400 mr-1">Commercial Presets:</span>
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyQuickPreset(p)}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-gray-200 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT CONTROLS (5 cols) */}
          <div className="lg:col-span-5 space-y-5 min-w-0">
            {/* 1. Internal Dimensions */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">1. Internal Dimensions &amp; Units</h2>
                <div className="inline-flex rounded-lg bg-[#0A0A14] p-0.5 border border-white/10">
                  {(["mm", "in"] as Unit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={unit === u}
                      onClick={() => switchUnit(u)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                        unit === u ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
                      }`}
                    >
                      {u.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="dieline-length" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    {style === "pouch" ? `Width (${unit})` : `Length L (${unit})`}
                  </label>
                  <input
                    id="dieline-length"
                    type="number"
                    inputMode="decimal"
                    min={unit === "mm" ? 20 : 0.8}
                    max={unit === "mm" ? 600 : 23.6}
                    step={unit === "mm" ? "1" : "0.1"}
                    value={lenStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setLenStr(raw);
                      const n = parseFloat(raw);
                      if (Number.isFinite(n) && n > 0) setLengthMm(parseDim(raw, lengthMm, 20, 600));
                    }}
                    onBlur={() => {
                      const clamped = parseDim(lenStr, lengthMm, 20, 600);
                      setLengthMm(clamped);
                      setLenStr(formatDim(clamped, unit));
                    }}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                  />
                </div>
                <div>
                  <label htmlFor="dieline-width" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    {style === "pouch" ? `Gusset (${unit})` : `Width W (${unit})`}
                  </label>
                  <input
                    id="dieline-width"
                    type="number"
                    inputMode="decimal"
                    min={unit === "mm" ? 15 : 0.6}
                    max={unit === "mm" ? 400 : 15.7}
                    step={unit === "mm" ? "1" : "0.1"}
                    value={widStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setWidStr(raw);
                      const n = parseFloat(raw);
                      if (Number.isFinite(n) && n > 0) setWidthMm(parseDim(raw, widthMm, 15, 400));
                    }}
                    onBlur={() => {
                      const clamped = parseDim(widStr, widthMm, 15, 400);
                      setWidthMm(clamped);
                      setWidStr(formatDim(clamped, unit));
                    }}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                  />
                </div>
                <div>
                  <label htmlFor="dieline-height" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    {style === "pouch" ? `Height (${unit})` : `Depth H (${unit})`}
                  </label>
                  <input
                    id="dieline-height"
                    type="number"
                    inputMode="decimal"
                    min={unit === "mm" ? 20 : 0.8}
                    max={unit === "mm" ? 600 : 23.6}
                    step={unit === "mm" ? "1" : "0.1"}
                    value={hgtStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setHgtStr(raw);
                      const n = parseFloat(raw);
                      if (Number.isFinite(n) && n > 0) setHeightMm(parseDim(raw, heightMm, 20, 600));
                    }}
                    onBlur={() => {
                      const clamped = parseDim(hgtStr, heightMm, 20, 600);
                      setHeightMm(clamped);
                      setHgtStr(formatDim(clamped, unit));
                    }}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                  />
                </div>
              </div>
            </div>

            {/* 2. Board Stock, Caliper & CAD Layers */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-white">2. Board Caliper, Bleed &amp; CAD Layers</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dieline-stock" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    Board / Flute Stock
                  </label>
                  <select
                    id="dieline-stock"
                    value={caliperMm}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (Number.isFinite(v)) setCaliperMm(Math.max(0.1, Math.min(6, v)));
                    }}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                  >
                    {BOARD_STOCKS.map((s) => (
                      <option key={s.id} value={s.mm}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dieline-bleed" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    Bleed Margin: <strong className="text-[#00D4FF]">{bleedMm} mm</strong>
                  </label>
                  <input
                    id="dieline-bleed"
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={bleedMm}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) setBleedMm(Math.max(0, Math.min(15, Math.round(v))));
                    }}
                    className="w-full accent-[#6C3AFF] mt-1.5"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3.5 text-xs text-gray-300 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showBleed} onChange={(e) => setShowBleed(e.target.checked)} className="accent-[#6C3AFF]" />
                  Bleed Layer
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showSafeZone} onChange={(e) => setShowSafeZone(e.target.checked)} className="accent-[#6C3AFF]" />
                  Safe Zone (-3 mm)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} className="accent-[#6C3AFF]" />
                  Panel Labels
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showGrain} onChange={(e) => setShowGrain(e.target.checked)} className="accent-[#6C3AFF]" />
                  Grain (MD ↑)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showDimensions} onChange={(e) => setShowDimensions(e.target.checked)} className="accent-[#6C3AFF]" />
                  Spec Footer
                </label>
              </div>
            </div>

            {/* 3. Recolor & Substrate Studio */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-white">3. Substrate &amp; Layer Colors</h2>
                <button
                  type="button"
                  onClick={() => applySubstrate(SUBSTRATE_PRESETS[0])}
                  className="text-[11px] font-semibold text-[#C4B5FD] hover:text-white transition-colors"
                >
                  Reset Colors
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SUBSTRATE_PRESETS.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    aria-pressed={substrateId === sub.id}
                    onClick={() => applySubstrate(sub)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                      substrateId === sub.id
                        ? "bg-[#6C3AFF]/20 border-[#6C3AFF] text-white"
                        : "bg-[#0A0A14] border-white/10 text-gray-300 hover:border-white/25"
                    }`}
                  >
                    <span className="w-4 h-4 rounded-md border border-white/25 flex-shrink-0" style={{ backgroundColor: sub.bg }} />
                    <span className="truncate">{sub.label}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-2.5 py-2 text-[11px] text-gray-300">
                  <span>Cut</span>
                  <input type="color" aria-label="Cut line color" value={cutColor} onChange={(e) => setCutColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                </label>
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-2.5 py-2 text-[11px] text-gray-300">
                  <span>Crease</span>
                  <input type="color" aria-label="Crease line color" value={creaseColor} onChange={(e) => setCreaseColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                </label>
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-2.5 py-2 text-[11px] text-gray-300">
                  <span>Bleed</span>
                  <input type="color" aria-label="Bleed line color" value={bleedColor} onChange={(e) => setBleedColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                </label>
              </div>
            </div>
          </div>

          {/* RIGHT LIVE PREVIEW & CAD EXPORTS (7 cols) */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-[#0A0A14] p-1 border border-white/10">
                  <button
                    type="button"
                    aria-pressed={viewMode === "2d"}
                    onClick={() => setViewMode("2d")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      viewMode === "2d" ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
                    }`}
                  >
                    2D CAD Dieline
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === "3d"}
                    onClick={() => setViewMode("3d")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      viewMode === "3d" ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
                    }`}
                  >
                    3D Fold Preview
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: cutColor }} /> Cut
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 inline-block border-t border-dashed" style={{ borderColor: creaseColor }} /> Crease
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 inline-block border-t border-dotted" style={{ borderColor: safeColor }} /> Safe
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 inline-block border-t border-dotted" style={{ borderColor: bleedColor }} /> Bleed
                  </span>
                </div>
              </div>

              {/* Preview Stage */}
              {viewMode === "2d" ? (
                <div className="rounded-xl border border-white/10 bg-[#0A0A14] p-3 overflow-hidden flex items-center justify-center min-h-[340px]">
                  <img
                    src={svgDataUrl}
                    alt={`${activeStyleMeta.label} (${activeStyleMeta.code}) parametric packaging dieline preview`}
                    className="max-w-full max-h-[430px] h-auto rounded-lg shadow-lg"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-white/10 bg-[#0A0A14] p-2 overflow-hidden">
                    <FoldPreview3D
                      style={style}
                      L={lengthMm}
                      W={widthMm}
                      H={heightMm}
                      foldPct={foldPct}
                      yawDeg={yawDeg}
                      bgColor={bgColor}
                      cutColor={cutColor}
                      creaseColor={creaseColor}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                    <div>
                      <label htmlFor="fold-slider" className="flex justify-between text-[11px] text-gray-300 font-semibold mb-1">
                        <span>Fold Angle (Flat → Assembled)</span>
                        <span className="text-[#00D4FF] font-mono">{foldPct}%</span>
                      </label>
                      <input
                        id="fold-slider"
                        type="range"
                        min={0}
                        max={100}
                        value={foldPct}
                        onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setFoldPct(Math.max(0, Math.min(100, Math.round(v)))); }}
                        className="w-full accent-[#6C3AFF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="yaw-slider" className="flex justify-between text-[11px] text-gray-300 font-semibold mb-1">
                        <span>3D Camera Orbit</span>
                        <span className="text-[#00D4FF] font-mono">{yawDeg}°</span>
                      </label>
                      <input
                        id="yaw-slider"
                        type="range"
                        min={-180}
                        max={180}
                        value={yawDeg}
                        onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setYawDeg(Math.max(-180, Math.min(180, Math.round(v)))); }}
                        className="w-full accent-[#00D4FF]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Structural Preflight Warnings */}
              {built.warnings.length > 0 && (
                <div className="space-y-2">
                  {built.warnings.map((w) => (
                    <div
                      key={w.title}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                        w.level === "warn"
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                          : "bg-cyan-500/10 border-cyan-500/30 text-cyan-200"
                      }`}
                    >
                      <strong className="font-bold">{w.level === "warn" ? "⚠ Preflight:" : "ℹ Spec Note:"} {w.title}</strong>{" "}
                      <span className="text-gray-200">{w.detail}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Bobst Flatbed & Press-Sheet Engineering Telemetry */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Flat Blank Size</div>
                  <div className="text-xs font-mono font-bold text-white mt-0.5">
                    {built.blankWidthMm} × {built.blankHeightMm} mm
                  </div>
                </div>
                <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Outer Box Size</div>
                  <div className="text-xs font-mono font-bold text-[#00D4FF] mt-0.5">
                    {built.outerL} × {built.outerW} × {built.outerH}
                  </div>
                </div>
                <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Bobst Crease Matrix</div>
                  <div className="text-xs font-mono font-bold text-[#A78BFA] mt-0.5">
                    {built.creasingChannelMm} mm × {built.creasingDepthMm} mm
                  </div>
                </div>
                <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-semibold">Est. Sheet Yield</div>
                  <div className="text-xs font-mono font-bold text-emerald-300 mt-0.5">
                    B1: {built.b1Ups}-up · SRA3: {built.sra3Ups}-up
                  </div>
                </div>
              </div>

              {exportErr && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                  {exportErr}
                </p>
              )}

              {/* 6-Format CAD & Prepress Export Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={downloadSvg}
                  className="px-3 py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all"
                >
                  ⬇ Vector SVG (1:1)
                </button>
                <button
                  type="button"
                  onClick={downloadDxf}
                  className="px-3 py-2.5 rounded-xl bg-[#00D4FF]/15 hover:bg-[#00D4FF]/25 border border-[#00D4FF]/35 text-[#00D4FF] text-xs font-bold transition-all"
                >
                  ⬇ CAD DXF R12 (ArtiosCAD)
                </button>
                <button
                  type="button"
                  onClick={downloadCf2}
                  className="px-3 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold transition-all"
                >
                  ⬇ Die-Maker CF2 (.cf2)
                </button>
                <button
                  type="button"
                  onClick={downloadPdf}
                  disabled={exporting !== null}
                  className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {exporting === "pdf" ? "Building..." : "⬇ Print PDF (1:1)"}
                </button>
                <button
                  type="button"
                  onClick={downloadPng}
                  disabled={exporting !== null}
                  className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {exporting === "png" ? "Rendering..." : "⬇ 300 DPI PNG"}
                </button>
                <button
                  type="button"
                  onClick={copySvg}
                  className="px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 text-xs font-bold transition-all"
                >
                  {copied ? "✓ Copied SVG!" : "📋 Copy SVG Code"}
                </button>
              </div>
              <p className="text-[11px] text-gray-400">
                DXF R12 uses Esko ArtiosCAD Metric ACI line colors (1 = Cut, 2 = Crease, 3 = Safe Zone, 6 = Bleed). Always cut and fold a physical white dummy sample before committing to steel-rule tooling.
              </p>
            </div>
          </div>
        </div>

        {/* AdSense Slot */}
        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* Human-Written Prepress Guide & Full Structural Parity */}
        <article className="mt-10 sm:mt-12 space-y-10 w-full">
          {/* Section 1: Practical Shop-Floor Guide */}
          <section className="bg-[#13131F] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              From Browser Dieline to Die-Cut Carton Without Costly Re-Tooling
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Most packaging delays do not happen on the printing press — they happen in prepress when an artwork file arrives on a stretched JPEG template with no board thickness allowance, missing bleed, or cut lines merged onto the CMYK artwork layer. When a steel-rule cutting die costs hundreds of dollars to laser-cut, even a 2 mm miscalculation on a tuck flap or corrugated roll-over wall turns an entire production run into scrap.
            </p>
            <p className="text-sm text-gray-300 leading-relaxed">
              This parametric studio builds every carton directly from physical millimeter geometry so your flat blank, 3D fold preview, and CAD exports all share the exact same coordinates. Whether you are handing a <strong>Vector SVG</strong> to a graphic designer in Adobe Illustrator, importing a <strong>DXF R12</strong> file into Esko ArtiosCAD or Rhino with automatic Cut/Crease ACI line types, or emailing a <strong>CFF2 (.cf2)</strong> file straight to a flatbed die-maker, the line structure arrives ready for production.
            </p>

            {/* 4-Step Workflow */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
              {[
                { step: "Step 1", title: "Measure Internal Fit", desc: "Enter your product's L × W × H in mm or inches, adding 1–2 mm clearance for rigid bottles or inserts." },
                { step: "Step 2", title: "Match Board Caliper", desc: "Pick your actual paperboard or E/B-flute stock so glue flaps, outer sizes, and Bobst creasing channels adjust automatically." },
                { step: "Step 3", title: "Inspect 3D & Preflight", desc: "Toggle 3D Fold Preview to verify panel orientation and clear any shallow-depth or flute-cracking warnings." },
                { step: "Step 4", title: "Export CAD or Artwork", desc: "Download 1:1 SVG/PDF for Illustrator artwork, DXF R12 for ArtiosCAD, or CF2 for your flatbed die-cutter." },
              ].map((item) => (
                <div key={item.step} className="bg-[#0A0A14] border border-white/10 rounded-xl p-4 space-y-1.5">
                  <div className="text-[11px] font-mono font-bold text-[#00D4FF]">{item.step}</div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-gray-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 2: 5 Costly Dieline Mistakes */}
          <section className="bg-[#13131F] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="text-xl font-extrabold text-white">
              4 Dieline Mistakes That Get Rejected at Prepress
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  title: "1. Forgetting Overprint Stroke on the Dieline Layer",
                  body: "In Adobe Illustrator or Esko ArtPro+, place the CUT and CREASE spot lines on a locked non-printing top layer set to Overprint Stroke. If you leave them on the CMYK layer without overprint, the RIP knocks out white hairline gaps underneath your artwork.",
                },
                {
                  title: "2. Ignoring Glue-Flap Varnish Knockouts",
                  body: "Hot-melt and cold PVA carton glues will not bond cleanly to aqueous gloss coating, matte lamination, or heavy ink. Always knock out ink and coating on the beveled glue tab (leaving bare board with a 2 mm safety inset) so boxes don't pop open in transit.",
                },
                {
                  title: "3. Cutting Bleed Short on Bobst Flatbed Presses",
                  body: "Even a well-calibrated Bobst Novacut flatbed die-cutter has ±0.15 mm to ±0.30 mm mechanical registration drift across a full B1 sheet. Extending background colors 3 mm past folding-carton cuts (and 5 mm on corrugated mailers) eliminates ugly white slivers.",
                },
                {
                  title: "4. Running Paperboard Grain Across the Wrong Axis",
                  body: "Paper fibers bend cleanly parallel to the Machine Direction (MD) and resist crushing along their length. Running grain horizontally on a tall retail box makes the front panel bow outward on store shelves and weakens top-load pallet strength.",
                },
              ].map((m) => (
                <div key={m.title} className="bg-[#0A0A14] border border-white/10 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-sm font-bold text-white">{m.title}</h3>
                  <p className="text-xs text-gray-300 leading-relaxed">{m.body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3: ECMA / FEFCO Spec Table */}
          <section className="bg-[#13131F] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="text-xl font-extrabold text-white">
              Packaging Dieline Prepress Specifications (ECMA, FEFCO &amp; Bobst Tolerances)
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Use this quick reference when pairing carton structures with paperboard caliper, bleed allowances, and Bobst creasing matrix channels:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-gray-300">
                    <th className="py-2.5 pr-4">Packaging Style</th>
                    <th className="py-2.5 pr-4">Industry Code</th>
                    <th className="py-2.5 pr-4">Typical Board</th>
                    <th className="py-2.5 pr-4">Min Bleed</th>
                    <th className="py-2.5">Best Commercial Use</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-gray-300">
                  <tr><td className="py-2.5 pr-4 font-semibold text-white">Reverse Tuck End (RTE)</td><td className="py-2.5 pr-4 font-mono text-[#00D4FF]">ECMA A20.20.03.01</td><td className="py-2.5 pr-4">300–350 gsm SBS</td><td className="py-2.5 pr-4">3 mm</td><td className="py-2.5">Cosmetics, pharma, tight B1 sheet nesting</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold text-white">Straight Tuck End (STE)</td><td className="py-2.5 pr-4 font-mono text-[#00D4FF]">ECMA A20.20.01.01</td><td className="py-2.5 pr-4">350–400 gsm SBS</td><td className="py-2.5 pr-4">3 mm</td><td className="py-2.5">Luxury retail cartons with clean front display</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold text-white">Auto-Lock Crash Bottom</td><td className="py-2.5 pr-4 font-mono text-[#00D4FF]">ECMA A60</td><td className="py-2.5 pr-4">400 gsm / E-Flute</td><td className="py-2.5 pr-4">3–4 mm</td><td className="py-2.5">Heavy glass jars, serums, candles up to 3 kg</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold text-white">Roll-End Mailer Box</td><td className="py-2.5 pr-4 font-mono text-[#00D4FF]">FEFCO 0427</td><td className="py-2.5 pr-4">E-Flute (1.5 mm)</td><td className="py-2.5 pr-4">5 mm</td><td className="py-2.5">DTC e-commerce subscription &amp; mailer boxes</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold text-white">Carton Belly Sleeve</td><td className="py-2.5 pr-4 font-mono text-[#00D4FF]">ECMA A01.55.00.01</td><td className="py-2.5 pr-4">300–350 gsm SBS</td><td className="py-2.5 pr-4">3 mm</td><td className="py-2.5">Food trays, soap wraps, rigid box slipcases</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold text-white">Regular Slotted Carton</td><td className="py-2.5 pr-4 font-mono text-[#00D4FF]">FEFCO 0201</td><td className="py-2.5 pr-4">B/C-Flute (3–4 mm)</td><td className="py-2.5 pr-4">5 mm</td><td className="py-2.5">Master wholesale &amp; Amazon FBA shipping cartons</td></tr>
                  <tr><td className="py-2.5 pr-4 font-semibold text-white">Stand-Up Gusset Pouch</td><td className="py-2.5 pr-4 font-mono text-[#00D4FF]">Doypack Film</td><td className="py-2.5 pr-4">0.12 mm PET/PE</td><td className="py-2.5 pr-4">3 mm</td><td className="py-2.5">Coffee beans, snacks, protein powders</td></tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 4: FAQs */}
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-white">Frequently Asked Questions</h2>
            <div className="space-y-3">
              {FAQS.map((item) => (
                <details key={item.q} className="group bg-[#13131F] border border-white/10 rounded-2xl p-5">
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-sm font-bold text-white">
                    <span>{item.q}</span>
                    <span className="text-[#A78BFA] text-lg transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="text-xs sm:text-sm text-gray-300 leading-relaxed mt-3 pt-3 border-t border-white/5">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </section>

          {/* Section 5: Related Print & Packaging Tools */}
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-white">Complete Print &amp; Packaging Workflow</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { href: "/tools/cmyk-pantone-converter", icon: "🎨", name: "Pantone & CMYK Converter", desc: "Match 5,145 Pantone PMS colors with ΔE2000 & TAC ink limits." },
                { href: "/tools/prepress-qc-inspector", icon: "🖨️", name: "Prepress QC Inspector", desc: "Inspect TAC ink heatmaps, plate registration & dot gain." },
                { href: "/tools/nutrition-label-generator", icon: "🥗", name: "Nutrition Label Studio", desc: "FDA 2020/2026 Nutrition & Supplement Facts vector SVGs." },
                { href: "/tools/amazon-barcode-generator", icon: "🏷️", name: "Amazon FBA Barcode Studio", desc: "FNSKU, UPC-A, EAN-13 & ITF-14 exact-mm print barcodes." },
              ].map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  className="bg-[#13131F] border border-white/10 hover:border-[#6C3AFF]/50 rounded-2xl p-4 transition-all block"
                >
                  <div className="text-2xl mb-2">{t.icon}</div>
                  <div className="text-sm font-bold text-white">{t.name}</div>
                  <p className="text-xs text-gray-400 mt-1">{t.desc}</p>
                </Link>
              ))}
            </div>
          </section>

          {/* Section 6: Related Guides & Tutorials (Structural Parity with Wave 2) */}
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-white">📖 Related Guides &amp; Tutorials</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  href: "/blog/packaging-dieline-design-guide-fefco-bleed-caliper",
                  tag: "Dieline Engineering",
                  title: "Packaging Dieline Design Guide: FEFCO 0427, Bleed & Board Caliper",
                  desc: "Complete press-floor reference for folding carton tolerances, E/B-flute caliper offsets, and Illustrator layer setup.",
                },
                {
                  href: "/blog/pantone-to-cmyk-conversion-delta-e-print-guide",
                  tag: "Color Management",
                  title: "Pantone to CMYK Conversion & Delta E 2000 Print Guide",
                  desc: "Learn ISO 12647 ΔE2000 tolerances, Rich Black CMYK formulas, and Coated vs Uncoated ink shift.",
                },
                {
                  href: "/blog/prepress-tac-ink-limits-guide",
                  tag: "Prepress QC",
                  title: "Prepress TAC Ink Limits Explained (240% Flexo vs 300% Offset)",
                  desc: "Prevent ink set-off, smearing, and drying delays on coated, uncoated, and kraft packaging runs.",
                },
              ].map((g) => (
                <Link
                  key={g.href}
                  href={g.href}
                  className="bg-[#13131F] border border-white/10 hover:border-[#00D4FF]/50 rounded-2xl p-5 transition-all flex flex-col justify-between gap-2"
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#00D4FF]">{g.tag}</span>
                    <h3 className="text-sm font-bold text-white mt-1 leading-snug">{g.title}</h3>
                    <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{g.desc}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#C4B5FD] mt-2">Read guide →</span>
                </Link>
              ))}
            </div>
          </section>
        </article>
      </main>

      <footer className="border-t border-white/5 py-8 mt-14">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
          <span>PursTech — 80+ Free Browser-Based Online Tools · 100% Private, Zero Uploads</span>
          <div className="flex items-center gap-4">
            <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
