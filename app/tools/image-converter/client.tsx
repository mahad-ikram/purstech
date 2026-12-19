"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import JSZip from "jszip";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Which image formats can I convert in batch?",
    "a": "You can convert WEBP, PNG, JPG/JPEG, BMP, and GIF images into JPG, PNG, or WebP in bulk right inside your browser."
  },
  {
    "q": "Why do transparent PNGs turn black in other JPG converters?",
    "a": "JPG does not support alpha transparency, so naive encoders fill transparent pixels with 0 (black). PursTech lets you pick Pure White or any custom background fill color."
  },
  {
    "q": "Can I download 20 converted images at once?",
    "a": "Yes. Whenever you convert 2 or more files, a 'Download All as ZIP' button bundles them locally via JSZip."
  },
  {
    "q": "Does converting PNG to WebP reduce quality?",
    "a": "At 90–92% quality, WebP preserves near-identical visual sharpness while cutting file weight by 25–35% for faster web loading."
  },
  {
    "q": "Is there a file count or file size limit?",
    "a": "No artificial server limits—everything runs locally using your device's browser memory."
  }
];

interface ConvertedItem {
  name: string;
  url: string;
  size: number;
  blob: Blob;
}

export default function ImageConverterClient() {
  useTrackTool("image-converter", "image");

  const [targetMime, setTargetMime] = useState<"image/jpeg" | "image/png" | "image/webp">("image/jpeg");
  const [quality, setQuality] = useState(92);
  const [matteColor, setMatteColor] = useState("#ffffff");
  const [maxWidth, setMaxWidth] = useState<number>(0);
  const [items, setItems] = useState<ConvertedItem[]>([]);
  const [busy, setBusy] = useState(false);

  const extMap = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setBusy(true);
    const out: ConvertedItem[] = [];

    for (const file of files) {
      try {
        const img = new Image();
        img.src = URL.createObjectURL(file);
        await new Promise((r, rej) => { img.onload = r; img.onerror = rej; });
        const c = document.createElement("canvas");
        const scale = maxWidth > 0 && img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        c.width = Math.round(img.naturalWidth * scale);
        c.height = Math.round(img.naturalHeight * scale);
        const ctx = c.getContext("2d")!;
        if (targetMime === "image/jpeg") {
          ctx.fillStyle = matteColor;
          ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const blob: Blob = await new Promise((res, rej) =>
          c.toBlob((b) => (b ? res(b) : rej(new Error("Convert failed"))), targetMime, quality / 100)
        );
        const newName = `${file.name.replace(/\.[^.]+$/, "")}.${extMap[targetMime]}`;
        out.push({ name: newName, url: URL.createObjectURL(blob), size: blob.size, blob });
      } catch {
        // skip unsupported file
      }
    }
    setItems(out);
    setBusy(false);
  };

  const downloadZip = async () => {
    const zip = new JSZip();
    items.forEach((it) => zip.file(it.name, it.blob));
    const zBlob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(zBlob);
    a.download = `purstech-converted-${extMap[targetMime]}.zip`;
    a.click();
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white flex flex-col overflow-x-hidden">
      <nav className="sticky top-0 z-40 h-16 border-b border-white/5 bg-[#0A0A14]/90 backdrop-blur-xl w-full">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <span className="text-xl font-black tracking-tight text-white">Purs<span className="text-[#6C3AFF]">Tech</span></span>
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30">76+ Tools</span>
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
          <span className="text-gray-300 font-medium">Batch Image Converter</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🔄 Batch Image Studio · ZIP Export
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Batch Image Format Converter</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Convert WEBP to JPG, PNG to JPG, or JPG to PNG/WebP in bulk 100% locally in your browser with custom background matte fill.
          </p>
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-gray-400 font-bold mb-1.5">Output Format</label>
              <select
                value={targetMime}
                onChange={(e) => setTargetMime(e.target.value as "image/jpeg" | "image/png" | "image/webp")}
                className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2.5 text-white"
              >
                <option value="image/jpeg">JPG (.jpg)</option>
                <option value="image/png">PNG (.png — Lossless)</option>
                <option value="image/webp">WebP (.webp — Smallest)</option>
              </select>
            </div>
            <div>
              <label className="block text-gray-400 font-bold mb-1.5">Quality: {quality}%</label>
              <input type="range" min={40} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-[#6C3AFF] mt-2" />
            </div>
            <div>
              <label className="block text-gray-400 font-bold mb-1.5">Transparent Background Fill (JPG)</label>
              <div className="flex items-center gap-2">
                <input type="color" value={matteColor} onChange={(e) => setMatteColor(e.target.value)} className="h-9 w-12 rounded bg-transparent cursor-pointer" />
                <span className="font-mono text-gray-300">{matteColor}</span>
              </div>
            </div>
            <div>
              <label className="block text-gray-400 font-bold mb-1.5">Max Width Resize</label>
              <select value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value))} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white">
                <option value={0}>Keep Original Width</option>
                <option value={1920}>Max 1920px (Full HD)</option>
                <option value={1280}>Max 1280px (Blog / Web)</option>
                <option value={800}>Max 800px (Thumbnails)</option>
              </select>
            </div>
          </div>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-white/15 hover:border-[#6C3AFF] rounded-2xl p-8 cursor-pointer bg-[#0A0A14]/60">
            <span className="text-3xl mb-2">🖼️</span>
            <span className="text-sm font-bold">{busy ? "Converting batch locally..." : "Select 1 or Multiple Images to Convert"}</span>
            <span className="text-xs text-gray-500 mt-1">Supports WEBP, PNG, JPG, BMP, GIF · Zero server uploads</span>
            <input type="file" multiple accept="image/*" onChange={handleFiles} className="hidden" />
          </label>

          {items.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-400">Converted {items.length} image(s)</span>
                {items.length > 1 && (
                  <button onClick={downloadZip} className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] text-xs font-bold text-white">
                    📦 Download All as ZIP
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {items.map((it) => (
                  <div key={it.name} className="bg-[#0A0A14] border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                    <img src={it.url} alt={it.name} className="h-32 w-full object-contain rounded bg-white/5" />
                    <div className="text-xs font-semibold truncate">{it.name}</div>
                    <div className="flex items-center justify-between text-[11px] text-gray-400">
                      <span>{(it.size / 1024).toFixed(1)} KB</span>
                      <a href={it.url} download={it.name} className="text-[#00D4FF] font-bold hover:underline">Download ↓</a>
                    </div>
                  </div>
                ))}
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
              <h3 className="text-sm font-bold text-white mb-1">Pick Output Format</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Choose JPG (universal), PNG (lossless transparency), or WebP (smallest web size).</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Set Quality & Matte</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Adjust compression quality (40–100%) and pick a background fill for PNG-to-JPG.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Drop 1 or 50+ Files</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Select multiple WEBP, PNG, JPG, BMP, or GIF files for parallel local conversion.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Download Individual or ZIP</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Save individual images or grab the entire batch in one ZIP archive.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Image Format Comparison Matrix: JPG vs. PNG vs. WebP (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Format</th><th className="py-2.5 px-3 text-left font-bold text-white">Compression</th><th className="py-2.5 px-3 text-left font-bold text-white">Transparency</th><th className="py-2.5 px-3 text-left font-bold text-white">Average Size</th><th className="py-2.5 px-3 text-left font-bold text-white">Best Use Case</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">WebP (.webp)</td><td className="py-2.5 px-3 text-gray-300">Lossy / Lossless</td><td className="py-2.5 px-3 text-gray-300">Yes (Alpha)</td><td className="py-2.5 px-3 text-gray-300">25–35% smaller than JPG</td><td className="py-2.5 px-3 text-gray-300">Fast websites, blogs, Core Web Vitals</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">JPG (.jpg)</td><td className="py-2.5 px-3 text-gray-300">Lossy</td><td className="py-2.5 px-3 text-gray-300">No (Uses Matte Fill)</td><td className="py-2.5 px-3 text-gray-300">Compact</td><td className="py-2.5 px-3 text-gray-300">Photos, legacy government/job portals, print</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">PNG (.png)</td><td className="py-2.5 px-3 text-gray-300">Lossless</td><td className="py-2.5 px-3 text-gray-300">Yes (Full Alpha)</td><td className="py-2.5 px-3 text-gray-300">Larger</td><td className="py-2.5 px-3 text-gray-300">Logos, UI screenshots, transparent cutouts</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Clean Batch Image Conversion Without Server Upload Limits</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Web browsers increasingly save downloaded graphics as .webp files that older office apps, print shops, and upload portals refuse to open. Conversely, converting transparent PNG logos into JPG with basic scripts often turns transparent backgrounds ugly pitch black.</p>
          <p className="text-sm text-gray-400 leading-relaxed">PursTech Batch Image Format Converter processes entire folders directly in your browser Canvas using JSZip for 1-click archive packaging. When flattening transparent PNGs to JPG, you can pick Pure White or any custom brand hex matte color so edges stay clean.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Because zero files ever leave your computer, you can batch-convert confidential client mockups, product catalogs, and screenshots with no daily file caps.</p>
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
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">Should I convert website images to WebP, JPG, or PNG in 2026–2027?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Use WebP for 25–35% smaller web files with transparency support, JPG for legacy email/portal compatibility, and PNG only when pixel-perfect lossless graphics or sharp UI screenshots are required.</p>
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
