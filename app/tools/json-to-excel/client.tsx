"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import AdSlot from "@/components/AdSlot";
import { useTrackTool } from "@/hooks/useTrackTool";

const SAMPLE_JSON = JSON.stringify(
  [
    {
      id: 101,
      name: "Amina Khan",
      role: "Frontend Engineer",
      location: { city: "Karachi", country: "Pakistan" },
      metrics: { commits: 48, score: 96.5 },
    },
    {
      id: 102,
      name: "Daniel Lee",
      role: "SEO Strategist",
      location: { city: "Austin", country: "USA" },
      metrics: { commits: 19, score: 92.0 },
    },
    {
      id: 103,
      name: "Sofia Rossi",
      role: "Data Analyst",
      location: { city: "Milan", country: "Italy" },
      metrics: { commits: 31, score: 94.8 },
    },
  ],
  null,
  2
);

const RELATED_TOOLS = [
  { icon: "🔀", name: "Data Format Converter", slug: "data-converter" },
  { icon: "{ }", name: "JSON Formatter", slug: "json-formatter" },
  { icon: "🔍", name: "Diff Checker", slug: "diff-checker" },
  { icon: "🔢", name: "Hex ↔ Text Converter", slug: "hex-text-converter" },
  { icon: "📝", name: "Word Counter", slug: "word-counter" },
];

const FAQS = [
  {
    q: "How does nested JSON flattening work?",
    a: "Nested objects are automatically flattened into dot-notation spreadsheet columns (for example, location.city and metrics.score) so every key becomes a clean column in Excel or Google Sheets.",
  },
  {
    q: "Does the exported Excel file open in Microsoft Excel and Google Sheets?",
    a: "Yes. We generate a standards-compliant Excel SpreadsheetML (.xls) workbook with typed numeric/string cells and bold headers, plus an RFC 4180 UTF-8 CSV option.",
  },
  {
    q: "Is my JSON data uploaded to any server?",
    a: "Never. All JSON parsing, flattening, table rendering, and Excel/CSV file generation happen 100% locally in your browser RAM.",
  },
];

function flattenObject(obj: unknown, prefix = "", out: Record<string, string | number | boolean> = {}): Record<string, string | number | boolean> {
  if (obj === null || obj === undefined) {
    if (prefix) out[prefix] = "";
    return out;
  }
  if (typeof obj !== "object") {
    out[prefix || "value"] = obj as string | number | boolean;
    return out;
  }
  if (Array.isArray(obj)) {
    const isPrimitiveArray = obj.every((v) => v === null || typeof v !== "object");
    out[prefix || "items"] = isPrimitiveArray ? obj.join(", ") : JSON.stringify(obj);
    return out;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      flattenObject(v, nextKey, out);
    } else if (Array.isArray(v)) {
      const prim = v.every((x) => x === null || typeof x !== "object");
      out[nextKey] = prim ? v.join(", ") : JSON.stringify(v);
    } else {
      out[nextKey] = v === null || v === undefined ? "" : (v as string | number | boolean);
    }
  }
  return out;
}

