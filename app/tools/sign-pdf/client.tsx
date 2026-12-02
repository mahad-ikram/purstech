"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Is signing a PDF on PursTech private and secure?",
    "a": "Yes. Your PDF document and signature PNG are processed 100% locally inside your browser using pdf-lib. Neither your contract nor your signature is ever uploaded to a server."
  },
  {
    "q": "Can I draw, type, or upload my own signature?",
    "a": "Yes. You can draw a smooth handwritten signature with mouse or touch, type your name in four calligraphic styles, or upload a transparent PNG scan of your wet-ink signature."
  },
  {
    "q": "Does PursTech add any watermark to signed PDFs?",
    "a": "No. Signed PDFs are exported completely clean with zero watermarks, zero sign-up walls, and unlimited daily uses."
  },
  {
    "q": "Can I choose which page and exact corner to place the signature?",
    "a": "Yes. Choose any page number (or the last page automatically), pick quick presets like Bottom-Right or Bottom-Left, fine-tune X/Y coordinates and scale, and optionally stamp today's date below your signature."
  }
];

const CURSIVE_FONTS = [
  { label: "Executive Script", css: "italic 52px Georgia, serif" },
  { label: "Signature Brush", css: "italic bold 50px 'Brush Script MT', cursive" },
  { label: "Classic Ink", css: "italic 48px 'Times New Roman', serif" },
  { label: "Clean Modern", css: "600 42px system-ui, sans-serif" },
];

