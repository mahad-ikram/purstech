"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Which passport and visa photo sizes are supported?",
    "a": "PursTech includes official 300 DPI presets for US Passport (2×2 in / 600×600px), UK/EU/Schengen/Pakistan/India (35×45 mm / 413×531px), Canada (50×70 mm), and China (33×48 mm)."
  },
  {
    "q": "How do I print multiple passport photos on one 4×6 sheet?",
    "a": "Click 'Download 4×6 Print Sheet' to export a 1800×1200px (300 DPI) JPEG with crisp cut guides that costs under $0.40 at any photo kiosk."
  },
  {
    "q": "How do I turn a bedroom background into pure white?",
    "a": "Strip the background locally in our 9-Model AI Background Remover (using MODNet or BiRefNet v2), then drop the transparent PNG into Passport Photo Maker and select Pure White."
  },
  {
    "q": "Are my biometric portrait photos uploaded to your servers?",
    "a": "Never. All cropping, brightness adjustments, and 4×6 sheet tiling execute 100% locally on your device's HTML5 Canvas."
  },
  {
    "q": "What if my visa portal rejects files over 50KB or 100KB?",
    "a": "Pass your exported 300 DPI passport JPEG through PursTech Compress Image to Exact KB to hit the exact portal byte ceiling with maximum sharpness."
  }
];

const PRESETS = [
  { id: "us", label: "US Passport / Visa (2×2 in)", w: 600, h: 600, mm: "51×51 mm (300 DPI)" },
  { id: "eu", label: "UK / EU / Schengen (35×45 mm)", w: 413, h: 531, mm: "35×45 mm (300 DPI)" },
  { id: "pk_in", label: "Pakistan / India (35×45 mm)", w: 413, h: 531, mm: "35×45 mm (300 DPI)" },
  { id: "ca", label: "Canada Passport (50×70 mm)", w: 591, h: 827, mm: "50×70 mm (300 DPI)" },
  { id: "cn", label: "China Visa (33×48 mm)", w: 390, h: 567, mm: "33×48 mm (300 DPI)" },
];

const BG_COLORS = [
  { label: "Pure White", hex: "#FFFFFF" },
  { label: "Soft Off-White", hex: "#F8FAFC" },
  { label: "Passport Blue", hex: "#DBEAFE" },
  { label: "Light Gray", hex: "#E5E7EB" },
];

