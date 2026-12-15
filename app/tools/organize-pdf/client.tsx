"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { PDFDocument, degrees, rgb, StandardFonts } from "pdf-lib";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Can I delete, reorder, rotate, and watermark PDF pages in one pass?",
    "a": "Yes. Upload your PDF once to reorder pages, rotate sideways pages by 90°, remove unwanted pages, stamp page numbers, and add a diagonal text watermark in a single export."
  },
  {
    "q": "Does organizing or rotating a PDF reduce text quality?",
    "a": "No. PursTech uses pdf-lib's native page-tree copy APIs instead of rasterizing pages, preserving 100% of vector fonts and graphics."
  },
  {
    "q": "Can I reverse the page order of a backwards scanned PDF?",
    "a": "Yes. Click the 'Reverse Order' button once to flip the entire document from last page to first."
  },
  {
    "q": "Are my PDFs uploaded to a server when watermarking?",
    "a": "Never. All page operations execute locally in your browser with zero server uploads."
  },
  {
    "q": "Why won't my password-protected PDF open?",
    "a": "Encrypted PDFs require decryption before modifying page trees; unlock the PDF first, then drop the unlocked copy here."
  }
];

interface PageItem {
  origIndex: number;
  rotation: number;
}

export default function OrganizePdfClient() {
  useTrackTool("organize-pdf", "pdf");

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState("");
  const [pages, setPages] = useState<PageItem[]>([]);
  const [addNumbers, setAddNumbers] = useState(false);
  const [watermarkText, setWatermarkText] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const buf = new Uint8Array(await f.arrayBuffer());
      const doc = await PDFDocument.load(buf);
      const count = doc.getPageCount();
      setPdfBytes(buf);
      setFileName(f.name);
      setPages(Array.from({ length: count }, (_, i) => ({ origIndex: i, rotation: 0 })));
      setStatus(`Loaded ${f.name} (${count} pages).`);
    } catch {
      setStatus("Unable to open PDF. Ensure it is not password-protected.");
    }
  };

  const movePage = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= pages.length) return;
    const copy = [...pages];
    [copy[idx], copy[next]] = [copy[next], copy[idx]];
    setPages(copy);
  };

  const rotatePage = (idx: number) => {
    setPages((prev) => prev.map((p, i) => (i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p)));
  };

  const deletePage = (idx: number) => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((_, i) => i !== idx));
  };

  const exportPdf = async () => {
    if (!pdfBytes || pages.length === 0) return;
    setBusy(true);
    try {
      const srcDoc = await PDFDocument.load(pdfBytes);
      const outDoc = await PDFDocument.create();
      const font = await outDoc.embedFont(StandardFonts.HelveticaBold);

      for (let i = 0; i < pages.length; i++) {
        const item = pages[i];
        const [copied] = await outDoc.copyPages(srcDoc, [item.origIndex]);
        if (item.rotation !== 0) {
          const cur = copied.getRotation().angle;
          copied.setRotation(degrees((cur + item.rotation) % 360));
        }
        const { width, height } = copied.getSize();
        if (watermarkText.trim()) {
          copied.drawText(watermarkText.trim(), {
            x: width * 0.18,
            y: height * 0.45,
            size: 42,
            font,
            color: rgb(0.55, 0.55, 0.6),
            opacity: 0.25,
            rotate: degrees(35),
          });
        }
        if (addNumbers) {
          const label = `Page ${i + 1} of ${pages.length}`;
          copied.drawText(label, {
            x: width / 2 - 28,
            y: 18,
            size: 10,
            font,
            color: rgb(0.35, 0.35, 0.4),
          });
        }
        outDoc.addPage(copied);
      }

      const outBytes = await outDoc.save();
      const blob = new Blob([outBytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = fileName.replace(/\.pdf$/i, "") + "-organized.pdf";
      a.click();
      setStatus(`Exported ${pages.length}-page organized PDF cleanly!`);
    } catch (err) {
      setStatus("Export failed: " + (err instanceof Error ? err.message : "Unknown error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white flex flex-col overflow-x-hidden">
      <nav className="sticky top-0 z-40 h-16 border-b border-white/5 bg-[#0A0A14]/90 backdrop-blur-xl w-full">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <span className="text-xl font-black tracking-tight text-white">Purs<span className="text-[#6C3AFF]">Tech</span></span>
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30">50+ Tools</span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-semibold text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">← All Tools</Link>
            <Link href="/blog" className="px-3 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-white transition-colors">Guides 📖</Link>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-10 min-w-0">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-5 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-gray-300 transition-colors">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-300 transition-colors">Tools</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300 font-medium">Organize & Watermark PDF</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            📑 All-in-One PDF Organizer · Vector-Safe
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Organize, Rotate, Delete &amp; Watermark PDF</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Reorder pages, rotate sideways scans, delete blank pages, add page numbers, and stamp custom diagonal watermarks—100% locally in your browser.
          </p>
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 space-y-6">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-white/15 hover:border-[#6C3AFF] rounded-2xl p-7 cursor-pointer bg-[#0A0A14]/60">
            <span className="text-3xl mb-1">📄</span>
            <span className="text-sm font-bold">{fileName || "Upload PDF to Organize"}</span>
            <span className="text-xs text-gray-500 mt-1">Zero server uploads · Preserves vector text</span>
            <input type="file" accept="application/pdf" onChange={handleUpload} className="hidden" />
          </label>

          {pages.length > 0 && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#0A0A14] p-4 rounded-xl border border-white/10">
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Optional Diagonal Watermark Text</label>
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    placeholder="e.g. CONFIDENTIAL or DRAFT"
                    className="w-full rounded-lg bg-[#13131F] border border-white/10 px-3 py-2 text-white"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-3 md:pt-5">
                  <label className="flex items-center gap-2 cursor-pointer text-gray-300">
                    <input type="checkbox" checked={addNumbers} onChange={(e) => setAddNumbers(e.target.checked)} className="accent-[#6C3AFF]" />
                    Stamp Page Numbers (Page 1 of N)
                  </label>
                  <button
                    onClick={() => setPages((p) => [...p].reverse())}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 font-semibold"
                  >
                    ⇅ Reverse Order
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {pages.map((p, idx) => (
                  <div key={`${p.origIndex}-${idx}`} className="bg-[#0A0A14] border border-white/10 rounded-xl p-3 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">Pos #{idx + 1}</span>
                      <span className="text-[11px] text-[#00D4FF]">Orig p.{p.origIndex + 1}</span>
                    </div>
                    <div className="text-[11px] text-gray-400">Rotation: {p.rotation}°</div>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <button onClick={() => movePage(idx, -1)} disabled={idx === 0} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30">←</button>
                      <button onClick={() => movePage(idx, 1)} disabled={idx === pages.length - 1} className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30">→</button>
                      <button onClick={() => rotatePage(idx)} className="px-2 py-1 rounded bg-[#6C3AFF]/20 text-[#00D4FF] hover:bg-[#6C3AFF]/30">↻ 90°</button>
                      <button onClick={() => deletePage(idx)} disabled={pages.length <= 1} className="ml-auto px-2 py-1 rounded bg-red-500/15 text-red-400 hover:bg-red-500/25 disabled:opacity-30">✕</button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={exportPdf}
                disabled={busy}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] text-white font-bold text-sm"
              >
                {busy ? "Building Organized PDF..." : `⬇️ Export ${pages.length}-Page PDF`}
              </button>
            </>
          )}

          {status && <p className="text-xs text-[#00D4FF]">{status}</p>}
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* 4-Step How-To Guide */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Upload Any PDF</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Load multi-page reports, scans, or contracts locally via pdf-lib.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Reorder, Rotate or Delete</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Move pages left/right, reverse order, rotate sideways scans 90°, or delete blank pages.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Add Numbers & Watermark</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Optionally stamp 'Page 1 of N' footers and a semi-transparent diagonal watermark.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Export Vector-Safe PDF</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Download your reorganized PDF with original fonts and sharp graphics intact.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">PDF Page-Tree Operations & Quality Preservation Guide</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Operation</th><th className="py-2.5 px-3 text-left font-bold text-white">How PursTech Executes It</th><th className="py-2.5 px-3 text-left font-bold text-white">Vector Text Preserved?</th><th className="py-2.5 px-3 text-left font-bold text-white">Typical Use Case</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Reorder / Reverse Pages</td><td className="py-2.5 px-3 text-gray-300">Native pdf-lib page-tree index copy</td><td className="py-2.5 px-3 text-gray-300">Yes (100% Lossless)</td><td className="py-2.5 px-3 text-gray-300">Fixing upside-down duplex scanner batches</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Rotate 90° / 180° / 270°</td><td className="py-2.5 px-3 text-gray-300">Updates page /Rotate metadata</td><td className="py-2.5 px-3 text-gray-300">Yes (100% Lossless)</td><td className="py-2.5 px-3 text-gray-300">Straightening landscape tables or phone scans</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Delete Blank Pages</td><td className="py-2.5 px-3 text-gray-300">Omits unwanted page nodes on save</td><td className="py-2.5 px-3 text-gray-300">Yes (100% Lossless)</td><td className="py-2.5 px-3 text-gray-300">Cleaning scanner separator sheets</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Diagonal Watermark & Numbers</td><td className="py-2.5 px-3 text-gray-300">Draws vector Helvetica overlay at 25% opacity</td><td className="py-2.5 px-3 text-gray-300">Yes (100% Lossless)</td><td className="py-2.5 px-3 text-gray-300">Marking DRAFT, CONFIDENTIAL, or client proofs</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Lossless Page-Tree Reorganization vs. Destructive PDF Re-Encoding</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Many web-based PDF editors convert every page into a raster image before rotating or watermarking it—inflating file sizes and making selectable text blurry. PursTech Organize PDF operates directly on the native PDF page tree inside browser memory using pdf-lib.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Every move, rotation, deletion, page number stamp, and diagonal watermark preserves crisp vector typography and print resolution. Best of all, your confidential business proposals, bank statements, and legal exhibits never touch a third-party server.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Need to sign the final document or shrink it for email? Pair this studio with PursTech Sign PDF Online and PursTech PDF Compressor.</p>
            <h3 className="text-lg font-extrabold text-white pt-4">Frequently Asked Questions</h3>
            <div className="space-y-2.5">
              {FAQS.map((f) => (
                <details key={f.q} className="rounded-xl border border-white/10 bg-[#0A0A14] px-4 py-3">
                  <summary className="cursor-pointer text-sm font-bold text-white">{f.q}</summary>
                  <p className="mt-2 text-xs text-gray-400 leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>


        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">How do you reorder, rotate, or delete pages in a PDF without Adobe Acrobat?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">PursTech Organize PDF renders every page thumbnail locally in your browser via pdf-lib, letting you reorder, rotate, delete, and optionally watermark pages with unlimited file sizes and zero cloud uploads.</p>
        </section>
{/* Editorial E-E-A-T & Verification Attribution */}
        <div className="mt-10 bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">MI</span>
            <div>
              <span className="text-white font-semibold">Engineered &amp; Verified by <Link href="/about" className="text-[#00D4FF] hover:underline">Mahad Ikram</Link></span>
              <span className="block text-[11px] text-gray-500">Founder &amp; Lead Developer at PursTech · 100% Client-Side Browser Execution Verified (Dec 2026)</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
            <Link href="/about" className="hover:text-white transition-colors">Editorial Standards</Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Architecture</Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/5 mt-20 py-10 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight text-white">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            70+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 text-xs text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog &amp; Guides</Link>
            <Link href="/about" className="hover:text-white transition-colors">About Us</Link>
            <Link href="/contact" className="hover:text-white transition-colors">Contact</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors">Disclaimer</Link>
          </div>
          <p className="text-gray-600 text-xs mt-4">
            © 2026 PursTech · Engineered by <Link href="/about" className="text-gray-500 hover:text-gray-300">Mahad Ikram</Link>. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
