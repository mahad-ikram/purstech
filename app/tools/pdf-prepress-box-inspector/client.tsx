"use client";

import React, { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { PDFDocument, PDFName } from "pdf-lib";
import AdSlot from "@/components/AdSlot";

type BoxUnit = "mm" | "in" | "pt";

interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
  explicit: boolean;
}

interface PageAudit {
  pageNumber: number;
  rotation: number;
  mediaBox: RectBox;
  cropBox: RectBox;
  trimBox: RectBox;
  bleedBox: RectBox;
  artBox: RectBox;
  bleedDeltasMm: { left: number; right: number; top: number; bottom: number };
  issues: { level: "pass" | "warn" | "fail"; message: string }[];
}

const PT_TO_MM = 25.4 / 72;
const PT_TO_IN = 1 / 72;
const MAX_FILE_BYTES = 100 * 1024 * 1024; // 100 MB hard cap
const MAX_PAGES_AUDIT = 500;

function fmtUnit(pt: number, u: BoxUnit): string {
  if (u === "pt") return `${pt.toFixed(2)} pt`;
  if (u === "in") return `${(pt * PT_TO_IN).toFixed(3)} in`;
  return `${(pt * PT_TO_MM).toFixed(2)} mm`;
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  try {
    const hash = await crypto.subtle.digest("SHA-256", buffer);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return "unavailable";
  }
}

