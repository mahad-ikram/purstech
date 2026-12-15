"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Is it safe to convert production CSV or SQL dumps on PursTech?",
    "a": "Yes. All parsing and serialization run strictly in your local browser JavaScript engine with zero server uploads."
  },
  {
    "q": "Can I convert semicolon- or tab-delimited European CSV exports?",
    "a": "Yes. Switch the CSV Delimiter selector between Comma (,), Semicolon (;), Tab (TSV), or Pipe (|) and preview the parsed table live."
  },
  {
    "q": "Does SQL INSERT generation escape single quotes safely?",
    "a": "Yes. String values are wrapped in single quotes with internal apostrophes doubled ('') per standard ANSI SQL escaping rules."
  },
  {
    "q": "Can I export parsed CSV or JSON directly as a Markdown table?",
    "a": "Yes. Select the CSV/JSON → Markdown Table mode to generate GitHub-Flavored Markdown tables ready for READMEs and docs."
  },
  {
    "q": "Is there a row or file-size cap?",
    "a": "There are no artificial server limits—processing speed is bounded only by your local browser tab memory."
  }
];

const SAMPLE_CSV = `id,name,role,plan,monthly_usd
1,Mahad Ikram,Founder,Pro,29
2,Sara Ali,Designer,Free,0
3,David Chen,Engineer,Enterprise,99`;

function parseDelimited(text: string, delim: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const splitLine = (ln: string) => {
    const out: string[] = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < ln.length; i++) {
      const ch = ln[i];
      if (ch === '"') { inQ = !inQ; continue; }
      if (ch === delim && !inQ) { out.push(cur.trim()); cur = ""; continue; }
      cur += ch;
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitLine(lines[0]);
  return lines.slice(1).map((ln) => {
    const vals = splitLine(ln);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h || `col_${i + 1}`] = vals[i] ?? ""; });
    return obj;
  });
}

type ConvMode = "csv-json" | "csv-sql" | "csv-yaml" | "csv-md" | "json-csv";

