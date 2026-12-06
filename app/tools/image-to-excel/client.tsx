"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import AdSlot from "@/components/AdSlot";
import { useTrackTool } from "@/hooks/useTrackTool";

const SAMPLE_ROWS: string[][] = [
  ["Item", "Category", "Qty", "Unit Price", "Total"],
  ["Cloud Hosting", "Infrastructure", "1", "0.00", "0.00"],
  ["Domain Renewal", "DNS", "1", "12.00", "12.00"],
  ["SSL Certificate", "Security", "1", "0.00", "0.00"],
  ["CDN Bandwidth", "Edge Network", "100", "0.00", "0.00"],
];

const OCR_LANGUAGES = [
  { code: "eng", label: "English" },
  { code: "spa", label: "Spanish" },
  { code: "fra", label: "French" },
  { code: "deu", label: "German" },
  { code: "por", label: "Portuguese" },
  { code: "ita", label: "Italian" },
  { code: "ara", label: "Arabic" },
  { code: "hin", label: "Hindi" },
  { code: "urd", label: "Urdu" },
  { code: "ind", label: "Indonesian" },
  { code: "vie", label: "Vietnamese" },
  { code: "chi_sim", label: "Chinese (Simplified)" },
  { code: "jpn", label: "Japanese" },
];

const RELATED_TOOLS = [
  { icon: "🔍", name: "Image to Text (OCR)", slug: "image-to-text" },
  { icon: "📊", name: "JSON to Excel Converter", slug: "json-to-excel" },
  { icon: "🔀", name: "Data Format Converter", slug: "data-converter" },
  { icon: "🗜️", name: "Image Compressor", slug: "image-compressor" },
  { icon: "📄", name: "PDF to Word", slug: "pdf-to-word" },
];

const FAQS = [
  {
    q: "Can I paste a screenshot directly with Ctrl+V without saving a file?",
    a: "Yes. Take a screenshot with Win+Shift+S (Windows) or Cmd+Shift+4 (Mac) and press Ctrl+V / Cmd+V anywhere on this page—PursTech immediately runs local OCR and extracts the table.",
  },
  {
    q: "How do I fix merged or split columns after OCR finishes?",
    a: "Adjust the Column Split Sensitivity slider (1.2x–4.0x). Because raw OCR bounding boxes are cached in memory, columns re-align instantaneously without re-running OCR.",
  },
  {
    q: "How do I convert a PNG or JPG table into Excel without uploading it?",
    a: "Drop or paste your image into PursTech Image to Excel Converter. Tesseract.js WebAssembly OCR runs 100% locally in your browser, lets you edit any cell live, and exports an Excel (.xls), CSV, Markdown, or JSON file with zero server uploads.",
  },
  {
    q: "Are my bank statements, invoices, or receipts private?",
    a: "Completely private. Your image never leaves your device's browser memory—ideal for financial statements, client invoices, and confidential spreadsheets.",
  },
  {
    q: "Which languages are supported for Image to Excel OCR?",
    a: "13 languages are supported out of the box—including English, Spanish, French, German, Portuguese, Italian, Arabic, Hindi, Urdu, Indonesian, Vietnamese, Simplified Chinese, and Japanese.",
  },
];

interface OcrWord {
  text?: string;
  bbox?: { x0: number; x1: number };
}

interface OcrLine {
  text?: string;
  words?: OcrWord[];
}

interface OcrBlock {
  paragraphs?: Array<{ lines?: OcrLine[] }>;
}

interface CachedOcrPayload {
  lines?: OcrLine[];
  blocks?: OcrBlock[];
  text?: string;
  confidence?: number;
}