export default function SignPdfClient() {
  useTrackTool("sign-pdf", "pdf");

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState("");
  const [pageCount, setPageCount] = useState(0);
  const [targetPage, setTargetPage] = useState(1);

  const [mode, setMode] = useState<"draw" | "type" | "upload">("draw");
  const [inkColor, setInkColor] = useState("#0f172a");
  const [penSize, setPenSize] = useState(3);
  const [typedText, setTypedText] = useState("Mahad Ikram");
  const [fontIdx, setFontIdx] = useState(0);
  const [uploadedSig, setUploadedSig] = useState<string | null>(null);

  const [posX, setPosX] = useState(62); // % from left
  const [posY, setPosY] = useState(10); // % from bottom
  const [sigWidth, setSigWidth] = useState(170);
  const [addDate, setAddDate] = useState(true);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    }
  }, [mode]);

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const doc = await PDFDocument.load(buf);
      setPdfBytes(buf);
      setFileName(file.name);
      const count = doc.getPageCount();
      setPageCount(count);
      setTargetPage(count);
      setStatus(`Loaded ${file.name} (${count} page${count > 1 ? "s" : ""}).`);
    } catch {
      setStatus("Could not read this PDF. Make sure it is not password-encrypted.");
    }
  };

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    drawingRef.current = true;
    const ctx = c.getContext("2d")!;
    const p = getPos(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = penSize;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d")!;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const onPointerUp = () => {
    drawingRef.current = false;
  };

  const clearPad = () => {
    const c = canvasRef.current;
    if (c) c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  };

  const handleSigImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setUploadedSig(String(reader.result || ""));
    reader.readAsDataURL(f);
  };

  const buildSignaturePngBytes = async (): Promise<Uint8Array> => {
    if (mode === "draw" && canvasRef.current) {
      const dataUrl = canvasRef.current.toDataURL("image/png");
      const res = await fetch(dataUrl);
      return new Uint8Array(await res.arrayBuffer());
    }
    if (mode === "upload" && uploadedSig) {
      const res = await fetch(uploadedSig);
      return new Uint8Array(await res.arrayBuffer());
    }
    // Type mode: render to offscreen transparent PNG
    const off = document.createElement("canvas");
    off.width = 600;
    off.height = 180;
    const ctx = off.getContext("2d")!;
    ctx.clearRect(0, 0, off.width, off.height);
    ctx.fillStyle = inkColor;
    ctx.font = CURSIVE_FONTS[fontIdx].css;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText(typedText || "Signature", off.width / 2, off.height / 2);
    const res = await fetch(off.toDataURL("image/png"));
    return new Uint8Array(await res.arrayBuffer());
  };

  const applyAndDownload = async () => {
    if (!pdfBytes) {
      setStatus("Please upload a PDF document first.");
      return;
    }
    setBusy(true);
    try {
      const doc = await PDFDocument.load(pdfBytes);
      const sigPng = await buildSignaturePngBytes();
      const embedded = await doc.embedPng(sigPng);
      const pages = doc.getPages();
      const pIdx = Math.max(0, Math.min(pages.length - 1, targetPage - 1));
      const page = pages[pIdx];
      const { width, height } = page.getSize();

      const aspect = embedded.height / Math.max(1, embedded.width);
      const drawW = sigWidth;
      const drawH = drawW * aspect;
      const x = Math.max(12, Math.min(width - drawW - 12, (posX / 100) * width));
      const y = Math.max(24, Math.min(height - drawH - 12, (posY / 100) * height));

      page.drawImage(embedded, { x, y, width: drawW, height: drawH });

      if (addDate) {
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const dateStr = `Signed: ${new Date().toISOString().slice(0, 10)}`;
        page.drawText(dateStr, { x, y: Math.max(8, y - 14), size: 9, font, color: rgb(0.3, 0.3, 0.35) });
      }

      const outBytes = await doc.save();
      const blob = new Blob([outBytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName.replace(/\.pdf$/i, "") + "-signed.pdf";
      a.click();
      URL.revokeObjectURL(url);
      setStatus("Signed PDF downloaded cleanly with zero watermarks!");
    } catch (err) {
      setStatus("Failed to embed signature: " + (err instanceof Error ? err.message : "Unknown error"));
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
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            📄 PDF Studio · 100% Client-Side
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Sign PDF Online Free</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Draw, type, or upload your signature and stamp it onto any PDF page with optional date stamping—zero uploads, zero watermarks.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: PDF Upload & Placement */}
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">1. Upload PDF Document</label>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-white/15 hover:border-[#6C3AFF] rounded-xl p-6 cursor-pointer transition bg-[#0A0A14]/60">
                <span className="text-2xl mb-1">📄</span>
                <span className="text-sm font-semibold text-white">{fileName ? "Change PDF" : "Click to select PDF"}</span>
                <span className="text-xs text-gray-500 mt-1">{fileName || "Contracts, forms, invoices, agreements"}</span>
                <input type="file" accept="application/pdf" onChange={handlePdfUpload} className="hidden" />
              </label>
            </div>

            {pageCount > 0 && (
              <div className="space-y-4 pt-2 border-t border-white/10">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">Page to Sign (1 – {pageCount})</label>
                  <input
                    type="number"
                    min={1}
                    max={pageCount}
                    value={targetPage}
                    onChange={(e) => setTargetPage(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-gray-300 mb-1.5">Quick Position Presets</span>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <button onClick={() => { setPosX(8); setPosY(10); }} className="py-1.5 rounded-lg bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]">Bottom Left</button>
                    <button onClick={() => { setPosX(38); setPosY(10); }} className="py-1.5 rounded-lg bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]">Bottom Center</button>
                    <button onClick={() => { setPosX(64); setPosY(10); }} className="py-1.5 rounded-lg bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]">Bottom Right</button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-gray-400">Horizontal X: {posX}%</label>
                    <input type="range" min={2} max={80} value={posX} onChange={(e) => setPosX(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                  </div>
                  <div>
                    <label className="text-gray-400">Vertical Y: {posY}%</label>
                    <input type="range" min={4} max={88} value={posY} onChange={(e) => setPosY(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                  </div>
                </div>

                <div className="text-xs">
                  <label className="text-gray-400">Signature Width: {sigWidth}pt</label>
                  <input type="range" min={80} max={280} value={sigWidth} onChange={(e) => setSigWidth(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                </div>

                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                  <input type="checkbox" checked={addDate} onChange={(e) => setAddDate(e.target.checked)} className="accent-[#6C3AFF]" />
                  Include ISO Date Stamp below signature
                </label>
              </div>
            )}
          </div>

          {/* Right: Signature Creator */}
          <div className="lg:col-span-7 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">2. Create Your Signature</span>
              <div className="flex gap-1.5 text-xs">
                {(["draw", "type", "upload"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`px-3 py-1.5 rounded-lg font-semibold capitalize transition ${
                      mode === m ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400 hover:text-white"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {mode === "draw" && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-gray-400">Ink:</span>
                  {["#0f172a", "#1d4ed8", "#111827", "#b91c1c"].map((c) => (
                    <button
                      key={c}
                      onClick={() => setInkColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full border-2 ${inkColor === c ? "border-[#00D4FF] scale-110" : "border-white/20"}`}
                      aria-label={`Ink color ${c}`}
                    />
                  ))}
                  <span className="text-gray-400 ml-2">Stroke:</span>
                  <input type="range" min={1} max={7} value={penSize} onChange={(e) => setPenSize(Number(e.target.value))} className="w-24 accent-[#6C3AFF]" />
                  <button onClick={clearPad} className="ml-auto px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300">Clear Pad</button>
                </div>
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={200}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerLeave={onPointerUp}
                  className="w-full h-48 rounded-xl bg-white cursor-crosshair touch-none border border-white/10"
                />
              </div>
            )}

            {mode === "type" && (
              <div className="space-y-3">
                <input
                  type="text"
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Type your full name..."
                  className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-4 py-2.5 text-sm text-white"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  {CURSIVE_FONTS.map((f, i) => (
                    <button
                      key={f.label}
                      onClick={() => setFontIdx(i)}
                      className={`p-4 rounded-xl border text-center bg-white text-slate-900 transition ${
                        fontIdx === i ? "border-[#6C3AFF] ring-2 ring-[#6C3AFF]" : "border-white/10 opacity-80"
                      }`}
                    >
                      <div style={{ font: f.css, fontSize: "26px" }} className="truncate">{typedText || "Your Name"}</div>
                      <div className="text-[10px] text-slate-500 mt-1 font-sans">{f.label}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mode === "upload" && (
              <div className="space-y-3">
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-white/15 hover:border-[#6C3AFF] rounded-xl p-6 cursor-pointer bg-[#0A0A14]/60">
                  <span className="text-sm font-semibold">Upload Signature PNG / JPG</span>
                  <span className="text-xs text-gray-500 mt-1">Transparent PNG works best</span>
                  <input type="file" accept="image/png,image/jpeg" onChange={handleSigImageUpload} className="hidden" />
                </label>
                {uploadedSig && (
                  <div className="bg-white rounded-xl p-4 flex justify-center">
                    <img src={uploadedSig} alt="Signature preview" className="max-h-28 object-contain" />
                  </div>
                )}
              </div>
            )}

            <button
              onClick={applyAndDownload}
              disabled={!pdfBytes || busy}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] text-white font-bold text-sm hover:opacity-95 disabled:opacity-40 transition"
            >
              {busy ? "Embedding Signature Locally..." : "✍️ Sign & Download Clean PDF"}
            </button>

            {status && <p className="text-xs text-[#00D4FF] font-medium">{status}</p>}
          </div>
        </div>

        {/* Technical Guide & FAQs */}
        <section className="mt-14 bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
          <h2 className="text-xl font-extrabold text-white">How Client-Side PDF Signing Protects Confidential Contracts</h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Most online PDF signing platforms upload your NDA, employment offer, lease agreement, or tax form to remote cloud servers before placing a signature image onto the page. PursTech&apos;s PDF Signer runs entirely inside your browser&apos;s local memory using <code className="text-[#00D4FF]">pdf-lib</code>: your signature is rasterized to a crisp transparent PNG stream, embedded directly into the target PDF page coordinate space, and downloaded straight to your device with zero server logs or watermarks.
          </p>
          <div className="space-y-2.5 pt-2">
            {FAQS.map((f) => (
              <details key={f.q} className="rounded-xl border border-white/10 bg-[#0A0A14] px-4 py-3">
                <summary className="cursor-pointer text-sm font-bold text-white">{f.q}</summary>
                <p className="mt-2 text-xs text-gray-400 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <AdSlot slot="1704266115" variant="display" />

        {{/* Editorial E-E-A-T & Verification Attribution */}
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
            50+ Free Browser-Based Online Tools — No Login, No Limits, 100% Client-Side Privacy.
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
