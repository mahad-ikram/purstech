"use client";
import AdSlot from "@/components/AdSlot";

import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; // ✅ Rule 3

// ✅ SCHEMA removed — now server-rendered as WebApplication in page.tsx

/* ── FAQ — Rule 10: module scope, matches FAQ.map() below ─────────────────── */
/* ── Rule 8: already uses <details>/<summary> — no useState toggle ─────────── */
const FAQ = [
  { q: "How do I combine PDF files into one?",
    a: "Drop your PDFs in, drag them into the order you want, optionally pick page ranges from each file (e.g. 1-3, 5), and hit Merge — a single combined PDF downloads instantly. No Acrobat needed, and nothing is uploaded to a server." },
  { q: "Is there a limit to how many PDFs I can merge?",
    a: "There is no hard limit. You can merge as many PDFs as your device's memory allows. For very large sets (50+ files or files over 50 MB each), we recommend merging in batches to avoid browser memory pressure. All processing is private — your files never touch our servers." },
  { q: "Can I choose specific pages from each PDF to include?",
    a: "Yes. Enter a page range next to each file: single numbers (5), inclusive ranges (1-3), or comma-separated combinations (1-3, 5, 7-10). Leave blank to include all pages. A counter shows how many pages will be included from each file before you merge." },
  { q: "Does merging PDFs preserve hyperlinks, bookmarks and form fields?",
    a: "Hyperlinks and basic formatting are preserved. PDF bookmarks from individual files are not carried over as combining them can create conflicts. Form fields are preserved but may have overlapping field names when merging forms — flatten forms before merging if this is a concern." },
  { q: "Will the page order be exactly how I arranged the files?",
    a: "Yes. The merged PDF page order follows your file list from top to bottom. Drag files to reorder them before merging. Each file's pages appear in their original order, or in the order specified by your page ranges." },
  { q: "Can I merge password-protected PDFs?",
    a: "Password-protected PDFs cannot be merged without first removing the password. Some PDFs have owner restrictions but no user password and can sometimes still be processed. If you receive an error for a specific file, decrypt it using its password before trying to merge." },
];

interface PdfEntry {
  id: string;
  file: File;
  bytes: ArrayBuffer;
  size: number;
  pageCount: number;
  pageRange: string;
  error?: string;
}

const fmtSize = (b: number) =>
  b < 1024 * 1024 ? `${(b / 1024).toFixed(0)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`;

function parseRange(rangeStr: string, total: number): number[] {
  if (!rangeStr.trim()) return Array.from({ length: total }, (_, i) => i);
  const pages = new Set<number>();
  rangeStr.split(",").forEach(part => {
    const [a, b] = part.trim().split("-").map(n => parseInt(n.trim()) - 1);
    if (isNaN(a)) return;
    if (isNaN(b)) { if (a >= 0 && a < total) pages.add(a); }
    else { for (let i = a; i <= Math.min(b, total - 1); i++) if (i >= 0) pages.add(i); }
  });
  return Array.from(pages).sort((a, b) => a - b);
}