function sanitizeFormulaCell(s: string): string {
  // Neutralize Excel/Sheets CSV formula injection (=, +, -, @, tab, CR)
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSpreadsheetML(headers: string[], rows: Record<string, string | number | boolean>[]): string {
  const headerCells = headers
    .map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join("");
  const dataRows = rows
    .map((r) => {
      const cells = headers
        .map((h) => {
          const v = r[h];
          if (typeof v === "number" && Number.isFinite(v)) {
            return `<Cell><Data ss:Type="Number">${v}</Data></Cell>`;
          }
          return `<Cell><Data ss:Type="String">${escapeXml(sanitizeFormulaCell(String(v ?? "")))}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="hdr"><Font ss:Bold="1"/></Style>
  </Styles>
  <Worksheet ss:Name="Sheet1">
    <Table>
      <Row>${headerCells}</Row>
      ${dataRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

function buildCsv(headers: string[], rows: Record<string, string | number | boolean>[]): string {
  const esc = (v: unknown) => {
    const s = sanitizeFormulaCell(String(v ?? ""));
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(esc).join(",")];
  for (const r of rows) {
    lines.push(headers.map((h) => esc(r[h] ?? "")).join(","));
  }
  return "\uFEFF" + lines.join("\r\n");
}

export default function JsonToExcelClient() {
  useTrackTool("json-to-excel", "dev");

  const [rawJson, setRawJson] = useState(SAMPLE_JSON);
  const [fileName, setFileName] = useState("purstech-export");
  const [copiedTsv, setCopiedTsv] = useState(false);

  const parsed = useMemo(() => {
    if (!rawJson.trim()) {
      return { headers: [] as string[], rows: [] as Record<string, string | number | boolean>[], error: null as string | null };
    }
    try {
      const data = JSON.parse(rawJson);
      const arr = Array.isArray(data)
        ? data
        : typeof data === "object" && data !== null
        ? (() => {
            // Auto-unwrap single top-level array property like { "items": [...] }
            const values = Object.values(data as Record<string, unknown>);
            if (values.length === 1 && Array.isArray(values[0])) return values[0];
            return [data];
          })()
        : [{ value: data }];

      const flatRows = arr.map((item) => flattenObject(item));
      const headerSet = new Set<string>();
      for (const r of flatRows) {
        Object.keys(r).forEach((k) => headerSet.add(k));
      }
      return { headers: Array.from(headerSet), rows: flatRows, error: null };
    } catch (e) {
      return { headers: [], rows: [], error: e instanceof Error ? e.message : "Invalid JSON" };
    }
  }, [rawJson]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name.replace(/\.json$/i, "") || "purstech-export");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setRawJson(reader.result);
    };
    reader.readAsText(file);
  };

  const downloadExcel = () => {
    if (!parsed.headers.length) return;
    const xml = buildSpreadsheetML(parsed.headers, parsed.rows);
    const blob = new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName || "export"}.xls`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyForSheets = async () => {
    if (!parsed.headers.length) return;
    const clean = (v: unknown) => sanitizeFormulaCell(String(v ?? "")).replace(/[\t\r\n]+/g, " ");
    const tsv = [
      parsed.headers.map(clean).join("\t"),
      ...parsed.rows.map((r) => parsed.headers.map((h) => clean(r[h] ?? "")).join("\t")),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const downloadCsv = () => {
    if (!parsed.headers.length) return;
    const csv = buildCsv(parsed.headers, parsed.rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white">
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full print:hidden">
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
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-gray-500 mb-6 print:hidden">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span>›</span>
          <Link href="/tools" className="hover:text-white transition-colors">Tools</Link>
          <span>›</span>
          <Link href="/categories/dev" className="hover:text-white transition-colors">Dev Tools</Link>
          <span>›</span>
          <span className="text-gray-300">JSON to Excel Converter</span>
        </nav>

        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C3AFF]/15 border border-[#6C3AFF]/30 text-xs text-[#00D4FF] font-semibold mb-3">
            Nested JSON Flattener · 100% Browser RAM (Zero Uploads)
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            JSON to Excel &amp; CSV Converter
          </h1>
          <p className="text-gray-400 mt-2 max-w-2xl">
            Paste any JSON array or nested API response (or upload a <code>.json</code> file) to preview a flattened spreadsheet table and download directly as Excel (<code>.xls</code>) or UTF-8 <code>.csv</code>.
          </p>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3.5 py-2 rounded-xl bg-[#13131F] border border-white/10 hover:border-white/25 text-xs font-semibold cursor-pointer">
              Upload .json File
              <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => setRawJson(SAMPLE_JSON)}
              className="px-3.5 py-2 rounded-xl bg-[#13131F] border border-white/10 hover:border-white/25 text-xs font-semibold text-gray-300"
            >
              Load Sample
            </button>
            <button
              type="button"
              onClick={() => setRawJson("")}
              className="px-3.5 py-2 rounded-xl bg-[#13131F] border border-white/10 hover:border-white/25 text-xs font-semibold text-gray-400"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadExcel}
              disabled={!parsed.headers.length}
              className="px-4 py-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2AEF] disabled:opacity-40 text-xs font-bold transition-colors"
            >
              Download Excel (.xls)
            </button>
            <button
              type="button"
              onClick={downloadCsv}
              disabled={!parsed.headers.length}
              className="px-4 py-2 rounded-xl bg-[#00D4FF]/15 border border-[#00D4FF]/30 text-[#00D4FF] hover:bg-[#00D4FF]/25 disabled:opacity-40 text-xs font-bold transition-colors"
            >
              Download CSV (.csv)
            </button>
            <button
              type="button"
              onClick={copyForSheets}
              disabled={!parsed.headers.length}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold transition-colors"
            >
              {copiedTsv ? "Copied for Sheets!" : "Copy for Google Sheets"}
            </button>
          </div>
        </div>

        {/* Input + Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Input JSON</span>
              <span className="text-xs text-gray-500">
                {parsed.rows.length} rows · {parsed.headers.length} columns
              </span>
            </div>
            <textarea
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              rows={13}
              placeholder='[{"id": 1, "name": "Alice"}]'
              className="w-full bg-[#0A0A14] border border-white/10 rounded-xl p-3.5 text-xs font-mono text-gray-100 focus:outline-none focus:border-[#6C3AFF] resize-y"
            />
          </div>

          <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Live Spreadsheet Preview
              </span>
              {parsed.rows.length > 50 && (
                <span className="text-[11px] text-gray-500">Showing first 50 of {parsed.rows.length} rows</span>
              )}
            </div>
            {parsed.error ? (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 font-mono">
                JSON Parse Error: {parsed.error}
              </div>
            ) : parsed.headers.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-gray-500 py-12">
                Paste valid JSON to preview rows and columns
              </div>
            ) : (
              <div className="overflow-auto max-h-[320px] border border-white/10 rounded-xl bg-[#0A0A14]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-[#1A1A2E] text-gray-200">
                    <tr>
                      {parsed.headers.map((h) => (
                        <th key={h} className="px-3 py-2 font-bold border-b border-white/10 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-gray-300">
                    {parsed.rows.slice(0, 50).map((row, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.03]">
                        {parsed.headers.map((h) => (
                          <td key={h} className="px-3 py-2 whitespace-nowrap font-mono">
                            {String(row[h] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="mt-10">
          <AdSlot slot="1704266115" variant="display" />
        </div>

        {/* Section 4: How to Use This Tool (4 Quick Steps) */}
        <section className="mt-12 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { n: "1", t: "Paste or Upload JSON", d: "Paste any JSON array, single object, or wrapped API response—or upload a local .json file." },
              { n: "2", t: "Auto-Flatten Nested Keys", d: "Nested objects automatically expand into dot-notation columns like location.city and metrics.score." },
              { n: "3", t: "Verify Live Table", d: "Inspect exact row counts, column headers, and flattened values in the scrollable preview." },
              { n: "4", t: "Export or Paste to Sheets", d: "Download Excel (.xls), UTF-8 CSV (.csv), or click Copy for Google Sheets for instant pasting." },
            ].map((s) => (
              <div key={s.n} className="bg-[#0A0A14] border border-white/5 rounded-xl p-4">
                <div className="w-7 h-7 rounded-lg bg-[#6C3AFF]/20 text-[#00D4FF] font-black text-xs flex items-center justify-center mb-2.5">{s.n}</div>
                <div className="text-sm font-bold text-white mb-1">{s.t}</div>
                <p className="text-xs text-gray-400 leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Export Format Comparison Table */}
        <section className="mt-10 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-3">Excel (.xls) vs. CSV vs. Google Sheets TSV Comparison</h2>
          <p className="text-xs sm:text-sm text-gray-400 mb-4">
            Pick the best export format based on where your team will analyze or share the data:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-gray-300">
                  <th className="py-2.5 pr-4 font-semibold">Export Option</th>
                  <th className="py-2.5 pr-4 font-semibold">Cell Types</th>
                  <th className="py-2.5 pr-4 font-semibold">Formula-Injection Guard</th>
                  <th className="py-2.5 font-semibold">Best For</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-400">
                <tr><td className="py-2.5 pr-4 text-emerald-400 font-semibold">Excel (.xls)</td><td className="py-2.5 pr-4">Typed Number + String + Bold Header</td><td className="py-2.5 pr-4">Active</td><td className="py-2.5">Opening directly in Microsoft Excel &amp; LibreOffice Calc</td></tr>
                <tr><td className="py-2.5 pr-4 text-sky-400 font-semibold">CSV (.csv UTF-8 BOM)</td><td className="py-2.5 pr-4">Plain text (RFC 4180)</td><td className="py-2.5 pr-4">Active</td><td className="py-2.5">Database imports, Python pandas, BI dashboards</td></tr>
                <tr><td className="py-2.5 pr-4 text-[#00D4FF] font-semibold">Copy for Google Sheets</td><td className="py-2.5 pr-4">Tab-separated (TSV)</td><td className="py-2.5 pr-4">Active</td><td className="py-2.5">1-click Ctrl+V paste into an open Google Sheet</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 6: Mini Editorial Guide */}
        <section className="mt-10 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-3">Converting Nested API Payloads Safely Without Uploading Data</h2>
          <p className="text-sm text-gray-400 leading-relaxed mb-3">
            Modern REST and GraphQL endpoints return hierarchical JSON—nested user profiles, billing addresses, and metadata objects—that standard spreadsheets cannot parse natively. Flattening nested keys into dot-notation columns (<code>user.address.city</code>) preserves every field while keeping one record per row.
          </p>
          <p className="text-sm text-gray-400 leading-relaxed">
            Because PursTech runs 100% inside browser RAM, sensitive Stripe exports, CRM customer lists, and Supabase dumps never leave your laptop. Every string cell is also screened against CSV/Excel formula injection (<code>=</code>, <code>+</code>, <code>-</code>, <code>@</code>) so untrusted user inputs cannot execute formulas when opened in Excel.
          </p>
        </section>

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
            href="/blog/best-free-json-formatter-tools"
            className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3"
          >
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
              <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors">
                Best Free JSON Formatter &amp; Validator Tools
              </div>
            </div>
            <span className="text-gray-500 group-hover:text-[#6C3AFF]">→</span>
          </Link>
          </div>
        </section>

        {/* Editorial E-E-A-T & Verification Attribution */}
        <div className="mt-10 bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400 print:hidden">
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

      <footer className="border-t border-white/5 mt-16 py-10 text-center bg-[#0A0A14] w-full print:hidden">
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
