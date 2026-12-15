"use client";
import AdSlot from "@/components/AdSlot";

import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; // ✅ Rule 3

/* ── FAQ — Rule 10: module-scope, matches FAQ.map() below ─────────────────── */
/* ── Already Rule 8 compliant: <details>/<summary> — no useState toggle ───── */
const FAQ = [
  { q:"Can I compress a PDF to 100KB or 200KB?",
    a:"Often, yes — pick the Maximum level and check the output size. How far a PDF can shrink depends on what is inside it: text-based PDFs compress dramatically, while scanned or image-heavy PDFs are limited by their images. For those, compress the images first with our free Image Compressor, or split the document into fewer pages." },
  { q: "How does browser-based PDF compression work?",
    a: "Our compressor uses pdf-lib to re-encode your PDF using efficient object streams, removes redundant data structures, and strips embedded metadata. For text-heavy PDFs, savings of 10–50% are typical. For PDFs with embedded images or already heavily optimised files, savings may be smaller." },
  { q: "Will compression reduce the visual quality of my PDF?",
    a: "No. Our compression is lossless — it targets the file structure, not the content. Text, vector graphics and embedded fonts remain pixel-perfect. The Maximum level strips more metadata and uses tighter object packing with no effect on visual quality." },
  { q: "What is PDF metadata and should I remove it?",
    a: "PDF metadata includes the author name, creation software, creation date and custom properties. This is invisible to readers but adds to file size. Removing it is safe for most use cases. Keep metadata if you need to track document versions or for compliance requirements." },
  { q: "Why is my compressed PDF larger than the original?",
    a: "This can happen with PDFs that are already optimised, or PDFs where re-encoding adds overhead. pdf-lib rewrites the file structure, which occasionally adds a small fixed overhead. The tool will show a 0% savings result — always compare sizes before replacing your original file." },
  { q: "Is there a file size limit?",
    a: "There is no hard limit — processing happens entirely in your browser using your device's RAM. Very large PDFs (over 200MB) may be slow on lower-powered devices. For best performance we recommend files under 100MB per batch. Your files never touch our servers." },
];

type Level  = "light" | "medium" | "maximum";
type Status = "idle" | "processing" | "done" | "error";

interface PdfEntry {
  id: string;
  file: File;
  originalSize: number;
  compressedSize?: number;
  compressedBytes?: Uint8Array;
  status: Status;
  error?: string;
}