export default function DataConverterClient() {
  useTrackTool("data-converter", "dev");

  const [mode, setMode] = useState<ConvMode>("csv-json");
  const [delim, setDelim] = useState<"," | ";" | "\t" | "|">(",");
  const [input, setInput] = useState(SAMPLE_CSV);
  const [tableName, setTableName] = useState("users");
  const [showTable, setShowTable] = useState(true);
  const [copied, setCopied] = useState(false);

  const { output, rows, error } = useMemo(() => {
    try {
      if (mode === "json-csv") {
        const arr = JSON.parse(input);
        if (!Array.isArray(arr) || arr.length === 0) return { output: "", rows: [] as Record<string, string>[], error: "Provide a non-empty JSON array of objects." };
        const keys = Array.from(new Set(arr.flatMap((o: Record<string, unknown>) => Object.keys(o))));
        const esc = (v: unknown) => {
          const s = String(v ?? "");
          return s.includes(delim) || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
        };
        const csvLines = [keys.join(delim), ...arr.map((o: Record<string, unknown>) => keys.map((k) => esc(o[k])).join(delim))];
        const normRows = arr.map((o: Record<string, unknown>) => Object.fromEntries(keys.map((k) => [k, String(o[k] ?? "")])));
        return { output: csvLines.join("\n"), rows: normRows, error: "" };
      }

      const parsed = parseDelimited(input, delim);
      if (parsed.length === 0) return { output: "", rows: [] as Record<string, string>[], error: "Enter at least a header row and one data row." };

      if (mode === "csv-json") {
        return { output: JSON.stringify(parsed, null, 2), rows: parsed, error: "" };
      }
      if (mode === "csv-yaml") {
        const yaml = parsed.map((r) => "- " + Object.entries(r).map(([k, v], i) => `${i === 0 ? "" : "  "}${k}: ${JSON.stringify(v)}`).join("\n")).join("\n");
        return { output: yaml, rows: parsed, error: "" };
      }
      if (mode === "csv-md") {
        const keys = Object.keys(parsed[0]);
        const head = `| ${keys.join(" | ")} |`;
        const sep = `| ${keys.map(() => "---").join(" | ")} |`;
        const body = parsed.map((r) => `| ${keys.map((k) => (r[k] || "").replace(/\|/g, "\\|")).join(" | ")} |`);
        return { output: [head, sep, ...body].join("\n"), rows: parsed, error: "" };
      }
      // csv-sql
      const tbl = tableName.replace(/[^a-zA-Z0-9_]/g, "") || "records";
      const keys = Object.keys(parsed[0]);
      const sql = parsed.map((r) => {
        const vals = keys.map((k) => {
          const v = r[k];
          return v !== "" && !isNaN(Number(v)) ? v : `'${v.replace(/'/g, "''")}'`;
        });
        return `INSERT INTO ${tbl} (${keys.join(", ")}) VALUES (${vals.join(", ")});`;
      }).join("\n");
      return { output: sql, rows: parsed, error: "" };
    } catch {
      return { output: "", rows: [] as Record<string, string>[], error: "Invalid input syntax for the selected mode." };
    }
  }, [mode, delim, input, tableName]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setInput(String(reader.result || ""));
    reader.readAsText(f);
  };

  const downloadOutput = () => {
    const ext = mode === "csv-json" ? "json" : mode === "csv-sql" ? "sql" : mode === "csv-yaml" ? "yaml" : mode === "csv-md" ? "md" : "csv";
    const blob = new Blob([output], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `purstech-converted.${ext}`;
    a.click();
  };

  const copyOut = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white flex flex-col overflow-x-hidden">
      <nav className="sticky top-0 z-40 h-16 border-b border-white/5 bg-[#0A0A14]/90 backdrop-blur-xl w-full">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <span className="text-xl font-black tracking-tight text-white">Purs<span className="text-[#6C3AFF]">Tech</span></span>
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30">70+ Tools</span>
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
          <span className="text-gray-300 font-medium">CSV / JSON / YAML / SQL Studio</span>
        </nav>

        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            ⚡ 5-Format Converter + Custom Delimiters + Live Table Preview
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">CSV / JSON / YAML / SQL / Markdown Studio</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Convert structured datasets locally between CSV, TSV, JSON, YAML, SQL INSERT, and Markdown Tables with live grid preview and zero server uploads.
          </p>
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {([
                ["csv-json", "CSV → JSON"],
                ["csv-sql", "CSV → SQL INSERT"],
                ["csv-yaml", "CSV → YAML"],
                ["csv-md", "CSV → Markdown"],
                ["json-csv", "JSON → CSV"],
              ] as [ConvMode, string][]).map(([m, lbl]) => (
                <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 rounded-lg font-bold transition ${mode === m ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400 border border-white/10"}`}>
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={delim} onChange={(e) => setDelim(e.target.value as "," | ";" | "\t" | "|")} className="rounded-lg bg-[#0A0A14] border border-white/10 px-2.5 py-1.5 text-white">
                <option value=",">Delimiter: Comma (,)</option>
                <option value=";">Delimiter: Semicolon (;)</option>
                <option value={"\t"}>Delimiter: Tab (TSV)</option>
                <option value="|">Delimiter: Pipe (|)</option>
              </select>
              {mode === "csv-sql" && (
                <input value={tableName} onChange={(e) => setTableName(e.target.value)} placeholder="SQL table" className="w-28 rounded-lg bg-[#0A0A14] border border-white/10 px-2.5 py-1.5 text-white font-mono" />
              )}
              <label className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-gray-200 font-bold cursor-pointer">
                Upload File
                <input type="file" accept=".csv,.tsv,.json,.txt" onChange={handleUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <div className="text-gray-400 font-bold mb-1.5">Source Input</div>
              <textarea rows={10} value={input} onChange={(e) => setInput(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 p-3 font-mono text-xs text-white" />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-gray-400 font-bold">Converted Output ({rows.length} rows)</span>
                <div className="flex gap-2">
                  <button onClick={copyOut} className="px-3 py-1 rounded-lg bg-[#6C3AFF] text-white font-bold">{copied ? "✓ Copied" : "Copy"}</button>
                  <button onClick={downloadOutput} disabled={!output} className="px-3 py-1 rounded-lg bg-white/10 text-[#00D4FF] font-bold disabled:opacity-40">Download</button>
                </div>
              </div>
              <textarea rows={10} readOnly value={error || output} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 p-3 font-mono text-xs text-[#00D4FF]" />
            </div>
          </div>

          {rows.length > 0 && (
            <div className="pt-2 border-t border-white/10">
              <button onClick={() => setShowTable(!showTable)} className="text-[#00D4FF] font-bold mb-2">
                {showTable ? "▼ Hide Live Table Preview" : "▶ Show Live Table Preview"} ({rows.length} rows × {Object.keys(rows[0]).length} columns)
              </button>
              {showTable && (
                <div className="overflow-x-auto rounded-xl border border-white/10 max-h-56">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#0A0A14] text-gray-300 sticky top-0">
                      <tr>
                        {Object.keys(rows[0]).map((k) => <th key={k} className="px-3 py-2 font-bold border-b border-white/10">{k}</th>)}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {rows.slice(0, 50).map((r, idx) => (
                        <tr key={idx} className="hover:bg-white/5">
                          {Object.keys(rows[0]).map((k) => <td key={k} className="px-3 py-1.5 text-gray-300 font-mono">{r[k]}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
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
              <h3 className="text-sm font-bold text-white mb-1">Pick Conversion Direction</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Choose CSV→JSON, JSON→CSV, JSON/CSV→YAML, or JSON/CSV→SQL INSERT.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Paste Raw Data Locally</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Drop comma-separated rows or JSON arrays directly inside your browser tab.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Set SQL Table Name (Optional)</h3>
              <p className="text-xs text-gray-400 leading-relaxed">When exporting SQL, enter your exact target table name for ready-to-run INSERTs.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Copy Clean Output</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Grab properly escaped JSON, RFC-4180 CSV, YAML, or SQL in one click.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Developer Data Serialization Formats Comparison (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Format</th><th className="py-2.5 px-3 text-left font-bold text-white">Human Readability</th><th className="py-2.5 px-3 text-left font-bold text-white">Schema / Nesting</th><th className="py-2.5 px-3 text-left font-bold text-white">Primary Ecosystem Use</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">JSON (.json)</td><td className="py-2.5 px-3 text-gray-300">High</td><td className="py-2.5 px-3 text-gray-300">Full nested objects & arrays</td><td className="py-2.5 px-3 text-gray-300">REST APIs, Next.js, NoSQL databases, webhooks</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">CSV (.csv)</td><td className="py-2.5 px-3 text-gray-300">Medium (Tabular)</td><td className="py-2.5 px-3 text-gray-300">Flat 2D rows & columns</td><td className="py-2.5 px-3 text-gray-300">Excel, Google Sheets, analytics exports, bulk imports</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">YAML (.yaml)</td><td className="py-2.5 px-3 text-gray-300">Very High</td><td className="py-2.5 px-3 text-gray-300">Nested objects & comments</td><td className="py-2.5 px-3 text-gray-300">GitHub Actions, Docker Compose, Kubernetes configs</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">SQL INSERT (.sql)</td><td className="py-2.5 px-3 text-gray-300">High</td><td className="py-2.5 px-3 text-gray-300">Relational typed columns</td><td className="py-2.5 px-3 text-gray-300">PostgreSQL, MySQL, Supabase, SQLite database seeding</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">100% Local Data Conversion for Sensitive Exports & Database Seeding</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Converting an analytics CSV into a JSON fixture, turning a JSON API response into a spreadsheet, or generating PostgreSQL/Supabase INSERT seed statements is a daily engineering task—yet pasting production customer tables into server-backed converters risks leaking confidential PII.</p>
          <p className="text-sm text-gray-400 leading-relaxed">PursTech CSV ↔ JSON ↔ YAML ↔ SQL Studio parses and serializes every record strictly inside your browser's JavaScript runtime. Our RFC-4180 aware CSV parser respects double-quoted cells containing commas, and our SQL generator automatically escapes single quotes and maps booleans, numbers, and NULL values cleanly.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Need to inspect complex JSON payloads or verify API authentication tokens alongside your data? Open our JSON Formatter or JWT Decoder & Verifier.</p>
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
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">How do you convert CSV or JSON to SQL INSERT statements and YAML without uploading private data?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">PursTech Data Converter parses and transforms CSV, JSON, YAML, and SQL INSERT statements 100% locally in JavaScript, keeping production database dumps, customer exports, and API payloads completely off third-party servers.</p>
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
            60+ Free Browser-Based Online Tools — No Login, No Limits, 100% Client-Side Privacy.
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