export default function PDFMergerClient({ children }: { children?: React.ReactNode }) {
  useTrackTool("pdf-merger", "pdf"); // ✅ Rule 3

  const [entries,    setEntries]    = useState<PdfEntry[]>([]);
  const [dragging,   setDragging]   = useState(false);
  const [merging,    setMerging]    = useState(false);
  const [merged,     setMerged]     = useState<Uint8Array | null>(null);
  const [mergedSize, setMergedSize] = useState(0);
  const [showMeta,   setShowMeta]   = useState(false);
  const [metaTitle,  setMetaTitle]  = useState("");
  const [metaAuthor, setMetaAuthor] = useState("");
  const [error,      setError]      = useState("");
  const [dragIdx,    setDragIdx]    = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback(async (files: File[]) => {
    const { PDFDocument } = await import("pdf-lib");
    const pdfs = files.filter(f => f.name.endsWith(".pdf") || f.type === "application/pdf");
    for (const file of pdfs) {
      try {
        const bytes = await file.arrayBuffer();
        const doc   = await PDFDocument.load(bytes, { ignoreEncryption: true });
        setEntries(p => [...p, {
          id: Math.random().toString(36).slice(2),
          file, bytes, size: file.size,
          pageCount: doc.getPageCount(),
          pageRange: "",
        }]);
      } catch {
        setEntries(p => [...p, {
          id: Math.random().toString(36).slice(2),
          file, bytes: new ArrayBuffer(0), size: file.size,
          pageCount: 0, pageRange: "",
          error: "Could not read PDF",
        }]);
      }
    }
    setMerged(null);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    addFiles(Array.from(e.dataTransfer.files));
  }, [addFiles]);

  const onRowDragStart = (i: number) => setDragIdx(i);
  const onRowDragOver  = (e: React.DragEvent, i: number) => {
    e.preventDefault();
    if (dragIdx === null || dragIdx === i) return;
    setEntries(p => {
      const arr  = [...p];
      const [item] = arr.splice(dragIdx, 1);
      arr.splice(i, 0, item);
      return arr;
    });
    setDragIdx(i);
  };
  const onRowDragEnd = () => setDragIdx(null);

  const updateRange = (id: string, val: string) =>
    setEntries(p => p.map(e => e.id === id ? { ...e, pageRange: val } : e));

  const removeEntry = (id: string) => { setEntries(p => p.filter(e => e.id !== id)); setMerged(null); };

  const merge = async () => {
    if (entries.length < 1) return;
    setMerging(true); setError(""); setMerged(null);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const mergedDoc = await PDFDocument.create();
      if (metaTitle)  mergedDoc.setTitle(metaTitle);
      if (metaAuthor) mergedDoc.setAuthor(metaAuthor);
      for (const entry of entries) {
        if (!entry.bytes.byteLength || entry.error) continue;
        const srcDoc  = await PDFDocument.load(entry.bytes, { ignoreEncryption: true });
        const indices = parseRange(entry.pageRange, entry.pageCount);
        const pages   = await mergedDoc.copyPages(srcDoc, indices);
        pages.forEach(p => mergedDoc.addPage(p));
      }
      const out = await mergedDoc.save({ useObjectStreams: true });
      setMerged(out);
      setMergedSize(out.byteLength);
    } catch {
      setError("Merge failed — check that all files are valid, unencrypted PDFs.");
    }
    setMerging(false);
  };

  const download = () => {
    if (!merged) return;
    // ✅ QA FIX: Re-added `as any` to prevent the exact same Vercel TS crash!
    const blob = new Blob([merged as any], { type: "application/pdf" });
    Object.assign(document.createElement("a"), {
      href: URL.createObjectURL(blob), download: "merged.pdf",
    }).click();
  };

  const totalPages = entries.reduce((s, e) => s + parseRange(e.pageRange, e.pageCount).length, 0);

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
        <nav aria-label="Breadcrumb" className="text-xs text-gray-600 mb-6 flex flex-wrap items-center gap-2">
          <Link href="/" className="hover:text-gray-400">Home</Link><span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-400">Tools</Link><span aria-hidden="true">›</span>
          <Link href="/categories/pdf" className="hover:text-gray-400">PDF Tools</Link><span aria-hidden="true">›</span>
          <span className="text-gray-400">PDF Merger</span>
        </nav>

        {/* Server-rendered hero */}
        {children}

        {/* Drop zone — ✅ QA FIX: min-w-0 w-full added */}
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
          <div className="text-4xl mb-3">📑</div>
          <div className="font-bold text-white mb-1">Drop PDFs here or click to browse</div>
          <div className="text-xs text-gray-500">Add at least 2 PDFs · Drag the list below to reorder</div>
        </div>

        {/* File list — drag to reorder */}
        {entries.length > 0 && (
          <div className="space-y-2 mb-5 min-w-0 w-full">
            <div className="flex items-center justify-between text-xs text-gray-500 px-1 mb-2">
              <span>Drag rows to reorder · {entries.length} file{entries.length > 1 ? "s" : ""} · {totalPages} pages total</span>
              <button onClick={() => setEntries([])} className="hover:text-[#FF3A6C] transition-colors">Clear all</button>
            </div>
            {entries.map((e, i) => {
              // ✅ UI Enhancement: pages-selected counter
              const selectedCount = e.pageRange.trim() ? parseRange(e.pageRange, e.pageCount).length : e.pageCount;
              return (
                <div key={e.id} draggable
                  onDragStart={() => onRowDragStart(i)}
                  onDragOver={ev => onRowDragOver(ev, i)}
                  onDragEnd={onRowDragEnd}
                  className={`bg-[#13131F] border rounded-xl px-4 py-3 flex items-center gap-3 cursor-grab active:cursor-grabbing transition-all min-w-0 w-full flex-wrap sm:flex-nowrap ${
                    dragIdx === i ? "border-[#FF3A6C]/40 opacity-60" : "border-white/5"
                  }`}>
                  <span className="text-gray-600 text-lg flex-shrink-0 hidden sm:block">⋮⋮</span>
                  <span className="w-6 h-6 rounded-full bg-[#FF3A6C]/20 text-[#FF3A6C] text-xs font-bold flex items-center justify-center flex-shrink-0">{i+1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-white truncate">{e.file.name}</div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {fmtSize(e.size)} · {e.pageCount} pages{e.error ? ` · ⚠ ${e.error}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 w-full sm:w-auto mt-2 sm:mt-0 justify-between sm:justify-end">
                    <div>
                      <div className="text-xs text-gray-500 mb-0.5">Page range</div>
                      <input value={e.pageRange} onChange={ev => updateRange(e.id, ev.target.value)}
                        placeholder={`1-${e.pageCount || "?"}`}
                        className="w-24 px-2 py-1 rounded-lg bg-[#0A0A14] border border-white/10 text-white text-xs focus:outline-none focus:border-[#FF3A6C]/50" />
                      <div className={`text-xs mt-0.5 ${e.pageRange.trim() ? "text-[#FF3A6C]" : "text-gray-600"}`}>
                        {selectedCount}/{e.pageCount} pages
                      </div>
                    </div>
                    <button onClick={() => removeEntry(e.id)}
                      className="text-gray-600 hover:text-[#FF3A6C] transition-colors text-xl px-2 self-start sm:self-center">×</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Metadata panel */}
        <button onClick={() => setShowMeta(p => !p)}
          className="w-full flex items-center justify-between bg-[#13131F] border border-white/5 rounded-xl px-5 py-3 mb-4 text-sm font-semibold text-white hover:border-white/20 transition-all min-w-0 w-full">
          <span>⚙ Set metadata on merged PDF (optional)</span>
          <span className={`text-[#FF3A6C] transition-transform ${showMeta ? "rotate-45" : ""}`}>+</span>
        </button>
        {showMeta && (
          // ✅ QA FIX: grid bounds and sm:grid-cols-2 for mobile stacking
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4 bg-[#13131F] border border-white/5 rounded-xl p-4 min-w-0 w-full">
            {[{ label:"Title", val:metaTitle, set:setMetaTitle }, { label:"Author", val:metaAuthor, set:setMetaAuthor }].map(f => (
              <div key={f.label} className="min-w-0">
                <label className="block text-xs text-gray-400 mb-1">{f.label}</label>
                <input value={f.val} onChange={e => f.set(e.target.value)}
                  placeholder={`Merged PDF ${f.label}`}
                  className="w-full min-w-0 px-3 py-2 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm focus:outline-none focus:border-[#FF3A6C]/50 transition-all" />
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="mb-4 text-sm text-red-400 bg-red-400/10 border border-red-400/20 rounded-xl px-4 py-3 min-w-0 w-full">{error}</div>
        )}

        {/* Merge button */}
        {entries.length >= 1 && !merged && (
          <button onClick={merge} disabled={merging || entries.length < 2}
            className="w-full py-4 rounded-2xl bg-[#FF3A6C] hover:bg-[#d42d5a] disabled:opacity-50 text-white font-extrabold text-lg transition-all min-w-0 w-full">
            {merging ? "Merging…" : entries.length < 2 ? "Add at least 2 PDFs to merge" : `🔗 Merge ${entries.length} PDFs`}
          </button>
        )}

        {/* Result */}
        {merged && (
          <div className="bg-green-500/10 border border-green-500/20 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3 min-w-0 w-full">
            <div className="min-w-0">
              <div className="font-bold text-green-400 mb-1 truncate">✓ Merged successfully</div>
              <div className="text-xs text-gray-400">{totalPages} pages · {fmtSize(mergedSize)}</div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setMerged(null)}
                className="px-4 py-2 rounded-xl bg-[#13131F] border border-white/10 text-gray-400 hover:text-white text-xs font-bold transition-all">
                ← Adjust
              </button>
              <button onClick={download}
                className="px-5 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-bold transition-all whitespace-nowrap">
                ⬇ Download merged.pdf
              </button>
            </div>
          </div>
        )}

        {/* How to Use */}
        <div className="mt-12 bg-[#13131F] border border-white/5 rounded-2xl p-6">
          <h2 className="text-xl font-extrabold text-white mb-5">How to Merge PDF Files</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { step:"1", title:"Upload your PDFs",                desc:"Drop multiple PDF files into the upload zone. Each file shows its page count and file size." },
              { step:"2", title:"Reorder & set page ranges",       desc:"Drag files to set the order. Enter a page range for each file (e.g. 1-3, 5) — blank includes all. A counter shows pages selected." },
              { step:"3", title:"Add metadata (optional)",         desc:"Click Set Metadata to add a title and author to the merged PDF — useful for sharing or archiving." },
              { step:"4", title:"Merge and download",              desc:"Click Merge. The combined PDF downloads instantly — no server upload, no wait." },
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
                <summary className="px-6 py-4 cursor-pointer flex items-center justify-between gap-4 text-white font-semibold text-sm list-none select-none">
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
          <h2 className="text-xl md:text-2xl font-extrabold text-white">How Client-Side PDF Merging Combines Documents With Zero Server Uploads</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">Combining multiple PDF files—such as merging a cover letter, resume, and portfolio, or assembling monthly invoices and scanned receipts into a single accounting package—should not require uploading confidential documents to a third-party cloud server or paying for Adobe Acrobat Pro.</p>
            <p className="text-gray-400 text-sm leading-relaxed">PursTech's PDF Merger uses the open-source pdf-lib engine inside your browser to parse each source PDF's page tree, copy your selected page ranges (or all pages) into a brand-new unified PDF document in the exact drag-and-drop order you specify, and serialize the combined binary straight to your downloads folder.</p>
            <p className="text-gray-400 text-sm leading-relaxed">Because all page-tree copying happens in your device's local memory, merging even a dozen multi-page PDFs takes less than a second, adds zero watermarks, and guarantees 100% document confidentiality.</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="merge-pdf-files-without-uploading" href="/blog/merge-pdf-files-without-uploading" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">How to Merge PDF Files Without Uploading to a Server</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="best-free-pdf-mergers" href="/blog/best-free-pdf-mergers" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Best Free PDF Mergers Tested Head-to-Head</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="compress-pdf-without-losing-quality" href="/blog/compress-pdf-without-losing-quality" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">How to Compress a PDF Without Losing Quality</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
          </div>
        </section>

        {/* ── Related Tools ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">🔧 Related Free Tools</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 min-w-0 w-full">
            <Link key="pdf-splitter" href="/tools/pdf-splitter" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">✂️</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">PDF Splitter</div>
            </Link>
            <Link key="pdf-compressor" href="/tools/pdf-compressor" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">🗜️</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">PDF Compressor</div>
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

      {/* ✅ Rule 5: /about→/terms + Privacy/Terms/Contact */}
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