function sanitizeFormulaCell(s: string): string {
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function parseNumericValue(raw: string): number | null {
  const cleaned = raw.trim().replace(/^[$€£¥₹]\s*/, "").replace(/,/g, "");
  if (!cleaned || !/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSpreadsheetML(grid: string[][]): string {
  const maxCols = Math.max(1, ...grid.map((r) => r.length));
  const xmlRows = grid
    .map((row, rowIdx) => {
      const cells = Array.from({ length: maxCols }, (_, cIdx) => {
        const raw = (row[cIdx] ?? "").trim();
        const num = rowIdx > 0 ? parseNumericValue(raw) : null;
        if (num !== null) {
          return `<Cell><Data ss:Type="Number">${num}</Data></Cell>`;
        }
        const styleAttr = rowIdx === 0 ? ' ss:StyleID="hdr"' : "";
        return `<Cell${styleAttr}><Data ss:Type="String">${escapeXml(sanitizeFormulaCell(raw))}</Data></Cell>`;
      }).join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="hdr"><Font ss:Bold="1"/></Style>
  </Styles>
  <Worksheet ss:Name="ExtractedTable">
    <Table>
      ${xmlRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

function buildCsv(grid: string[][]): string {
  const esc = (v: string) => {
    const s = sanitizeFormulaCell(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + grid.map((r) => r.map(esc).join(",")).join("\r\n");
}

function buildMarkdownTable(grid: string[][]): string {
  if (!grid.length) return "";
  const maxCols = Math.max(1, ...grid.map((r) => r.length));
  const padRow = (r: string[]) =>
    Array.from({ length: maxCols }, (_, i) => (r[i] ?? "").replace(/\|/g, "\\|").trim());
  const header = padRow(grid[0]);
  const sep = header.map(() => "---");
  const body = grid.slice(1).map(padRow);
  return [
    `| ${header.join(" | ")} |`,
    `| ${sep.join(" | ")} |`,
    ...body.map((r) => `| ${r.join(" | ")} |`),
  ].join("\n");
}

function parseOcrToTable(data: CachedOcrPayload | null, gapMultiplier: number): string[][] {
  if (!data) return [];
  const rows: string[][] = [];

  const collectedLines: OcrLine[] = [];
  if (Array.isArray(data.lines) && data.lines.length > 0) {
    collectedLines.push(...data.lines);
  } else if (Array.isArray(data.blocks)) {
    for (const blk of data.blocks) {
      for (const para of blk.paragraphs || []) {
        for (const ln of para.lines || []) {
          collectedLines.push(ln);
        }
      }
    }
  }

  if (collectedLines.length > 0) {
    for (const line of collectedLines) {
      const words = (line.words || []).filter((w) => (w.text || "").trim().length > 0);
      if (!words.length) continue;
      const cells: string[] = [];
      let current = words[0].text?.trim() || "";
      let prevEnd = words[0].bbox?.x1 ?? 0;

      for (let i = 1; i < words.length; i++) {
        const w = words[i];
        const wText = (w.text || "").trim();
        const x0 = w.bbox?.x0 ?? prevEnd;
        const x1 = w.bbox?.x1 ?? x0 + 10;
        const charWidth = Math.max(6, (x1 - x0) / Math.max(1, wText.length));
        const gap = x0 - prevEnd;
        if (gap > charWidth * gapMultiplier) {
          cells.push(current);
          current = wText;
        } else {
          current += " " + wText;
        }
        prevEnd = x1;
      }
      if (current) cells.push(current);
      if (cells.length) rows.push(cells);
    }
  }

  if (!rows.length && data.text) {
    for (const rawLine of data.text.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(/\t+|\s{2,}|\|/).map((p) => p.trim()).filter(Boolean);
      rows.push(parts.length ? parts : [trimmed]);
    }
  }

  if (!rows.length) return [];
  const maxCols = Math.max(...rows.map((r) => r.length));
  return rows.map((r) => [...r, ...Array(Math.max(0, maxCols - r.length)).fill("")]);
}

async function preprocessImage(file: File, highContrast: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const scale = img.width < 1200 ? Math.min(2, 1400 / Math.max(1, img.width)) : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        if (highContrast) {
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const boosted = gray > 165 ? 255 : gray < 95 ? 0 : gray;
            d[i] = d[i + 1] = d[i + 2] = boosted;
          }
          ctx.putImageData(imgData, 0, 0);
        }
        const out = canvas.toDataURL("image/png");
        URL.revokeObjectURL(url);
        resolve(out);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image file"));
    };
    img.src = url;
  });
}

export default function ImageToExcelClient() {
  useTrackTool("image-to-excel", "image");

  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [fileName, setFileName] = useState<string>("extracted-table");
  const [lang, setLang] = useState<string>("eng");
  const [highContrast, setHighContrast] = useState<boolean>(true);
  const [gapSensitivity, setGapSensitivity] = useState<number>(2.2);
  const [cachedOcr, setCachedOcr] = useState<CachedOcrPayload | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [grid, setGrid] = useState<string[][]>(SAMPLE_ROWS);
  const [showRawText, setShowRawText] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [status, setStatus] = useState<string>("");
  const [progress, setProgress] = useState<number>(0);
  const [processing, setProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [copiedMode, setCopiedMode] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewRef = useRef<string>("");
  const processingRef = useRef<boolean>(false);

  // Revoke objectURL cleanly on unmount
  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  const runOcr = useCallback(
    async (file: File) => {
      if (processingRef.current) return;
      processingRef.current = true;
      setLastFile(file);
      setError("");
      setProcessing(true);
      setProgress(5);
      setStatus("Preparing image locally...");
      setFileName(file.name.replace(/\.[^.]+$/, "") || "extracted-table");

      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      const localObjUrl = URL.createObjectURL(file);
      previewRef.current = localObjUrl;
      setPreviewUrl(localObjUrl);

      try {
        const dataUrl = await preprocessImage(file, highContrast);
        setStatus(`Loading Tesseract WASM (${lang})...`);
        const { createWorker } = await import("tesseract.js");
        // @ts-ignore - Dynamic import signature across tesseract.js versions
        const worker = await createWorker(lang, 1, {
          logger: (m: { status?: string; progress?: number }) => {
            if (m.status) setStatus(m.status);
            if (typeof m.progress === "number") setProgress(Math.round(m.progress * 100));
          },
        });
        const result = await worker.recognize(dataUrl);
        await worker.terminate();

        const payload = (result?.data || null) as CachedOcrPayload | null;
        setCachedOcr(payload);
        setConfidence(typeof payload?.confidence === "number" ? Math.round(payload.confidence) : null);

        const extracted = parseOcrToTable(payload, gapSensitivity);
        if (!extracted.length) {
          setError("No readable table text detected. Try a sharper screenshot or toggle High-Contrast Preprocessing.");
        } else {
          setGrid(extracted);
        }
        setStatus("Done");
        setProgress(100);
      } catch (e) {
        setError(e instanceof Error ? e.message : "OCR processing failed");
      } finally {
        processingRef.current = false;
        setProcessing(false);
      }
    },
    [highContrast, lang, gapSensitivity]
  );

  // Global Ctrl+V / Cmd+V screenshot paste support
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const blob = items[i].getAsFile();
          if (blob) {
            e.preventDefault();
            runOcr(new File([blob], "pasted-screenshot.png", { type: blob.type }));
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [runOcr]);

  // Live column re-clustering when user adjusts Column Split Sensitivity slider (zero re-OCR wait!)
  const handleSensitivityChange = (val: number) => {
    setGapSensitivity(val);
    if (cachedOcr) {
      const reParsed = parseOcrToTable(cachedOcr, val);
      if (reParsed.length) setGrid(reParsed);
    }
  };

  // Auto-Sum numeric columns (excluding header row)
  const columnSums = useMemo(() => {
    if (grid.length < 2) return [] as (number | null)[];
    const maxCols = Math.max(0, ...grid.map((r) => r.length));
    return Array.from({ length: maxCols }, (_, cIdx) => {
      let sum = 0;
      let count = 0;
      for (let rIdx = 1; rIdx < grid.length; rIdx++) {
        const n = parseNumericValue(grid[rIdx]?.[cIdx] ?? "");
        if (n !== null) {
          sum += n;
          count++;
        }
      }
      return count >= 2 ? Math.round(sum * 100) / 100 : null;
    });
  }, [grid]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) runOcr(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      runOcr(file);
    }
  };

  const updateCell = (rIdx: number, cIdx: number, val: string) => {
    setGrid((prev) =>
      prev.map((row, r) => (r === rIdx ? row.map((cell, c) => (c === cIdx ? val : cell)) : row))
    );
  };

  const addRow = () => {
    const cols = Math.max(1, grid[0]?.length || 3);
    setGrid((prev) => [...prev, Array(cols).fill("")]);
  };

  const deleteRow = (rIdx: number) => {
    setGrid((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== rIdx) : prev));
  };

  const addColumn = () => {
    setGrid((prev) => prev.map((row, idx) => [...row, idx === 0 ? `Col ${row.length + 1}` : ""]));
  };

  const deleteColumn = (cIdx: number) => {
    setGrid((prev) => {
      if ((prev[0]?.length || 0) <= 1) return prev;
      return prev.map((row) => row.filter((_, i) => i !== cIdx));
    });
  };

  const cleanEmptyRows = () => {
    setGrid((prev) => {
      const filtered = prev.filter((row) => row.some((c) => c.trim().length > 0));
      return filtered.length ? filtered : prev;
    });
  };

  const transposeGrid = () => {
    if (!grid.length) return;
    const maxCols = Math.max(...grid.map((r) => r.length));
    const next = Array.from({ length: maxCols }, (_, c) =>
      grid.map((row) => row[c] ?? "")
    );
    setGrid(next);
  };

  const downloadBlob = (content: string, mime: string, ext: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadExcel = () => {
    if (!grid.length) return;
    downloadBlob(buildSpreadsheetML(grid), "application/vnd.ms-excel;charset=utf-8", "xls");
  };

  const downloadCsv = () => {
    if (!grid.length) return;
    downloadBlob(buildCsv(grid), "text/csv;charset=utf-8", "csv");
  };

  const downloadJson = () => {
    if (grid.length < 2) return;
    const headers = grid[0].map((h, i) => h.trim() || `col_${i + 1}`);
    const objs = grid.slice(1).map((row) => {
      const obj: Record<string, string | number> = {};
      headers.forEach((h, i) => {
        const raw = (row[i] ?? "").trim();
        const num = parseNumericValue(raw);
        obj[h] = num !== null ? num : raw;
      });
      return obj;
    });
    downloadBlob(JSON.stringify(objs, null, 2), "application/json;charset=utf-8", "json");
  };

  const copyText = async (text: string, modeKey: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(modeKey);
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const copyForSheets = () => {
    const tsv = grid
      .map((row) => row.map((c) => sanitizeFormulaCell(c).replace(/[\t\r\n]+/g, " ")).join("\t"))
      .join("\n");
    copyText(tsv, "sheets");
  };

  const copyMarkdown = () => {
    copyText(buildMarkdownTable(grid), "md");
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white">
      {/* Official Tool Navbar */}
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

      <main className="max-w-6xl mx-auto px-4 py-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-gray-500 mb-6">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span>›</span>
          <Link href="/tools" className="hover:text-white transition-colors">Tools</Link>
          <span>›</span>
          <Link href="/categories/image" className="hover:text-white transition-colors">Image Tools</Link>
          <span>›</span>
          <span className="text-gray-300">Image to Excel Converter</span>
        </nav>

        {/* Section 1: Hero */}
        <div className="mb-8">
          <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full bg-[#6C3AFF]/15 border border-[#6C3AFF]/30 text-xs text-[#00D4FF] font-semibold mb-3">
            13-Language WASM OCR · Ctrl+V Screenshot Paste · 100% Browser-Local
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Image to Excel Converter (PNG / JPG Table OCR)
          </h1>
          <p className="text-gray-400 mt-2 max-w-2xl">
            Drop an image or press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-gray-200 text-xs font-mono">Ctrl+V</kbd> to paste any screenshot table directly into an editable spreadsheet with live column tuning, auto-sum totals, and 1-click Excel, CSV, Google Sheets, Markdown, or JSON export.
          </p>
        </div>

        {/* Section 2: Interactive Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <div className="lg:col-span-4 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                isDragging
                  ? "border-[#00D4FF] bg-[#00D4FF]/10"
                  : "border-white/15 hover:border-[#6C3AFF] bg-[#0A0A14]/60"
              }`}
            >
              <div className="text-3xl mb-2">📊</div>
              <div className="text-sm font-bold text-white">Drop, Upload, or Ctrl+V Paste</div>
              <p className="text-xs text-gray-400 mt-1">PNG, JPG, WebP screenshots, receipts &amp; invoices</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                OCR Language (13 Supported)
              </label>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#6C3AFF]"
              >
                {OCR_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-[#0A0A14] border border-white/5 rounded-xl p-3 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-gray-300 font-semibold">Column Split Sensitivity</span>
                <span className="font-mono text-[#00D4FF]">{gapSensitivity.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={1.2}
                max={4.0}
                step={0.1}
                value={gapSensitivity}
                onChange={(e) => handleSensitivityChange(parseFloat(e.target.value))}
                className="w-full accent-[#6C3AFF]"
              />
              <div className="flex justify-between text-[10px] text-gray-500">
                <span>Tighter (more cols)</span>
                <span>Wider (fewer cols)</span>
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 text-xs text-gray-300 bg-[#0A0A14] border border-white/5 rounded-xl px-3.5 py-2.5 cursor-pointer">
              <span>High-Contrast OCR Preprocessing</span>
              <input
                type="checkbox"
                checked={highContrast}
                onChange={(e) => setHighContrast(e.target.checked)}
                className="accent-[#6C3AFF]"
              />
            </label>

            {processing && (
              <div className="bg-[#0A0A14] border border-[#6C3AFF]/30 rounded-xl p-3 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#00D4FF] font-semibold truncate">{status || "Scanning..."}</span>
                  <span className="text-gray-400 font-mono">{progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div className="h-full bg-[#6C3AFF] transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {error}
              </div>
            )}

            {previewUrl && (
              <div className="bg-[#0A0A14] border border-white/5 rounded-xl p-2">
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="text-[11px] text-gray-500 uppercase font-bold">Source Image</span>
                  {confidence !== null && (
                    <span className="text-[11px] font-bold text-emerald-400">{confidence}% OCR confidence</span>
                  )}
                </div>
                <img src={previewUrl} alt="Uploaded table preview" className="w-full max-h-52 object-contain rounded-lg" />
              </div>
            )}

            {lastFile && (
              <button
                type="button"
                disabled={processing}
                onClick={() => runOcr(lastFile)}
                className="w-full py-2 rounded-xl bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 hover:bg-[#6C3AFF]/30 disabled:opacity-40 text-xs font-bold text-[#00D4FF] transition-colors"
              >
                {processing ? "Scanning..." : `Re-Run OCR (${lang})`}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (previewRef.current) {
                  URL.revokeObjectURL(previewRef.current);
                  previewRef.current = "";
                }
                setLastFile(null);
                setPreviewUrl("");
                setCachedOcr(null);
                setConfidence(null);
                setGrid(SAMPLE_ROWS);
                setError("");
              }}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-300 transition-colors"
            >
              Load Sample Table
            </button>
          </div>

          {/* Right Editable Spreadsheet Grid & Multi-Format Export */}
          <div className="lg:col-span-8 bg-[#13131F] border border-white/10 rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Editable Table
                </span>
                <span className="text-xs text-gray-500">
                  ({grid.length} rows × {grid[0]?.length || 0} cols)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={addRow} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-gray-300">+ Row</button>
                <button type="button" onClick={addColumn} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-gray-300">+ Col</button>
                <button type="button" onClick={cleanEmptyRows} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-gray-300">Trim Empty</button>
                <button type="button" onClick={transposeGrid} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-gray-300">⇄ Transpose</button>
                {cachedOcr?.text && (
                  <button
                    type="button"
                    onClick={() => setShowRawText((v) => !v)}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-[#00D4FF]"
                  >
                    {showRawText ? "Grid View" : "Raw OCR"}
                  </button>
                )}
              </div>
            </div>

            {/* Export Bar */}
            <div className="flex flex-wrap items-center gap-2 mb-4 pb-3 border-b border-white/5">
              <button
                type="button"
                onClick={downloadExcel}
                disabled={!grid.length}
                className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2AEF] disabled:opacity-40 text-xs font-bold"
              >
                Excel (.xls)
              </button>
              <button
                type="button"
                onClick={downloadCsv}
                disabled={!grid.length}
                className="px-3.5 py-1.5 rounded-lg bg-[#00D4FF]/15 border border-[#00D4FF]/30 text-[#00D4FF] hover:bg-[#00D4FF]/25 disabled:opacity-40 text-xs font-bold"
              >
                CSV (.csv)
              </button>
              <button
                type="button"
                onClick={copyForSheets}
                disabled={!grid.length}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold"
              >
                {copiedMode === "sheets" ? "Copied!" : "Copy for Sheets"}
              </button>
              <button
                type="button"
                onClick={copyMarkdown}
                disabled={!grid.length}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold"
              >
                {copiedMode === "md" ? "Copied MD!" : "Copy Markdown"}
              </button>
              <button
                type="button"
                onClick={downloadJson}
                disabled={grid.length < 2}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold"
              >
                JSON
              </button>
            </div>

            {showRawText && cachedOcr?.text ? (
              <textarea
                readOnly
                value={cachedOcr.text}
                rows={12}
                className="w-full bg-[#0A0A14] border border-white/10 rounded-xl p-3.5 text-xs font-mono text-gray-300"
              />
            ) : (
              <div className="overflow-auto max-h-[400px] border border-white/10 rounded-xl bg-[#0A0A14]">
                <table className="w-full text-left text-xs border-collapse">
                  <tbody>
                    {grid.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? "bg-[#1A1A2E]" : "border-t border-white/5"}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="p-1 border-r border-white/5 min-w-[110px]">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={cell}
                                onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                                className={`w-full bg-transparent px-2 py-1.5 rounded focus:outline-none focus:bg-white/5 ${
                                  rIdx === 0 ? "font-bold text-white" : "text-gray-300 font-mono"
                                }`}
                              />
                              {rIdx === 0 && (grid[0]?.length || 0) > 1 && (
                                <button
                                  type="button"
                                  onClick={() => deleteColumn(cIdx)}
                                  title="Delete column"
                                  className="text-gray-600 hover:text-red-400 px-1 text-xs"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                          </td>
                        ))}
                        <td className="px-1.5 text-center w-7">
                          {grid.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deleteRow(rIdx)}
                              title="Delete row"
                              className="text-gray-600 hover:text-red-400 text-xs"
                            >
                              ×
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {columnSums.some((s) => s !== null) && (
                      <tr className="border-t border-[#6C3AFF]/40 bg-[#6C3AFF]/10">
                        {columnSums.map((sum, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 font-mono text-[11px] font-bold text-[#00D4FF] border-r border-white/5">
                            {sum !== null ? `Σ ${sum.toLocaleString()}` : cIdx === 0 ? "Auto-Sum" : ""}
                          </td>
                        ))}
                        <td />
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-[11px] text-gray-500 mt-3">
              Tip: Use <strong>Column Split Sensitivity</strong> on the left to re-align columns instantly without re-running OCR. All exports include CSV/Excel formula injection protection.
            </p>
          </div>
        </div>

        {/* Section 3: AdSlot */}
        <div className="mt-10">
          <AdSlot slot="1704266115" variant="display" />
        </div>

        {/* Section 4: How to Use This Tool (4 Quick Steps) */}
        <section className="mt-12 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { n: "1", t: "Drop or Ctrl+V Paste", d: "Drag a PNG/JPG/WebP image or press Ctrl+V directly after taking a screenshot." },
              { n: "2", t: "Run 13-Language OCR", d: "Tesseract.js WASM scans pixels locally in your browser with zero server uploads." },
              { n: "3", t: "Tune Columns & Edit", d: "Slide Column Split Sensitivity, edit any cell inline, trim empty rows, or transpose." },
              { n: "4", t: "Export Anywhere", d: "Download typed Excel (.xls), CSV, JSON, or copy straight to Google Sheets & Markdown." },
            ].map((s) => (
              <div key={s.n} className="bg-[#0A0A14] border border-white/5 rounded-xl p-4">
                <div className="w-7 h-7 rounded-lg bg-[#6C3AFF]/20 text-[#00D4FF] font-black text-xs flex items-center justify-center mb-2.5">{s.n}</div>
                <div className="text-sm font-bold text-white mb-1">{s.t}</div>
                <p className="text-xs text-gray-400 leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Competitor Comparison Table (High-CTR AI Overview Magnet) */}
        <section className="mt-10 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-3">PursTech vs. Cloud Image-to-Excel Converters (2026 Comparison)</h2>
          <p className="text-xs sm:text-sm text-gray-400 mb-4">
            Why developers, accountants, and analysts choose browser-local table OCR over cloud upload tools:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-gray-300">
                  <th className="py-2.5 pr-4 font-semibold">Feature</th>
                  <th className="py-2.5 pr-4 font-semibold text-[#00D4FF]">PursTech Image to Excel</th>
                  <th className="py-2.5 pr-4 font-semibold">Typical Cloud OCR Tools</th>
                  <th className="py-2.5 font-semibold">Manual Re-Typing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-400">
                <tr><td className="py-2.5 pr-4 text-white font-semibold">File Privacy</td><td className="py-2.5 pr-4 text-emerald-400 font-semibold">100% Local (Zero uploads)</td><td className="py-2.5 pr-4">Uploaded to third-party servers</td><td className="py-2.5">Local</td></tr>
                <tr><td className="py-2.5 pr-4 text-white font-semibold">Ctrl+V Screenshot Paste</td><td className="py-2.5 pr-4 text-emerald-400 font-semibold">Instant (1-keystroke)</td><td className="py-2.5 pr-4">Rarely supported</td><td className="py-2.5">N/A</td></tr>
                <tr><td className="py-2.5 pr-4 text-white font-semibold">Live Column Tuning &amp; Auto-Sum</td><td className="py-2.5 pr-4 text-emerald-400 font-semibold">Yes (instant, no re-OCR)</td><td className="py-2.5 pr-4">Static download only</td><td className="py-2.5">Manual formulas</td></tr>
                <tr><td className="py-2.5 pr-4 text-white font-semibold">Daily Limits &amp; Paywall</td><td className="py-2.5 pr-4 text-emerald-400 font-semibold">Unlimited · $0 Forever</td><td className="py-2.5 pr-4">2–3 files/day, $9–$29/mo Pro</td><td className="py-2.5">Slow (10–30 min/table)</td></tr>
                <tr><td className="py-2.5 pr-4 text-white font-semibold">Export Formats</td><td className="py-2.5 pr-4 text-emerald-400 font-semibold">Excel, CSV, Sheets, Markdown, JSON</td><td className="py-2.5 pr-4">XLSX / CSV only</td><td className="py-2.5">Single app</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 6: Mini Editorial Guide */}
        <section className="mt-10 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-3">Why Browser-Local Image to Excel OCR Matters for Financial Privacy</h2>
          <p className="text-sm text-gray-400 leading-relaxed mb-3">
            Most free online PNG-to-Excel converters upload your screenshots, bank statements, and client invoices to remote cloud servers before running OCR. PursTech runs the open-source <strong>Tesseract.js WebAssembly</strong> engine strictly inside your browser—upscaling small text on an offscreen HTML5 Canvas, applying optional contrast thresholding, and clustering horizontal word bounding boxes into editable spreadsheet columns locally.
          </p>
          <p className="text-sm text-gray-400 leading-relaxed">
            With live <strong>Column Split Sensitivity</strong> tuning, inline cell editing, automatic <strong>Σ column totals</strong>, and 1-click export to formula-safe Excel (<code>.xls</code>), CSV, Google Sheets, Markdown, and JSON, you can turn any table screenshot into clean structured data in seconds without ever exposing sensitive numbers to a remote server.
          </p>
        </section>

        {/* Section 7: FAQs */}
        <section className="mt-12">
          <h2 className="text-xl font-bold mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((item) => (
              <details key={item.q} className="bg-[#13131F] border border-white/5 rounded-xl p-4">
                <summary className="font-semibold text-sm cursor-pointer">{item.q}</summary>
                <p className="text-sm text-gray-400 mt-2 leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Section 8: Related Tools & Related Guides */}
        <section className="mt-12">
          <h2 className="text-lg font-bold mb-4">Related Free Tools</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {RELATED_TOOLS.map((t) => (
              <Link
                key={t.slug}
                href={`/tools/${t.slug}`}
                className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-xl p-3 text-center transition-all"
              >
                <div className="text-2xl mb-1">{t.icon}</div>
                <div className="text-xs font-semibold text-gray-200">{t.name}</div>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-lg font-bold mb-4">Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              href="/blog/best-free-json-csv-yaml-xml-converters"
              className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors">
                  6 Best Free JSON, CSV, YAML &amp; XML Converters (100% Local)
                </div>
              </div>
              <span className="text-gray-500 group-hover:text-[#6C3AFF]">→</span>
            </Link>
            <Link
              href="/blog/how-to-compress-images-without-losing-quality"
              className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">Image Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors">
                  How to Compress Images Without Losing Quality (2026 Benchmarks)
                </div>
              </div>
              <span className="text-gray-500 group-hover:text-[#6C3AFF]">→</span>
            </Link>
          </div>
        </section>

        {/* Section 9: Editorial E-E-A-T & Full Unified Footer */}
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

      <footer className="border-t border-white/5 mt-16 py-10 text-center bg-[#0A0A14] w-full">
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
