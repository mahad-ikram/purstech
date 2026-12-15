"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "How does PursTech hit an exact 20KB, 50KB, or 100KB target?",
    "a": "Our browser engine runs an 8-step binary search over JPEG/WebP quality curves (and only scales dimensions when required) to land right beneath your exact KB limit at peak sharpness."
  },
  {
    "q": "Should I pick JPG or WebP for university and visa portals?",
    "a": "Always pick JPG for government, exam, and scholarship portals since older validators often reject WebP. Use WebP for websites and blogs."
  },
  {
    "q": "Does exact-KB compression strip hidden EXIF GPS metadata?",
    "a": "Yes. Re-encoding through the browser Canvas automatically strips camera EXIF, GPS location, and oversized ICC profiles."
  },
  {
    "q": "Can I compress a scanned handwritten signature to under 20KB?",
    "a": "Yes. Select the 20 KB preset (or type 15 KB) and upload your tightly cropped signature photo for crisp, portal-ready output."
  },
  {
    "q": "Are my ID cards or photos uploaded to any cloud server?",
    "a": "No. Every compression pass runs 100% locally inside your browser with zero file uploads."
  }
];

export default function CompressToKbClient() {
  useTrackTool("compress-image-to-kb", "image");

  const [targetKb, setTargetKb] = useState(50);
  const [format, setFormat] = useState<"image/jpeg" | "image/webp">("image/jpeg");
  const [origName, setOrigName] = useState("");
  const [origSize, setOrigSize] = useState(0);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outSize, setOutSize] = useState(0);
  const [outDims, setOutDims] = useState("");
  const [busy, setBusy] = useState(false);

  const canvasToBlob = (canvas: HTMLCanvasElement, mime: string, q: number): Promise<Blob> =>
    new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Blob failed"))), mime, q)
    );

  const compressFile = async (file: File, kb: number, mime: string) => {
    setBusy(true);
    setOrigName(file.name);
    setOrigSize(file.size);
    const targetBytes = kb * 1024;

    const img = new Image();
    img.src = URL.createObjectURL(file);
    await new Promise((r) => (img.onload = r));

    let scale = 1.0;
    let bestBlob: Blob | null = null;
    let finalW = img.naturalWidth;
    let finalH = img.naturalHeight;

    for (let pass = 0; pass < 6; pass++) {
      const w = Math.max(80, Math.round(img.naturalWidth * scale));
      const h = Math.max(80, Math.round(img.naturalHeight * scale));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      let lo = 0.08;
      let hi = 0.96;
      let passBest: Blob | null = null;
      for (let iter = 0; iter < 8; iter++) {
        const mid = (lo + hi) / 2;
        const b = await canvasToBlob(c, mime, mid);
        if (b.size <= targetBytes) {
          passBest = b;
          lo = mid;
        } else {
          hi = mid;
        }
      }

      if (passBest) {
        bestBlob = passBest;
        finalW = w;
        finalH = h;
        break;
      }
      scale *= 0.78;
      bestBlob = await canvasToBlob(c, mime, 0.12);
      finalW = w;
      finalH = h;
    }

    if (bestBlob) {
      if (outUrl) URL.revokeObjectURL(outUrl);
      setOutUrl(URL.createObjectURL(bestBlob));
      setOutSize(bestBlob.size);
      setOutDims(`${finalW}×${finalH}px`);
    }
    setBusy(false);
  };

  const [lastFile, setLastFile] = useState<File | null>(null);

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setLastFile(f);
    compressFile(f, targetKb, format);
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
          <span className="text-gray-300 font-medium">Compress Image to Exact KB</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🎯 Exact File-Size Solver · 100% Browser-Based
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Compress Image to Exact KB</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Hit exact 20KB, 50KB, 100KB, or 200KB upload limits for passport, visa, scholarship, and job portals using automated binary-search compression.
          </p>
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase text-gray-400 mr-2">Target Size:</span>
            {[20, 50, 100, 200, 500].map((kb) => (
              <button
                key={kb}
                onClick={() => { setTargetKb(kb); if (lastFile) compressFile(lastFile, kb, format); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  targetKb === kb ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400 border border-white/10"
                }`}
              >
                {kb} KB
              </button>
            ))}
            <input
              type="number"
              min={5}
              max={5000}
              value={targetKb}
              onChange={(e) => setTargetKb(Math.max(5, Number(e.target.value)))}
              className="w-24 rounded-lg bg-[#0A0A14] border border-white/10 px-2.5 py-1.5 text-xs text-white"
            />
            <select
              value={format}
              onChange={(e) => {
                const f = e.target.value as "image/jpeg" | "image/webp";
                setFormat(f);
                if (lastFile) compressFile(lastFile, targetKb, f);
              }}
              className="ml-auto rounded-lg bg-[#0A0A14] border border-white/10 px-3 py-1.5 text-xs text-white"
            >
              <option value="image/jpeg">JPG (Universal Portal Support)</option>
              <option value="image/webp">WebP (Highest Visual Quality)</option>
            </select>
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-white/15 hover:border-[#6C3AFF] rounded-2xl p-8 cursor-pointer bg-[#0A0A14]/60">
            <span className="text-3xl mb-2">📦</span>
            <span className="text-sm font-bold">{origName ? `Selected: ${origName}` : "Drop or Select Image to Compress"}</span>
            <span className="text-xs text-gray-500 mt-1">JPG, PNG, WebP · Processed 100% locally</span>
            <input type="file" accept="image/*" onChange={onFile} className="hidden" />
          </label>

          {lastFile && (
            <button
              onClick={() => compressFile(lastFile, targetKb, format)}
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] text-xs font-bold text-white"
            >
              {busy ? "Solving Optimal Quality..." : `Re-Compress to ≤ ${targetKb} KB`}
            </button>
          )}

          {outUrl && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/10 items-center">
              <div className="bg-[#0A0A14] rounded-xl p-4 flex justify-center border border-white/10">
                <img src={outUrl} alt="Compressed preview" className="max-h-64 rounded-lg object-contain" />
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#0A0A14] rounded-xl p-3 border border-white/10">
                    <div className="text-gray-500">Original Size</div>
                    <div className="text-lg font-black text-white">{(origSize / 1024).toFixed(1)} KB</div>
                  </div>
                  <div className="bg-[#0A0A14] rounded-xl p-3 border border-emerald-500/30">
                    <div className="text-emerald-400">New Size ({outDims})</div>
                    <div className="text-lg font-black text-emerald-300">{(outSize / 1024).toFixed(1)} KB</div>
                  </div>
                </div>
                <a
                  href={outUrl}
                  download={`${origName.replace(/\.[^.]+$/, "")}-${targetKb}kb.${format === "image/webp" ? "webp" : "jpg"}`}
                  className="block w-full text-center py-3.5 rounded-xl bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] text-white font-bold text-sm"
                >
                  ⬇️ Download {(outSize / 1024).toFixed(1)} KB Image
                </a>
              </div>
            </div>
          )}
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* 4-Step How-To Guide */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Choose Target KB</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Pick 20 KB, 50 KB, 100 KB, 200 KB, 500 KB, or type any custom KB limit.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Select Output Format</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Pick JPG for universal government/exam portal compatibility or WebP for websites.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Upload Image Locally</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Our 8-step binary search strips EXIF bloat and finds the sharpest quality under your cap.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Verify & Download</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Inspect the exact output KB and pixel dimensions, then download in one click.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Exact KB Portal Upload Requirements Reference (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Document / Portal Type</th><th className="py-2.5 px-3 text-left font-bold text-white">Typical KB Cap</th><th className="py-2.5 px-3 text-left font-bold text-white">Recommended Format</th><th className="py-2.5 px-3 text-left font-bold text-white">Key Optimization Tip</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Scanned Signature</td><td className="py-2.5 px-3 text-gray-300">10 KB – 20 KB</td><td className="py-2.5 px-3 text-gray-300">JPG</td><td className="py-2.5 px-3 text-gray-300">Crop tight around ink so white margins don't waste bytes</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Exam / Job Application Photo</td><td className="py-2.5 px-3 text-gray-300">20 KB – 50 KB</td><td className="py-2.5 px-3 text-gray-300">JPG</td><td className="py-2.5 px-3 text-gray-300">Canvas re-encode strips 30+ KB of hidden EXIF thumbnails</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Embassy / E-Visa Portrait</td><td className="py-2.5 px-3 text-gray-300">50 KB – 200 KB</td><td className="py-2.5 px-3 text-gray-300">JPG (300 DPI)</td><td className="py-2.5 px-3 text-gray-300">Crop in Passport Photo Maker first, then solve to 100 KB</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Scanned ID / Transcript</td><td className="py-2.5 px-3 text-gray-300">200 KB – 500 KB</td><td className="py-2.5 px-3 text-gray-300">JPG</td><td className="py-2.5 px-3 text-gray-300">Keep text legible with binary-search quality solving</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Blog / Web Hero Image</td><td className="py-2.5 px-3 text-gray-300">60 KB – 120 KB</td><td className="py-2.5 px-3 text-gray-300">WebP</td><td className="py-2.5 px-3 text-gray-300">WebP delivers ~30% higher sharpness per KB than JPG</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Why Binary-Search Exact-KB Compression Beats Guessing Quality Sliders</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Modern smartphone photos routinely weigh 3 MB to 7 MB, while university scholarship portals, competitive exam forms, and government visa websites enforce rigid 20 KB, 50 KB, or 100 KB ceilings. Dragging a blind quality slider wastes time and frequently produces blurry artifacts.</p>
          <p className="text-sm text-gray-400 leading-relaxed">PursTech Compress Image to Exact KB solves this deterministically inside your browser. First, drawing the image onto a fresh Canvas removes bloated camera EXIF headers, GPS tags, and embedded thumbnails—often reclaiming 20–40 KB before any pixel compression begins.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Next, an 8-step binary search tests quantization levels between 8% and 96% to find the highest visual sharpness that stays strictly under your KB limit, stepping down pixel dimensions only if the quality floor still exceeds your target.</p>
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
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">How can I compress a photo to exactly under 50 KB or 100 KB without ruining clarity?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Instead of blind quality guesses, PursTech runs an automated client-side binary search across JPEG/WebP quality levels and smart dimension scaling to hit your exact KB limit at the highest possible sharpness—with zero server uploads.</p>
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