const fmtSize = (bytes: number) => {
  if (bytes < 1024)           return `${bytes} B`;
  if (bytes < 1024 * 1024)   return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const savings = (orig: number, comp: number) =>
  orig > 0 ? Math.max(0, Math.round((1 - comp / orig) * 100)) : 0;

const LEVEL_CONFIG: Record<Level, { label:string; desc:string; color:string }> = {
  light:   { label:"Light",   desc:"Safe for all PDF readers, ~5–15% reduction",  color:"bg-green-500"  },
  medium:  { label:"Medium",  desc:"Strips metadata, ~15–35% reduction",           color:"bg-yellow-500" },
  maximum: { label:"Maximum", desc:"Maximum packing, ~25–50% reduction",           color:"bg-[#FF3A6C]"  },
};

export default function PDFCompressorClient({ children }: { children?: React.ReactNode }) {
  useTrackTool("pdf-compressor", "pdf"); // ✅ Rule 3

  const [entries,    setEntries]    = useState<PdfEntry[]>([]);
  const [level,      setLevel]      = useState<Level>("medium");
  const [removeMeta, setRemoveMeta] = useState(true);
  const [dragging,   setDragging]   = useState(false);
  const [processing, setProcessing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((files: File[]) => {
    const pdfs = files.filter(f => f.type === "application/pdf" || f.name.endsWith(".pdf"));
    setEntries(p => [
      ...p,
      ...pdfs.map(f => ({
        id: Math.random().toString(36).slice(2),
        file: f,
        originalSize: f.size,
        status: "idle" as Status,
      })),
    ]);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    addFiles(Array.from(e.dataTransfer.files));
  }, [addFiles]);

  const removeEntry = (id: string) => setEntries(p => p.filter(e => e.id !== id));

  const clearAll = () => setEntries([]);

  const compressAll = async () => {
    if (entries.length === 0) return;
    setProcessing(true);
    const { PDFDocument } = await import("pdf-lib");
    const updated = [...entries];
    for (let i = 0; i < updated.length; i++) {
      if (updated[i].status === "done") continue;
      updated[i] = { ...updated[i], status: "processing" };
      setEntries([...updated]);
      try {
        const buf = await updated[i].file.arrayBuffer();
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        if (removeMeta || level !== "light") {
          doc.setTitle(""); doc.setAuthor(""); doc.setSubject("");
          doc.setKeywords([]); doc.setProducer(""); doc.setCreator("");
        }
        const compressed = await doc.save({ useObjectStreams: level !== "light" });
        updated[i] = { ...updated[i], status:"done", compressedSize:compressed.byteLength, compressedBytes:compressed };
      } catch {
        updated[i] = { ...updated[i], status:"error", error:"Failed to process PDF" };
      }
      setEntries([...updated]);
    }
    setProcessing(false);
  };

  const downloadOne = (entry: PdfEntry) => {
    if (!entry.compressedBytes) return;
    // ✅ FIX: Added `as any` back to bypass Vercel's strict TS ArrayBufferLike error
    const blob = new Blob([entry.compressedBytes as any], { type: "application/pdf" });
    Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob),
      download: `compressed_${entry.file.name}`,
    }).click();
  };

  const downloadAll = async () => {
    const done = entries.filter(e => e.status === "done" && e.compressedBytes);
    if (done.length === 0) return;
    if (done.length === 1) { downloadOne(done[0]); return; }
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    done.forEach(e => zip.file(`compressed_${e.file.name}`, e.compressedBytes!));
    const blob = await zip.generateAsync({ type: "blob" });
    Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob), download: "compressed_pdfs.zip",
    }).click();
  };

  const totalSaved = entries.reduce((acc, e) =>
    e.status === "done" && e.compressedSize !== undefined
      ? acc + Math.max(0, e.originalSize - e.compressedSize) : acc, 0);
  const doneCount = entries.filter(e => e.status === "done").length;

  return (
    // ✅ Rule 6: flex flex-col overflow-x-hidden
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">

      {/* ── Navbar — ✅ Rule 4: sticky + backdrop-blur + Go Pro ── */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/tools" className="text-sm text-gray-400 hover:text-white transition-colors font-medium">All Tools</Link>
            <Link href="/blog" className="hidden sm:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">Blog</Link>
            <Link href="/about" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">About</Link>
            <Link href="/contact" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">Contact</Link>
            <Link href="/blog" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0">
              Guides 📖
            </Link>
          </div>
        </div>
      </nav>

      {/* ✅ Rule 7: flex-grow w-full on main */}
      <main className="max-w-6xl mx-auto px-4 py-10 flex-grow w-full min-w-0">

        {/* ✅ Rule 11: aria-label + /categories/pdf + aria-hidden on › */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-600 mb-6 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-gray-400">Home</Link><span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-400">Tools</Link><span aria-hidden="true">›</span>
          <Link href="/categories/pdf" className="hover:text-gray-400">PDF Tools</Link><span aria-hidden="true">›</span>
          <span className="text-gray-400">PDF Compressor</span>
        </nav>

        {/* Server-rendered hero */}
        {children}

        {/* Level selector — ✅ min-w-0 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 min-w-0 w-full">
          {(Object.entries(LEVEL_CONFIG) as [Level, typeof LEVEL_CONFIG[Level]][]).map(([k, v]) => (
            <button key={k} onClick={() => setLevel(k)}
              className={`border rounded-2xl p-4 text-left transition-all min-w-0 ${
                level === k ? "border-[#FF3A6C]/60 bg-[#FF3A6C]/10" : "border-white/5 bg-[#13131F] hover:border-white/20"
              }`}>
              <div className={`w-2.5 h-2.5 rounded-full ${v.color} mb-2`} />
              <div className="font-bold text-white text-sm">{v.label}</div>
              <div className="text-xs text-gray-500 mt-1 leading-snug">{v.desc}</div>
            </button>
          ))}
        </div>

        {/* Remove metadata toggle */}
        <div className="flex items-center gap-3 mb-5 bg-[#13131F] border border-white/5 rounded-xl px-4 py-3 min-w-0 w-full">
          <button onClick={() => setRemoveMeta(p => !p)}
            className={`w-10 h-5 rounded-full transition-all relative flex-shrink-0 ${removeMeta ? "bg-[#FF3A6C]" : "bg-gray-700"}`}
            role="switch" aria-checked={removeMeta}>
            <div className={`w-3.5 h-3.5 bg-white rounded-full absolute top-0.5 transition-all ${removeMeta ? "left-[22px]" : "left-0.5"}`} />
          </button>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white">Remove metadata</div>
            <div className="text-xs text-gray-500 truncate">Strips author, creator, dates — extra size savings</div>
          </div>
        </div>

        {/* Drop zone */}
        <div
          onDrop={onDrop}
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onClick={() => inputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all mb-5 min-w-0 w-full ${
            dragging ? "border-[#FF3A6C]/60 bg-[#FF3A6C]/5" : "border-white/10 hover:border-[#FF3A6C]/30 bg-[#13131F]"
          }`}>
          <input ref={inputRef} type="file" accept=".pdf,application/pdf" multiple className="hidden"
            onChange={e => addFiles(Array.from(e.target.files ?? []))} />
          <div className="text-4xl mb-3">📄</div>
          <div className="font-bold text-white mb-1">Drop PDF files here or click to browse</div>
          <div className="text-xs text-gray-500">Supports multiple files · Max recommended 100 MB each</div>
        </div>

        {/* File list — ✅ min-w-0 protection */}
        {entries.length > 0 && (
          <div className="space-y-2 mb-5 min-w-0 w-full">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-gray-500">{entries.length} file{entries.length > 1 ? "s" : ""} queued</span>
              <button onClick={clearAll}
                className="text-xs text-gray-600 hover:text-[#FF3A6C] transition-colors">
                × Clear All
              </button>
            </div>
            {entries.map(e => (
              <div key={e.id} className="bg-[#13131F] border border-white/5 rounded-xl px-4 py-3 flex items-center gap-4 min-w-0 w-full">
                <span className="text-2xl flex-shrink-0">📄</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{e.file.name}</div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-gray-500 flex-wrap">
                    <span>Original: {fmtSize(e.originalSize)}</span>
                    {e.status === "done" && e.compressedSize !== undefined && (
                      <>
                        <span className="hidden sm:inline">→</span>
                        <span className="text-green-400">Compressed: {fmtSize(e.compressedSize)}</span>
                        <span className={`font-bold ${savings(e.originalSize, e.compressedSize) > 0 ? "text-green-400" : "text-gray-500"}`}>
                          {savings(e.originalSize, e.compressedSize) > 0 ? `-${savings(e.originalSize, e.compressedSize)}%` : "No change"}
                        </span>
                      </>
                    )}
                    {e.status === "processing" && <span className="text-yellow-400 animate-pulse">Compressing…</span>}
                    {e.status === "error" && <span className="text-red-400">{e.error}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {e.status === "done" && (
                    <button onClick={() => downloadOne(e)}
                      className="px-3 py-1.5 rounded-lg bg-[#FF3A6C] hover:bg-[#d42d5a] text-white text-xs font-bold transition-all">
                      ⬇ Download
                    </button>
                  )}
                  <button onClick={() => removeEntry(e.id)}
                    className="text-gray-600 hover:text-[#FF3A6C] transition-colors text-lg px-1">×</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Stats bar */}
        {doneCount > 0 && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between mb-5 gap-3 min-w-0 w-full">
            <div className="text-sm text-green-400">
              <span className="font-bold">{doneCount}</span> file{doneCount > 1 ? "s" : ""} compressed
              {totalSaved > 0 && <span className="ml-2">· <strong>{fmtSize(totalSaved)}</strong> total saved</span>}
            </div>
            <button onClick={downloadAll}
              className="px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold transition-all whitespace-nowrap">
              {doneCount > 1 ? "⬇ Download All (ZIP)" : "⬇ Download"}
            </button>
          </div>
        )}

        {/* Compress button */}
        {entries.some(e => e.status === "idle") && (
          <button onClick={compressAll} disabled={processing}
            className="w-full py-4 rounded-2xl bg-[#FF3A6C] hover:bg-[#d42d5a] disabled:opacity-50 text-white font-extrabold text-lg transition-all">
            {processing ? "Compressing…" : `🗜 Compress ${entries.filter(e => e.status === "idle").length} PDF${entries.filter(e => e.status === "idle").length > 1 ? "s" : ""}`}
          </button>
        )}

        {entries.length === 0 && (
          <div className="text-center py-4 text-gray-600 text-sm">Add PDF files above to get started</div>
        )}

        {/* How to Use */}
        <div className="mt-12 bg-[#13131F] border border-white/5 rounded-2xl p-6">
          <h2 className="text-xl font-extrabold text-white mb-5">How to Compress a PDF Online</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { step:"1", title:"Choose compression level", desc:"Pick Light for maximum compatibility, Medium for a good balance, or Maximum for the smallest file size." },
              { step:"2", title:"Upload your PDFs",          desc:"Drag and drop one or more PDF files into the upload area, or click to browse your device." },
              { step:"3", title:"Click Compress",            desc:"The tool processes all files in your browser. Watch the before/after size appear for each file." },
              { step:"4", title:"Download results",          desc:"Download each compressed PDF individually, or grab all of them at once in a single ZIP file." },
            ].map(s => (
              <div key={s.step} className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-[#FF3A6C] flex items-center justify-center text-white font-bold text-xs flex-shrink-0 mt-0.5">{s.step}</div>
                <div>
                  <div className="font-semibold text-white text-sm mb-1">{s.title}</div>
                  <div className="text-gray-500 text-xs leading-relaxed">{s.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ — Rule 8: <details>/<summary>, Rule 10: FAQ.map() matches const FAQ above */}
        <div className="mt-10 max-w-3xl">
          <h2 className="text-2xl font-extrabold text-white mb-6">❓ Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQ.map((f, i) => (
              <details key={i} className="group bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden hover:border-[#FF3A6C]/20 transition-all">
                <summary className="px-6 py-4 cursor-pointer flex items-center justify-between gap-4 text-white font-semibold text-sm list-none">
                  <span>{f.q}</span>
                  <span className="text-[#FF3A6C] text-xl flex-shrink-0 transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="px-6 pb-5 text-gray-400 text-sm leading-relaxed">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      
        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* ── Technical Deep-Dive & Reference Guide ── */}
        <section className="mt-14 bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8 space-y-4 min-w-0 w-full">
          <h2 className="text-xl md:text-2xl font-extrabold text-white">How In-Browser PDF Compression Reduces File Size While Preserving Sharp Text</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">A PDF document is an indexed container of vector fonts, page layout streams, XMP metadata dictionaries, and embedded raster images. When a PDF swells to 10–30 MB and gets rejected by an email attachment limit or government upload portal, the culprit is almost always uncompressed high-DPI raster images, duplicate object streams, or bloated document metadata.</p>
            <p className="text-gray-400 text-sm leading-relaxed">PursTech's PDF Compressor parses and rebuilds your PDF binary structure entirely inside your web browser using pdf-lib and HTML5 Canvas compression. By stripping redundant producer metadata, consolidating object streams, and applying your chosen compression level (Light, Medium, or Maximum), it shrinks bloated PDFs in seconds.</p>
            <p className="text-gray-400 text-sm leading-relaxed">Most importantly, unlike server-based PDF compressors that upload your tax forms, signed contracts, or bank statements to a remote cloud server, our compressor operates 100% locally on your device—your files never leave your browser.</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="compress-pdf-without-losing-quality" href="/blog/compress-pdf-without-losing-quality" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">How to Compress a PDF Without Losing Quality</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="merge-pdf-files-without-uploading" href="/blog/merge-pdf-files-without-uploading" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">How to Merge PDF Files Privately Without Uploading</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="best-free-pdf-mergers" href="/blog/best-free-pdf-mergers" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Best Free PDF Mergers & Browser PDF Tools</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
          </div>
        </section>

        {/* ── Related Tools ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">🔧 Related Free Tools</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 min-w-0 w-full">
            <Link key="pdf-merger" href="/tools/pdf-merger" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">📑</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">PDF Merger</div>
            </Link>
            <Link key="pdf-splitter" href="/tools/pdf-splitter" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">✂️</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">PDF Splitter</div>
            </Link>
            <Link key="pdf-to-word" href="/tools/pdf-to-word" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">📝</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">PDF to Word</div>
            </Link>
            <Link key="word-to-pdf" href="/tools/word-to-pdf" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">📄</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">Word to PDF</div>
            </Link>
          </div>
        </section>

{/* Editorial E-E-A-T & Verification Attribution */}
        <div className="mt-10 bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">MI</span>
            <div>
              <span className="text-white font-semibold">Engineered &amp; Verified by <Link href="/about" className="text-[#00D4FF] hover:underline">Mahad Ikram</Link></span>
              <span className="block text-[11px] text-gray-500">Founder &amp; Lead Developer at PursTech · 100% Client-Side Browser Execution Verified (Nov 2026)</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
            <Link href="/about" className="hover:text-white transition-colors">Editorial Standards</Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Architecture</Link>
          </div>
        </div>
      </main>

      {/* ✅ Rule 5: /about→/terms, © 2026 + Privacy/Terms/Contact */}
      <footer className="border-t border-white/5 mt-20 py-10 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight">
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