export default function PdfPrepressBoxClient({ children }: { children?: React.ReactNode }) {
  const [unit, setUnit] = useState<BoxUnit>("mm");
  const [targetBleedMm, setTargetBleedMm] = useState<number>(3);
  const [fileName, setFileName] = useState<string>("");
  const [fileSizeKb, setFileSizeKb] = useState<number>(0);
  const [sha256, setSha256] = useState<string>("");
  const [pages, setPages] = useState<PageAudit[]>([]);
  const [activePageIdx, setActivePageIdx] = useState<number>(0);
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [truncatedNote, setTruncatedNote] = useState<string>("");
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Optional URL query preset (?bleed=3)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const b = parseFloat(sp.get("bleed") || "");
    if (Number.isFinite(b) && b >= 0 && b <= 50) setTargetBleedMm(b);
  }, []);

  const inspectBuffer = useCallback(async (buf: ArrayBuffer, name: string, minBleedMm: number) => {
    setLoading(true);
    setError("");
    setTruncatedNote("");
    try {
      if (buf.byteLength === 0) {
        setError("Selected file is empty (0 bytes). Please choose a valid PDF.");
        setLoading(false);
        return;
      }
      if (buf.byteLength > MAX_FILE_BYTES) {
        setError("File exceeds 100 MB browser safety limit. Please test a smaller PDF.");
        setLoading(false);
        return;
      }
      // Verify %PDF- header within first 1024 bytes (ISO 32000-1) before allocating parser memory
      const headBytes = new Uint8Array(buf.slice(0, Math.min(1024, buf.byteLength)));
      const headStr = Array.from(headBytes, (b) => String.fromCharCode(b)).join("");
      if (!headStr.includes("%PDF-")) {
        setError("Invalid file signature: missing %PDF- header. Please select a genuine PDF document.");
        setLoading(false);
        return;
      }
      const [pdfDoc, hash] = await Promise.all([
        PDFDocument.load(buf, { ignoreEncryption: false }),
        sha256Hex(buf),
      ]);
      const total = pdfDoc.getPageCount();
      if (total === 0) {
        setError("This PDF contains 0 pages.");
        setLoading(false);
        return;
      }
      const limit = Math.min(total, MAX_PAGES_AUDIT);
      if (total > MAX_PAGES_AUDIT) {
        setTruncatedNote(`Audited first ${MAX_PAGES_AUDIT} of ${total} pages to protect browser memory.`);
      }

      const audited: PageAudit[] = [];
      for (let i = 0; i < limit; i++) {
        const pg = pdfDoc.getPage(i);
        const node = pg.node;
        const hasKey = (k: string) => Boolean(node.get(PDFName.of(k)));

        const mb = pg.getMediaBox();
        const cb = pg.getCropBox();
        const tb = pg.getTrimBox();
        const bb = pg.getBleedBox();
        const ab = pg.getArtBox();

        const mediaBox: RectBox = { ...mb, explicit: hasKey("MediaBox") };
        const cropBox: RectBox = { ...cb, explicit: hasKey("CropBox") };
        const trimBox: RectBox = { ...tb, explicit: hasKey("TrimBox") };
        const bleedBox: RectBox = { ...bb, explicit: hasKey("BleedBox") };
        const artBox: RectBox = { ...ab, explicit: hasKey("ArtBox") };

        // Effective bleed delta from TrimBox outward to BleedBox (or MediaBox if BleedBox inherited)
        const refOuter = bleedBox.explicit ? bleedBox : mediaBox;
        const leftMm = (trimBox.x - refOuter.x) * PT_TO_MM;
        const bottomMm = (trimBox.y - refOuter.y) * PT_TO_MM;
        const rightMm = (refOuter.x + refOuter.width - (trimBox.x + trimBox.width)) * PT_TO_MM;
        const topMm = (refOuter.y + refOuter.height - (trimBox.y + trimBox.height)) * PT_TO_MM;

        const issues: PageAudit["issues"] = [];
        if (!trimBox.explicit) {
          issues.push({ level: "fail", message: "Missing explicit /TrimBox (silently falls back to CropBox/MediaBox)." });
        }
        if (!bleedBox.explicit) {
          issues.push({ level: "warn", message: "Missing explicit /BleedBox (falls back to CropBox/MediaBox)." });
        }
        if (trimBox.explicit && artBox.explicit) {
          issues.push({ level: "warn", message: "Both /TrimBox and /ArtBox are defined (ISO 15930 PDF/X forbids defining both)." });
        }
        if (
          bleedBox.x < mediaBox.x - 0.1 ||
          bleedBox.y < mediaBox.y - 0.1 ||
          bleedBox.x + bleedBox.width > mediaBox.x + mediaBox.width + 0.1 ||
          bleedBox.y + bleedBox.height > mediaBox.y + mediaBox.height + 0.1
        ) {
          issues.push({ level: "fail", message: "/BleedBox extends outside /MediaBox (will be clipped by RIP)." });
        }
        if (
          trimBox.x < bleedBox.x - 0.1 ||
          trimBox.y < bleedBox.y - 0.1 ||
          trimBox.x + trimBox.width > bleedBox.x + bleedBox.width + 0.1 ||
          trimBox.y + trimBox.height > bleedBox.y + bleedBox.height + 0.1
        ) {
          issues.push({ level: "fail", message: "/TrimBox extends outside /BleedBox (violates ISO 15930 box nesting)." });
        }
        const minEdge = Math.min(leftMm, rightMm, topMm, bottomMm);
        if (minEdge < minBleedMm - 0.05) {
          issues.push({
            level: "fail",
            message: `Bleed delta (${minEdge.toFixed(2)} mm) is below target ${minBleedMm} mm on at least one edge.`,
          });
        }
        if (Math.abs(mediaBox.x) > 0.1 || Math.abs(mediaBox.y) > 0.1) {
          issues.push({ level: "warn", message: `Non-zero /MediaBox origin (${mediaBox.x.toFixed(1)}, ${mediaBox.y.toFixed(1)} pt).` });
        }
        if (issues.length === 0) {
          issues.push({ level: "pass", message: `All 5 PDF page boxes satisfy ISO 15930 nesting with ≥ ${minBleedMm} mm bleed.` });
        }

        audited.push({
          pageNumber: i + 1,
          rotation: pg.getRotation().angle,
          mediaBox,
          cropBox,
          trimBox,
          bleedBox,
          artBox,
          bleedDeltasMm: { left: leftMm, right: rightMm, top: topMm, bottom: bottomMm },
          issues,
        });
      }

      setFileName(name);
      setFileSizeKb(Math.max(1, Math.round(buf.byteLength / 1024)));
      setSha256(hash);
      setPages(audited);
      setActivePageIdx(0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/encrypt/i.test(msg)) {
        setError("This PDF is encrypted/password-protected. Unlock it locally before inspecting boxes.");
      } else {
        setError("Could not parse PDF structure. Ensure the file is a valid, uncorrupted PDF.");
      }
      setPages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLoadSample = async () => {
    const doc = await PDFDocument.create();
    // Page 1: Valid A5 with 3mm bleed & explicit TrimBox/BleedBox
    const mm = 72 / 25.4;
    const p1 = doc.addPage([164 * mm, 226 * mm]);
    p1.setMediaBox(0, 0, 164 * mm, 226 * mm);
    p1.setBleedBox(5 * mm, 5 * mm, 154 * mm, 216 * mm);
    p1.setTrimBox(8 * mm, 8 * mm, 148 * mm, 210 * mm);
    // Page 2: Deliberate missing TrimBox & BleedBox (prepress trap)
    doc.addPage([148 * mm, 210 * mm]);
    const bytes = await doc.save();
    await inspectBuffer(bytes.buffer as ArrayBuffer, "sample-a5-prepress-audit.pdf", targetBleedMm);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const buf = await file.arrayBuffer();
    await inspectBuffer(buf, file.name, targetBleedMm);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    await inspectBuffer(buf, file.name, targetBleedMm);
  };

  // Re-evaluate bleed-threshold pass/fail dynamically when user switches targetBleedMm
  const evaluatedPages = pages.map((p) => {
    const baseIssues = p.issues.filter(
      (i) => !i.message.startsWith("Bleed delta (") && !i.message.startsWith("All 5 PDF page boxes satisfy")
    );
    const minEdge = Math.min(p.bleedDeltasMm.left, p.bleedDeltasMm.right, p.bleedDeltasMm.top, p.bleedDeltasMm.bottom);
    const issues = [...baseIssues];
    if (minEdge < targetBleedMm - 0.05) {
      issues.push({
        level: "fail",
        message: `Bleed delta (${minEdge.toFixed(2)} mm) is below target ${targetBleedMm} mm on at least one edge.`,
      });
    }
    if (issues.length === 0) {
      issues.push({
        level: "pass",
        message: `All 5 PDF page boxes satisfy ISO 15930 nesting with ≥ ${targetBleedMm} mm bleed.`,
      });
    }
    return { ...p, issues };
  });

  const csvSafe = (val: unknown): string => {
    const str = String(val ?? "");
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return /[",\n\r]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized;
  };

  const exportCsv = () => {
    if (!evaluatedPages.length) return;
    const header = "Page,Rotation,MediaBox_mm,TrimBox_mm,TrimExplicit,BleedBox_mm,BleedExplicit,BleedL_mm,BleedR_mm,BleedT_mm,BleedB_mm,Status";
    const rows = evaluatedPages.map((p) => {
      const status = p.issues.some((i) => i.level === "fail") ? "FAIL" : p.issues.some((i) => i.level === "warn") ? "WARN" : "PASS";
      return [
        p.pageNumber,
        p.rotation,
        `${(p.mediaBox.width * PT_TO_MM).toFixed(2)}x${(p.mediaBox.height * PT_TO_MM).toFixed(2)}`,
        `${(p.trimBox.width * PT_TO_MM).toFixed(2)}x${(p.trimBox.height * PT_TO_MM).toFixed(2)}`,
        p.trimBox.explicit ? "EXPLICIT" : "INHERITED",
        `${(p.bleedBox.width * PT_TO_MM).toFixed(2)}x${(p.bleedBox.height * PT_TO_MM).toFixed(2)}`,
        p.bleedBox.explicit ? "EXPLICIT" : "INHERITED",
        p.bleedDeltasMm.left.toFixed(2),
        p.bleedDeltasMm.right.toFixed(2),
        p.bleedDeltasMm.top.toFixed(2),
        p.bleedDeltasMm.bottom.toFixed(2),
        status,
      ].map(csvSafe).join(",");
    });
    const safeStem = (fileName || "report").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purstech-pdf-boxes-${safeStem}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const activePage = evaluatedPages[activePageIdx];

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
          <span className="text-gray-200">PDF Prepress Box Inspector</span>
        </nav>

        {children}

        {/* Dropzone & Controls */}
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`bg-[#131322] border rounded-2xl p-5 mb-6 transition-colors ${isDragging ? "border-[#6C3AFF] bg-[#6C3AFF]/10" : "border-white/10"}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="cursor-pointer px-4 py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2BE0] text-xs font-bold text-white transition-colors">
                Select Local PDF (≤ 100 MB)
                <input type="file" accept="application/pdf,.pdf" onChange={handleFileChange} className="hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]" />
              </label>
              <button
                type="button"
                onClick={handleLoadSample}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors cursor-pointer duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
              >
                Load 2-Page Sample PDF
              </button>
              {pages.length > 0 && (
                <button
                  type="button"
                  onClick={exportCsv}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition-colors cursor-pointer duration-200 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]"
                >
                  Export CSV Report
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-gray-300">
                Target Bleed (mm):
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={50}
                  value={targetBleedMm}
                  onChange={(e) => setTargetBleedMm(Math.max(0, Math.min(50, parseFloat(e.target.value) || 0)))}
                  className="w-16 bg-[#0A0A14] border border-white/15 rounded-lg px-2 py-1 text-white"
                />
              </label>
              <div className="inline-flex rounded-lg bg-black/40 border border-white/10 p-0.5">
                {(["mm", "in", "pt"] as BoxUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`px-2.5 py-1 rounded-md font-semibold ${unit === u ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"}`}
                  >
                    {u.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {loading && <p className="text-xs text-[#22D3EE]">Parsing PDF dictionary boxes locally…</p>}
          {error && <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl p-3">{error}</p>}
          {truncatedNote && <p className="text-xs text-amber-300 mb-2">{truncatedNote}</p>}

          {activePage ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-4">
              {/* Nested 2D Box Wireframe */}
              <div className="lg:col-span-5 bg-[#0A0A14] border border-white/10 rounded-xl p-4 flex flex-col items-center justify-between min-h-[320px]">
                <div className="w-full flex items-center justify-between text-xs mb-2">
                  <span className="font-bold text-white truncate">{fileName} ({fileSizeKb} KB)</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous PDF page"
                      disabled={activePageIdx === 0}
                      onClick={() => setActivePageIdx((p) => Math.max(0, p - 1))}
                      className="px-2 py-1 rounded bg-white/10 disabled:opacity-40"
                    >
                      ←
                    </button>
                    <span className="text-gray-300">Page {activePage.pageNumber}/{evaluatedPages.length}</span>
                    <button
                      type="button"
                      aria-label="Next PDF page"
                      disabled={activePageIdx >= evaluatedPages.length - 1}
                      onClick={() => setActivePageIdx((p) => Math.min(evaluatedPages.length - 1, p + 1))}
                      className="px-2 py-1 rounded bg-white/10 disabled:opacity-40"
                    >
                      →
                    </button>
                  </div>
                </div>

                {(() => {
                  const mb = activePage.mediaBox;
                  const safeMbW = Math.max(1, Math.abs(mb.width));
                  const safeMbH = Math.max(1, Math.abs(mb.height));
                  const pad = Math.max(safeMbW, safeMbH) * 0.04;
                  const toSvgY = (box: RectBox) => mb.y + mb.height - (box.y + box.height);
                  return (
                    <svg
                      viewBox={`${mb.x - pad} ${-pad} ${mb.width + 2 * pad} ${mb.height + 2 * pad}`}
                      className="w-full max-h-[250px]"
                      aria-label="Nested PDF page boxes wireframe"
                    >
                      <rect x={mb.x} y={0} width={mb.width} height={mb.height} fill="#1E293B" stroke="#94A3B8" strokeWidth={pad * 0.14} />
                      <rect x={activePage.bleedBox.x} y={toSvgY(activePage.bleedBox)} width={activePage.bleedBox.width} height={activePage.bleedBox.height} fill="rgba(239,68,68,0.12)" stroke="#EF4444" strokeWidth={pad * 0.14} strokeDasharray={`${pad * 0.4},${pad * 0.25}`} />
                      <rect x={activePage.trimBox.x} y={toSvgY(activePage.trimBox)} width={activePage.trimBox.width} height={activePage.trimBox.height} fill="rgba(34,211,238,0.14)" stroke="#22D3EE" strokeWidth={pad * 0.16} />
                      {activePage.artBox.explicit && (
                        <rect x={activePage.artBox.x} y={toSvgY(activePage.artBox)} width={activePage.artBox.width} height={activePage.artBox.height} fill="none" stroke="#A78BFA" strokeWidth={pad * 0.12} strokeDasharray={`${pad * 0.2},${pad * 0.2}`} />
                      )}
                    </svg>
                  );
                })()}

                <div className="w-full text-[11px] text-gray-400 flex flex-wrap justify-between gap-2 mt-2">
                  <span>Rotate: {activePage.rotation}°{activePage.rotation !== 0 ? " (raw PDF user-space axes)" : ""}</span>
                  <span className="truncate max-w-[240px]" title={sha256}>SHA-256: {sha256.slice(0, 16)}…</span>
                </div>
              </div>

              {/* 5-Box Coordinate Matrix + ISO 15930 Audit */}
              <div className="lg:col-span-7 space-y-4">
                <div className="space-y-2">
                  {activePage.issues.map((iss, idx) => (
                    <div
                      key={idx}
                      className={`text-xs rounded-xl px-3.5 py-2.5 border ${
                        iss.level === "pass"
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                          : iss.level === "warn"
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                          : "bg-red-500/10 border-red-500/30 text-red-300"
                      }`}
                    >
                      <strong className="uppercase mr-1.5">[{iss.level}]</strong>
                      {iss.message}
                    </div>
                  ))}
                </div>

                <div className="overflow-x-auto bg-[#0A0A14] border border-white/10 rounded-xl p-3">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/15 text-gray-400">
                        <th className="py-2 pr-3">PDF Box</th>
                        <th className="py-2 pr-3">Source</th>
                        <th className="py-2 pr-3">Width × Height</th>
                        <th className="py-2">Origin (llx, lly)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { label: "/MediaBox", box: activePage.mediaBox, color: "text-gray-200" },
                        { label: "/CropBox", box: activePage.cropBox, color: "text-sky-300" },
                        { label: "/BleedBox", box: activePage.bleedBox, color: "text-red-300" },
                        { label: "/TrimBox", box: activePage.trimBox, color: "text-[#22D3EE]" },
                        { label: "/ArtBox", box: activePage.artBox, color: "text-violet-300" },
                      ].map((row) => (
                        <tr key={row.label} className="border-b border-white/5">
                          <td className={`py-2 pr-3 font-mono tabular-nums font-bold ${row.color}`}>{row.label}</td>
                          <td className="py-2 pr-3 tabular-nums">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${row.box.explicit ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-gray-400"}`}>
                              {row.box.explicit ? "EXPLICIT" : "INHERITED"}
                            </span>
                          </td>
                          <td className="py-2 pr-3 font-semibold text-white tabular-nums">
                            {fmtUnit(row.box.width, unit)} × {fmtUnit(row.box.height, unit)}
                          </td>
                          <td className="py-2 text-gray-400 font-mono tabular-nums">
                            ({fmtUnit(row.box.x, unit)}, {fmtUnit(row.box.y, unit)})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  {(["top", "right", "bottom", "left"] as const).map((edge) => {
                    const val = activePage.bleedDeltasMm[edge];
                    const ok = val >= targetBleedMm - 0.05;
                    return (
                      <div key={edge} className="bg-[#0A0A14] border border-white/10 rounded-xl p-2.5">
                        <div className="text-[10px] uppercase text-gray-400">{edge} Bleed</div>
                        <div className={`text-sm font-bold ${ok ? "text-emerald-400" : "text-red-400"}`}>
                          {val.toFixed(2)} mm
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="min-h-[220px] rounded-xl border border-dashed border-white/15 bg-[#0A0A14]/60 flex flex-col items-center justify-center text-center p-6">
              <p className="text-sm font-semibold text-white mb-1">Drop or select any PDF to inspect its 5 page geometry boxes</p>
              <p className="text-xs text-gray-400 max-w-md">
                Click <strong>Load 2-Page Sample PDF</strong> to test how explicit TrimBox/BleedBox pages compare against silent inherited fallbacks.
              </p>
            </div>
          )}
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Drop Any PDF (Zero Uploads)</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Drag and drop a local PDF or click Load 2-Page Sample PDF to test explicit vs. inherited boxes instantly.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Set Target Bleed Threshold</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Enter your printer's required bleed (3.0 mm ISO, 3.175 mm / 0.125 in US, or 5.0 mm packaging).</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Inspect All 5 Geometry Boxes</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Audit MediaBox, CropBox, BleedBox, TrimBox, and ArtBox coordinates with per-edge bleed deltas and ISO 15930 checks.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/40 transition-colors p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Export Multi-Page CSV Report</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Download a CWE-1236 sanitized CSV prepress audit log for your print vendor or client sign-off.</p>
            </div>
            </div>
          </section>


        {/* Reference Tables & 6-Section Floor */}
        <article className="space-y-8 text-sm text-gray-300">
          <section className="bg-[#131322] border border-white/10 rounded-2xl p-5 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-3">PDF Page Box Hierarchy &amp; ISO 15930 (PDF/X) Rules</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-2 pr-3">PDF Dictionary Key</th>
                  <th className="py-2 pr-3">Prepress Purpose</th>
                  <th className="py-2 pr-3">Default Fallback</th>
                  <th className="py-2">ISO 15930 (PDF/X) Rule</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/5"><td className="py-2 pr-3 font-mono tabular-nums text-white">/MediaBox</td><td className="py-2 pr-3 tabular-nums">Full physical sheet including bleed &amp; printer marks</td><td className="py-2 pr-3 tabular-nums">Required (inherited from page tree)</td><td className="py-2 tabular-nums">Must enclose all other page boxes</td></tr>
                <tr className="border-b border-white/5"><td className="py-2 pr-3 font-mono tabular-nums text-sky-300">/CropBox</td><td className="py-2 pr-3 tabular-nums">Visible viewport in PDF viewers (Acrobat/Chrome)</td><td className="py-2 pr-3 tabular-nums">Defaults to /MediaBox</td><td className="py-2 tabular-nums">Must not clip /BleedBox or /TrimBox</td></tr>
                <tr className="border-b border-white/5"><td className="py-2 pr-3 font-mono tabular-nums text-red-300">/BleedBox</td><td className="py-2 pr-3 tabular-nums">Clipping boundary for background artwork (trim + 3 mm / 0.125&quot;)</td><td className="py-2 pr-3 tabular-nums">Defaults to /CropBox</td><td className="py-2 tabular-nums">Must enclose /TrimBox and fit inside /MediaBox</td></tr>
                <tr className="border-b border-white/5"><td className="py-2 pr-3 font-mono tabular-nums text-[#22D3EE]">/TrimBox</td><td className="py-2 pr-3 tabular-nums">Final finished physical dimensions after guillotine trim</td><td className="py-2 pr-3 tabular-nums">Defaults to /CropBox</td><td className="py-2 tabular-nums">Required unless /ArtBox is used (never both)</td></tr>
                <tr><td className="py-2 pr-3 font-mono tabular-nums text-violet-300">/ArtBox</td><td className="py-2 pr-3 tabular-nums">Meaningful artwork bounding box for ad placement</td><td className="py-2 pr-3 tabular-nums">Defaults to /CropBox</td><td className="py-2 tabular-nums">Mutually exclusive with /TrimBox in PDF/X</td></tr>
              </tbody>
            </table>
          </section>

          <section className="bg-[#131322] border border-white/10 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">Why Missing Explicit /TrimBox &amp; /BleedBox Cause Silent Press Rejections</h2>
            <p className="text-gray-300 leading-relaxed">
              Under ISO 32000-1 (the PDF 1.7 specification), only <code className="text-[#22D3EE]">/MediaBox</code> is strictly mandatory on every page dictionary. If a design app (such as Canva Standard PDF export, Figma native PDF, Microsoft Word, or browser Print-to-PDF) omits explicit <code className="text-[#22D3EE]">/TrimBox</code> and <code className="text-red-300">/BleedBox</code> entries, PDF viewers silently inherit them from <code className="text-sky-300">/CropBox</code> or <code className="text-white">/MediaBox</code>. That hides the problem on screen while causing automated commercial RIPs (Heidelberg Prinect, Kodak Prinergy, Esko Automation Engine, Fiery Command WorkStation) to reject the file under ISO 15930 (PDF/X-1a and PDF/X-4) or center-impose the entire crop-mark slug as the finished trim size.
            </p>
            <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-4 space-y-2 text-xs">
              <div className="font-bold text-[#C4B5FD] uppercase tracking-wider text-[11px]">Worked Numerical Example — A4 Flyer with 3 mm Bleed &amp; 10 mm Slug (PostScript Points)</div>
              <p className="text-gray-300">
                PDF coordinates use PostScript points where <strong className="text-white">1 inch = 72 pt</strong> and <strong className="text-white">1 mm = 72 / 25.4 ≈ 2.8346457 pt</strong>. A properly constructed A4 (210 × 297 mm) press-ready PDF with 3 mm bleed on all four edges and a 10 mm printer-mark slug encodes:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-gray-300 font-mono tabular-nums">
                <li>/MediaBox [0, 0, 668.98, 915.59] → 236.00 × 323.00 mm (full sheet + crop marks)</li>
                <li>/BleedBox [28.35, 28.35, 640.63, 887.24] → 216.00 × 303.00 mm (trim + 3 mm/edge)</li>
                <li>/TrimBox  [36.85, 36.85, 632.13, 878.74] → 210.00 × 297.00 mm (exact finished A4)</li>
                <li>Per-edge bleed deltas: Left = (36.85 − 28.35) / 2.8346 = 3.00 mm; Right = 3.00 mm; Top = 3.00 mm; Bottom = 3.00 mm</li>
              </ul>
            </div>
          </section>

          <section className="bg-[#131322] border border-white/10 rounded-2xl p-6 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-3">Common PDF Prepress Box Errors &amp; Exact Fixes</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-2 pr-3">Audit Symptom</th>
                  <th className="py-2 pr-3">Root Cause in Source App</th>
                  <th className="py-2">Exact Fix Before Sending to Press</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/5">
                  <td className="py-2.5 pr-3 font-semibold text-amber-300 tabular-nums">TrimBox = Inherited</td>
                  <td className="py-2.5 pr-3 tabular-nums">Exported via Print-to-PDF, Word, or Figma without PDF/X preset</td>
                  <td className="py-2.5 tabular-nums">Re-export from InDesign or Illustrator using <strong>PDF/X-4:2008</strong> or <strong>PDF/X-1a:2001</strong> with Document Bleed Settings enabled.</td>
                </tr>
                <tr className="border-b border-white/5">
                  <td className="py-2.5 pr-3 font-semibold text-red-300 tabular-nums">Bleed Delta &lt; 3.00 mm (or 0.125&quot;)</td>
                  <td className="py-2.5 pr-3 tabular-nums">Bleed checked in export dialog, but document bleed left at 0 mm</td>
                  <td className="py-2.5 tabular-nums">Set Document Setup bleed to 3 mm (ISO) or 0.125 in (US), extend background frames to the red bleed guide, and re-export.</td>
                </tr>
                <tr className="border-b border-white/5">
                  <td className="py-2.5 pr-3 font-semibold text-red-300 tabular-nums">Both /TrimBox and /ArtBox Present</td>
                  <td className="py-2.5 pr-3 tabular-nums">Legacy PDF converter wrote both keys simultaneously</td>
                  <td className="py-2.5 tabular-nums">Violates ISO 15930-1 §6.1.12; strip /ArtBox in Acrobat Preflight (&quot;Remove ArtBox&quot;) or re-save as clean PDF/X-4.</td>
                </tr>
                <tr className="border-b border-white/5">
                  <td className="py-2.5 pr-3 font-semibold text-amber-300 tabular-nums">/TrimBox Extends Outside /BleedBox</td>
                  <td className="py-2.5 pr-3 tabular-nums">Corrupted imposition script or manual Acrobat Set Page Boxes edit</td>
                  <td className="py-2.5 tabular-nums">Verify nesting order: <code className="text-white">/TrimBox ⊆ /BleedBox ⊆ /MediaBox</code>. Reset BleedBox margins outward from TrimBox.</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-semibold text-sky-300 tabular-nums">Non-Zero /Rotate (90°/180°/270°)</td>
                  <td className="py-2.5 pr-3 tabular-nums">Page rotated in viewer instead of rotating artboard in source app</td>
                  <td className="py-2.5 tabular-nums">Check Top/Bottom vs. Left/Right bleed deltas in unrotated PDF user space; flatten page rotation before automatic imposition.</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section className="bg-[#131322] border border-white/10 rounded-2xl p-6 overflow-x-auto">
            <h2 className="text-lg font-bold text-white mb-3">PursTech PDF Box Inspector vs. Desktop &amp; Cloud Prepress Tools</h2>
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/15 text-gray-400">
                  <th className="py-2 pr-3">Capability</th>
                  <th className="py-2 pr-3 text-[#22D3EE]">PursTech Box Inspector</th>
                  <th className="py-2 pr-3">Adobe Acrobat Pro</th>
                  <th className="py-2">Cloud Preflight Tools</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-white/5"><td className="py-2 pr-3 font-medium text-white tabular-nums">Price &amp; Account</td><td className="py-2 pr-3 text-emerald-400 font-semibold tabular-nums">100% Free, No Login</td><td className="py-2 pr-3 tabular-nums">$20+/mo subscription</td><td className="py-2 tabular-nums">Freemium / $15+ paywall</td></tr>
                <tr className="border-b border-white/5"><td className="py-2 pr-3 font-medium text-white tabular-nums">Client-File Privacy</td><td className="py-2 pr-3 text-emerald-400 font-semibold tabular-nums">100% Local Browser (0 uploads)</td><td className="py-2 pr-3 tabular-nums">Local desktop</td><td className="py-2 text-amber-300 tabular-nums">Uploads confidential PDF to server</td></tr>
                <tr className="border-b border-white/5"><td className="py-2 pr-3 font-medium text-white tabular-nums">Explicit vs. Inherited Audit</td><td className="py-2 pr-3 text-emerald-400 font-semibold tabular-nums">Yes (per-page + per-edge delta)</td><td className="py-2 pr-3 tabular-nums">Buried in Preflight Syntax tree</td><td className="py-2 tabular-nums">Partial (often hides fallbacks)</td></tr>
                <tr><td className="py-2 pr-3 font-medium text-white tabular-nums">Multi-Page CSV Prepress Report</td><td className="py-2 pr-3 text-emerald-400 font-semibold tabular-nums">1-Click CWE-1236 Safe CSV</td><td className="py-2 pr-3 tabular-nums">Manual XML/PDF report</td><td className="py-2 tabular-nums">Usually paid tier only</td></tr>
              </tbody>
            </table>
          </section>

          <section className="bg-[#111222]/90 backdrop-blur-sm border border-[#232542] shadow-[0_8px_30px_rgba(0,0,0,0.28)] rounded-2xl p-6 mt-8 mb-8">
            <h2 className="text-lg font-bold text-white mb-4">Frequently Asked Questions — PDF Page Boxes &amp; Prepress Preflight</h2>
            <div className="space-y-3">
            <details open className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>How do I check PDF TrimBox and BleedBox without Adobe Acrobat?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>Drop your PDF into the PursTech PDF Prepress Box Inspector above. It parses the raw PDF page dictionary locally in your browser using PostScript point math (72 pt/in) and flags every explicit and inherited box, per-edge bleed delta in mm and inches, and ISO 15930 PDF/X violation in under a second with zero server uploads.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>What is the difference between MediaBox, CropBox, BleedBox, and TrimBox?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>MediaBox is the full physical canvas including crop marks and slug; CropBox defines what PDF viewers display on screen; BleedBox marks the outer edge of full-bleed background ink (typically TrimBox + 3 mm or 0.125 in per side); and TrimBox defines the exact final cut size after guillotine trimming.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>Why does ISO 15930 (PDF/X) forbid having both TrimBox and ArtBox on the same page?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>Automated imposition engines use either TrimBox (for finished pages) or ArtBox (for placed ads) to calculate step-and-repeat placement on a press sheet. Having both creates ambiguity about which rectangle governs the cut line, so ISO 15930 requires one or the other—never both simultaneously.</p>
              </div>
            </details>
            <details className="group rounded-xl border border-white/10 bg-[#0A0B14]/75 transition-colors duration-200 hover:border-[#6C3AFF]/45 open:border-[#6C3AFF]/40">
              <summary className="flex items-center justify-between gap-4 px-4 py-3.5 min-h-[44px] cursor-pointer list-none font-semibold text-sm text-white select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] rounded-xl [&::-webkit-details-marker]:hidden">
                <span>Does inspecting a confidential packaging or book PDF upload it anywhere?</span>
                <svg aria-hidden="true" className="w-4 h-4 shrink-0 text-[#C4B5FD] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </summary>
              <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-gray-300 leading-relaxed border-t border-white/5">
                <p>No. All byte parsing happens inside your local browser tab via JavaScript. Your PDF never leaves your device, making it safe for embargoed packaging artwork, pharmaceutical inserts, and NDA client files.</p>
              </div>
            </details>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link href="/blog/pdf-trimbox-bleedbox-prepress-guide" className="bg-[#131322] border border-white/10 hover:border-[#22D3EE]/50 rounded-2xl p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#22D3EE]">Related Guide</span>
              <h3 className="text-sm font-bold text-white mt-1">PDF TrimBox, BleedBox &amp; MediaBox Prepress Guide (ISO 15930)</h3>
              <p className="text-xs text-gray-400 mt-1">How RIPs interpret missing TrimBox fallbacks and how to fix clipped PDF/X boxes in Illustrator &amp; InDesign.</p>
            </Link>
            <div className="bg-[#131322] border border-white/10 rounded-2xl p-5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#C4B5FD]">Related Print &amp; Prepress Tools</span>
              <div className="flex flex-wrap gap-2 mt-2 text-xs">
                <Link href="/tools/bleed-calculator" className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Print Bleed Calculator</Link>
                <Link href="/tools/print-sheet-imposition-calculator" className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Sheet Imposition Calculator</Link>
                <Link href="/tools/prepress-qc-inspector" className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Prepress QC Inspector</Link>
                <Link href="/tools/scale-calculator" className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0B14]">Scale Calculator</Link>
              </div>
            </div>
          </section>
        </article>


        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">Why do commercial RIPs reject PDFs that look fine in Chrome or Preview?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Consumer PDF viewers render /CropBox and silently inherit missing /TrimBox or /BleedBox keys from /MediaBox. Commercial offset RIPs (Prinect, Prinergy, Fiery) impose strictly from /TrimBox and clip ink at /BleedBox under ISO 15930 (PDF/X), rejecting files with missing explicit boxes, insufficient bleed deltas, or simultaneous /TrimBox and /ArtBox keys.</p>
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