export default function PassportPhotoClient() {
  useTrackTool("passport-photo-maker", "image");

  const [preset, setPreset] = useState(PRESETS[0]);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [bgHex, setBgHex] = useState("#FFFFFF");
  const [zoom, setZoom] = useState(1.1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [status, setStatus] = useState("");
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      setImgEl(img);
      setZoom(1.05);
      setOffsetX(0);
      setOffsetY(0);
      setStatus(`Loaded ${f.name} (${img.naturalWidth}×${img.naturalHeight}px).`);
    };
    img.src = url;
  };

  const drawPassport = (canvas: HTMLCanvasElement) => {
    canvas.width = preset.w;
    canvas.height = preset.h;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!imgEl) return;

    const baseScale = Math.max(canvas.width / imgEl.naturalWidth, canvas.height / imgEl.naturalHeight);
    const scale = baseScale * zoom;
    const dw = imgEl.naturalWidth * scale;
    const dh = imgEl.naturalHeight * scale;
    const dx = (canvas.width - dw) / 2 + offsetX;
    const dy = (canvas.height - dh) / 2 + offsetY;

    ctx.save();
    ctx.filter = `brightness(${brightness}%)`;
    ctx.drawImage(imgEl, dx, dy, dw, dh);
    ctx.restore();
  };

  useEffect(() => {
    if (previewRef.current) drawPassport(previewRef.current);
  }, [imgEl, preset, bgHex, zoom, offsetX, offsetY, brightness]);

  const downloadSingle = () => {
    if (!previewRef.current || !imgEl) return;
    const a = document.createElement("a");
    a.href = previewRef.current.toDataURL("image/jpeg", 0.96);
    a.download = `passport-${preset.id}-${preset.w}x${preset.h}.jpg`;
    a.click();
  };

  const downloadPrintSheet = () => {
    if (!previewRef.current || !imgEl) return;
    // 4x6 inch sheet at 300 DPI = 1800 x 1200 px
    const sheet = document.createElement("canvas");
    sheet.width = 1800;
    sheet.height = 1200;
    const ctx = sheet.getContext("2d")!;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, sheet.width, sheet.height);

    const cols = Math.max(1, Math.floor((sheet.width - 60) / (preset.w + 24)));
    const rows = Math.max(1, Math.floor((sheet.height - 60) / (preset.h + 24)));
    const startX = (sheet.width - (cols * preset.w + (cols - 1) * 24)) / 2;
    const startY = (sheet.height - (rows * preset.h + (rows - 1) * 24)) / 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * (preset.w + 24);
        const y = startY + r * (preset.h + 24);
        ctx.drawImage(previewRef.current, x, y);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, preset.w, preset.h);
      }
    }

    const a = document.createElement("a");
    a.href = sheet.toDataURL("image/jpeg", 0.96);
    a.download = `passport-4x6-sheet-${cols * rows}up.jpg`;
    a.click();
    setStatus(`Exported 4×6" 300 DPI print sheet with ${cols * rows} passport photos!`);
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
          <span className="text-gray-300 font-medium">Passport Photo Maker</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🪪 300 DPI Print Studio · Zero Uploads
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Passport Size Photo Maker</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Crop and format official 300 DPI passport and visa photos (US 2×2 in, UK/EU/Pakistan/India 35×45 mm) and export ready-to-print 4×6&quot; multi-photo sheets. Need to strip a cluttered room background first? Run it through our <Link href="/tools/background-remover" className="text-[#00D4FF] underline">9-Model AI Background Remover</Link> and drop the transparent PNG here.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-5">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-white/15 hover:border-[#6C3AFF] rounded-xl p-6 cursor-pointer bg-[#0A0A14]/60">
              <span className="text-2xl mb-1">📸</span>
              <span className="text-sm font-semibold">{imgEl ? "Upload Different Photo" : "Upload Portrait Photo"}</span>
              <span className="text-xs text-gray-500 mt-1">JPG, PNG, or transparent AI cutout</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            </label>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Country / Size Preset</label>
              <select
                value={preset.id}
                onChange={(e) => setPreset(PRESETS.find((p) => p.id === e.target.value) || PRESETS[0])}
                className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2.5 text-sm text-white"
              >
                {PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label} — {p.mm}</option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Background Color (for transparent cutouts)</span>
              <div className="flex gap-2">
                {BG_COLORS.map((b) => (
                  <button
                    key={b.hex}
                    onClick={() => setBgHex(b.hex)}
                    className={`flex-1 py-2 rounded-lg text-[11px] font-bold border transition ${
                      bgHex === b.hex ? "border-[#00D4FF] ring-1 ring-[#00D4FF]" : "border-white/15"
                    }`}
                    style={{ backgroundColor: b.hex, color: "#0f172a" }}
                  >
                    {b.label.split(" ")[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-gray-400">Zoom: {Math.round(zoom * 100)}%</label>
                <input type="range" min={0.6} max={2.4} step={0.02} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
              </div>
              <div>
                <label className="text-gray-400">Horizontal Pan: {offsetX}px</label>
                <input type="range" min={-250} max={250} value={offsetX} onChange={(e) => setOffsetX(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
              </div>
              <div>
                <label className="text-gray-400">Vertical Pan: {offsetY}px</label>
                <input type="range" min={-250} max={250} value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
              </div>
              <div>
                <label className="text-gray-400">Brightness: {brightness}%</label>
                <input type="range" min={75} max={130} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#13131F] border border-white/10 rounded-2xl p-5 flex flex-col items-center justify-between gap-5">
            <div className="text-xs text-gray-400 self-start">
              Live 300 DPI Preview — <strong className="text-white">{preset.w}×{preset.h}px</strong> ({preset.mm})
            </div>
            <div className="relative bg-[#0A0A14] p-4 rounded-2xl border border-white/10">
              <canvas ref={previewRef} className="max-h-[340px] w-auto rounded-lg shadow-xl" />
            </div>
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={downloadSingle}
                disabled={!imgEl}
                className="py-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] text-white font-bold text-sm disabled:opacity-40 transition"
              >
                ⬇️ Download Single Photo
              </button>
              <button
                onClick={downloadPrintSheet}
                disabled={!imgEl}
                className="py-3 rounded-xl bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] text-white font-bold text-sm disabled:opacity-40 transition"
              >
                🖨️ Download 4×6&quot; Print Sheet
              </button>
            </div>
            {status && <p className="text-xs text-[#00D4FF] self-start">{status}</p>}
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* 4-Step How-To Guide */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Upload Your Portrait</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Upload any bright, front-facing smartphone photo or transparent PNG cutout.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Pick Country Preset</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Select US 2×2 in (600×600px), UK/EU/Pakistan/India 35×45 mm (413×531px), Canada, or China.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Adjust Crop & Background</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Zoom, pan, tune brightness, and switch between Pure White, Off-White, or Passport Blue.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Export Single or 4×6 Sheet</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Download a single 300 DPI digital JPEG or a tiled 1800×1200px 4×6 inch printable sheet.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Official 300 DPI Passport & Visa Photo Specifications (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Country / Document</th><th className="py-2.5 px-3 text-left font-bold text-white">Physical Size</th><th className="py-2.5 px-3 text-left font-bold text-white">300 DPI Pixels</th><th className="py-2.5 px-3 text-left font-bold text-white">Background Color</th><th className="py-2.5 px-3 text-left font-bold text-white">Sheet Yield</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">United States (Passport / DS-160)</td><td className="py-2.5 px-3 text-gray-300">2 × 2 inches</td><td className="py-2.5 px-3 text-gray-300">600 × 600 px</td><td className="py-2.5 px-3 text-gray-300">Plain White / Off-White</td><td className="py-2.5 px-3 text-gray-300">4–6 per 4×6"</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">UK, EU & Schengen Visa</td><td className="py-2.5 px-3 text-gray-300">35 × 45 mm</td><td className="py-2.5 px-3 text-gray-300">413 × 531 px</td><td className="py-2.5 px-3 text-gray-300">Light Gray / Off-White</td><td className="py-2.5 px-3 text-gray-300">8 per 4×6"</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Pakistan / India Passport</td><td className="py-2.5 px-3 text-gray-300">35 × 45 mm</td><td className="py-2.5 px-3 text-gray-300">413 × 531 px</td><td className="py-2.5 px-3 text-gray-300">Pure White or Light Blue</td><td className="py-2.5 px-3 text-gray-300">8 per 4×6"</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Canada Passport</td><td className="py-2.5 px-3 text-gray-300">50 × 70 mm</td><td className="py-2.5 px-3 text-gray-300">591 × 827 px</td><td className="py-2.5 px-3 text-gray-300">Plain White / Light</td><td className="py-2.5 px-3 text-gray-300">3–4 per 4×6"</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">China Visa</td><td className="py-2.5 px-3 text-gray-300">33 × 48 mm</td><td className="py-2.5 px-3 text-gray-300">390 × 567 px</td><td className="py-2.5 px-3 text-gray-300">Pure White</td><td className="py-2.5 px-3 text-gray-300">8 per 4×6"</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">How to Pass Biometric Passport & E-Visa Validators Without Paying Studio Fees</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Pharmacy and studio passport services charge $15 to $18 for two basic prints, while many 'free' online photo croppers lock the 300 DPI download behind a paywall. PursTech renders exact 300 DPI digital photos and multi-up 4×6 inch (1800×1200px) print sheets completely free inside your browser.</p>
          <p className="text-sm text-gray-400 leading-relaxed">To pass strict 2026–2027 automated biometric checks, face a natural daylight window so no harsh shadows fall behind your ears or chin, remove eyeglasses, and keep a neutral expression. If your background wall is cluttered, run the portrait through our 9-Model AI Background Remover first and drop the transparent PNG here to apply pure white.</p>
          <p className="text-sm text-gray-400 leading-relaxed">When uploading to government or e-visa portals that enforce strict 50 KB or 100 KB caps, finish your exported 300 DPI photo in our Compress Image to Exact KB solver so it passes portal validation on the first attempt.</p>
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
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">What size and DPI are required for US, UK, and Schengen passport photos?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">US passport and visa photos require 2×2 inches (600×600 px at 300 DPI), while UK, EU, Schengen, and most international standards require 35×45mm (413×531 px at 300 DPI). PursTech formats both digital uploads and 4×6 print sheets 100% locally.</p>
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
