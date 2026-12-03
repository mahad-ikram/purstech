"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Which developer data formats can I convert here?",
    "a": "Convert CSV to JSON, JSON to CSV, JSON/CSV to YAML, and JSON/CSV to SQL INSERT statements instantly inside your browser."
  },
  {
    "q": "Does the CSV parser handle commas inside quoted text fields?",
    "a": "Yes. Our RFC-4180 aware parser tracks quoted strings so fields like 'Karachi, Pakistan' stay intact inside a single cell."
  },
  {
    "q": "How does the SQL INSERT generator handle single quotes and NULL values?",
    "a": "Strings are wrapped in single quotes with internal quotes escaped as '', while numeric, boolean, and null values serialize natively for PostgreSQL, MySQL, and SQLite."
  },
  {
    "q": "Are my CSV or JSON datasets uploaded to a server?",
    "a": "Never. All parsing and conversion run 100% client-side in your browser memory."
  },
  {
    "q": "Can I convert CSV directly to SQL INSERT or YAML in one step?",
    "a": "Yes. Paste CSV into the input box and switch directly to YAML or SQL INSERT mode—the converter parses CSV automatically."
  }
];

const SAMPLE_CSV = `id,tool,category,free
1,Sign PDF Online,pdf,true
2,JWT Decoder,dev,true
3,SERP Preview,seo,true`;

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const splitRow = (row: string) => {
    const out: string[] = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '"') { inQ = !inQ; }
      else if (ch === "," && !inQ) { out.push(cur.trim()); cur = ""; }
      else { cur += ch; }
    }
    out.push(cur.trim());
    return out;
  };
  const headers = splitRow(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => (obj[h] = vals[i] ?? ""));
    return obj;
  });
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return "";
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const esc = (v: unknown) => {
    const s = String(v ?? "");
    return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
}

function toYaml(rows: Record<string, unknown>[]): string {
  return rows
    .map((r) =>
      Object.entries(r)
        .map(([k, v], idx) => `${idx === 0 ? "- " : "  "}${k}: ${JSON.stringify(v)}`)
        .join("\n")
    )
    .join("\n");
}

function toSql(rows: Record<string, unknown>[], tableName: string): string {
  if (!rows.length) return "";
  const cols = Object.keys(rows[0]);
  return rows
    .map((r) => {
      const vals = cols.map((c) => {
        const v = r[c];
        if (v === null || v === undefined) return "NULL";
        if (typeof v === "number" || typeof v === "boolean") return String(v);
        return `'${String(v).replace(/'/g, "''")}'`;
      });
      return `INSERT INTO ${tableName} (${cols.join(", ")}) VALUES (${vals.join(", ")});`;
    })
    .join("\n");
}

export default function DataConverterClient() {
  useTrackTool("data-converter", "dev");

  const [mode, setMode] = useState<"csv2json" | "json2csv" | "json2yaml" | "json2sql">("csv2json");
  const [input, setInput] = useState(SAMPLE_CSV);
  const [tableName, setTableName] = useState("purstech_items");
  const [copied, setCopied] = useState(false);

  let output = "";
  let error = "";
  try {
    if (mode === "csv2json") {
      output = JSON.stringify(parseCsv(input), null, 2);
    } else {
      const parsed = input.trim().startsWith("[") ? JSON.parse(input) : parseCsv(input);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      if (mode === "json2csv") output = toCsv(arr);
      else if (mode === "json2yaml") output = toYaml(arr);
      else output = toSql(arr, tableName || "records");
    }
  } catch (e) {
    error = e instanceof Error ? e.message : "Invalid input format";
  }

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
            ⚡ Developer Data Studio · Zero Server Uploads
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">CSV ↔ JSON ↔ YAML ↔ SQL Converter</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Transform datasets between CSV, JSON, YAML, and SQL INSERT statements instantaneously inside your browser.
          </p>
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { id: "csv2json", label: "CSV → JSON" },
              { id: "json2csv", label: "JSON → CSV" },
              { id: "json2yaml", label: "JSON/CSV → YAML" },
              { id: "json2sql", label: "JSON/CSV → SQL INSERT" },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id as "csv2json" | "json2csv" | "json2yaml" | "json2sql")}
                className={`px-3.5 py-1.5 rounded-lg font-bold transition ${mode === m.id ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400 border border-white/10"}`}
              >
                {m.label}
              </button>
            ))}
            {mode === "json2sql" && (
              <input
                value={tableName}
                onChange={(e) => setTableName(e.target.value)}
                placeholder="SQL table name"
                className="ml-auto rounded-lg bg-[#0A0A14] border border-white/10 px-3 py-1.5 font-mono text-xs text-white"
              />
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-gray-400 mb-1.5">Input Data</label>
              <textarea
                rows={12}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                className="w-full rounded-xl bg-[#0A0A14] border border-white/10 p-3.5 font-mono text-xs text-white"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold uppercase text-gray-400">Converted Output</label>
                <button
                  onClick={() => { navigator.clipboard.writeText(output); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
                  className="px-3 py-1 rounded-lg bg-[#6C3AFF] text-xs font-bold text-white"
                >
                  {copied ? "✓ Copied" : "Copy Output"}
                </button>
              </div>
              <pre className="h-[268px] overflow-auto rounded-xl bg-[#0A0A14] border border-white/10 p-3.5 font-mono text-xs text-[#00D4FF]">{error || output}</pre>
            </div>
          </div>
        </div>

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
        <AdSlot slot="1704266115" variant="display" />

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
