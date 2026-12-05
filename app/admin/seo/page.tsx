"use client";

import { type ChangeEvent, useEffect, useState } from "react";
import AdminDataTable from "@/components/admin/AdminDataTable";
import PerformanceChart from "@/components/admin/PerformanceChart";
import GenAiCsvTicker from "@/components/admin/GenAiCsvTicker";

interface GscQueryRow {
  query: string;
  page: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  strikeZone: boolean;
}

interface GscQueueRow {
  id: string | number;
  url: string;
  status: string;
  reason?: string;
  created_at: string;
}

const REGEX_PRESETS = [
  { label: "All Queries", expr: "" },
  { label: "Questions / AEO", expr: "^(how|what|why|when|where|can|does|is|best)\b" },
  { label: "Free Tool Intent", expr: "(free|online|generator|converter|downloader|calculator|checker)" },
  { label: "5+ Word AI Prompts", expr: "(\\S+\\s+){4,}\\S+" },
  { label: "Brand Queries", expr: "purstech" },
];

export default function AdminSeoPage() {
  const [range, setRange] = useState("28d");
  const [regex, setRegex] = useState("");
  const [regexMode, setRegexMode] = useState<"includingRegex" | "excludingRegex">("includingRegex");
  const [onlyStrike, setOnlyStrike] = useState(false);
  const [queryRows, setQueryRows] = useState<GscQueryRow[]>([]);
  const [queryErr, setQueryErr] = useState<string | null>(null);
  const [loadingQ, setLoadingQ] = useState(false);
  const [queueRows, setQueueRows] = useState<GscQueueRow[]>([]);
  const [csvMsg, setCsvMsg] = useState<string>("");
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [csvRefresh, setCsvRefresh] = useState(0);

  async function loadQueries(customExpr = regex) {
    setLoadingQ(true);
    setQueryErr(null);
    try {
      const qs = new URLSearchParams({ platform: "gsc", mode: "queries", range, regexMode });
      if (customExpr.trim()) qs.set("regex", customExpr.trim());
      const r = await fetch(`/api/admin/os/analytics?${qs.toString()}`);
      const j = await r.json();
      if (!r.ok || j.error) {
        setQueryErr(j.error || "Failed to fetch GSC queries.");
        setQueryRows([]);
      } else {
        setQueryRows(j.rows || []);
      }
    } finally {
      setLoadingQ(false);
    }
  }

  async function loadQueue() {
    const r = await fetch("/api/admin/os/gsc-queue");
    if (r.ok) {
      const j = await r.json();
      setQueueRows(j.items || j.rows || []);
    }
  }

  async function markRequested(id: string | number) {
    await fetch("/api/admin/os/gsc-queue", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "requested" }),
    });
    await loadQueue();
  }

  async function handleGenAiCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCsv(true);
    setCsvMsg("");
    try {
      const csvText = await file.text();
      const r = await fetch("/api/admin/os/genai-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText }),
      });
      const j = await r.json();
      if (r.ok) {
        setCsvMsg(`Imported ${j.imported} Generative AI pages! Reminder cleared for 7 days.`);
        setCsvRefresh((k) => k + 1);
      } else {
        setCsvMsg(`Error: ${j.error}`);
      }
    } finally {
      setUploadingCsv(false);
      e.target.value = "";
    }
  }

  useEffect(() => {
    loadQueries("");
    loadQueue();
  }, [range]);

  const displayedQueries = onlyStrike ? queryRows.filter((r) => r.strikeZone) : queryRows;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">SEO, GEO &amp; Live Search Console Regex Analyzer</h1>
        <p className="text-xs text-gray-400 mt-1">
          Analyze real GSC impressions, filter with RE2 custom regex, spot Strike-Zone CTR opportunities (Pos 4–20), and manage indexing.
        </p>
      </div>

      <GenAiCsvTicker onSeoPage refreshKey={csvRefresh} />

      <PerformanceChart defaultPlatform="gsc" />

      {/* Custom RE2 Regex Query & Strike-Zone Analyzer */}
      <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wide">Custom RE2 Regex Keyword &amp; CTR Analyzer</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Strike-Zone badge flags queries at Position 4–20 with 50+ impressions &amp; CTR &lt; 2% ready for Phase 4B title/FAQ optimization.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(["24h", "7d", "28d", "3m", "6m", "12m", "16m"] as const).map((rk) => (
              <button
                key={rk}
                type="button"
                onClick={() => setRange(rk)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold uppercase ${
                  range === rk ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "bg-[#0B0D18] text-gray-400 border border-white/10"
                }`}
              >
                {rk}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={regexMode}
            onChange={(e) => setRegexMode(e.target.value as "includingRegex" | "excludingRegex")}
            className="bg-[#0B0D18] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
          >
            <option value="includingRegex">Matches Regex</option>
            <option value="excludingRegex">Excludes Regex</option>
          </select>
          <input
            type="text"
            value={regex}
            onChange={(e) => setRegex(e.target.value)}
            placeholder="RE2 regex e.g. ^(how|what|free)|thumbnail|pdf"
            className="flex-1 min-w-[220px] bg-[#0B0D18] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono placeholder-gray-500 focus:outline-none focus:border-[#6C3AFF]"
          />
          <button
            type="button"
            onClick={() => loadQueries(regex)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#6C3AFF] hover:bg-[#5b2ee6] text-white"
          >
            {loadingQ ? "Scanning..." : "Run Regex"}
          </button>
          <label className="flex items-center gap-2 text-xs text-amber-300 cursor-pointer px-2">
            <input type="checkbox" checked={onlyStrike} onChange={(e) => setOnlyStrike(e.target.checked)} />
            Strike-Zone Only
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          {REGEX_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setRegex(p.expr);
                loadQueries(p.expr);
              }}
              className="px-3 py-1 rounded-full text-[11px] bg-[#0B0D18] border border-white/10 text-gray-300 hover:border-cyan-400/50 hover:text-cyan-300"
            >
              {p.label}
            </button>
          ))}
        </div>

        {queryErr && <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5">{queryErr}</div>}

        <AdminDataTable<GscQueryRow>
          rows={displayedQueries}
          defaultPageSize={10}
          searchKeys={(r) => `${r.query} ${r.page}`}
          emptyText="Run a regex query or add Google OAuth env vars to Vercel to load live GSC keywords."
          columns={[
            {
              key: "query",
              label: "Keyword Query",
              render: (r) => (
                <div className="flex items-center gap-2">
                  <span className="font-medium text-white">{r.query}</span>
                  {r.strikeZone && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                      STRIKE ZONE
                    </span>
                  )}
                </div>
              ),
            },
            {
              key: "page",
              label: "Ranking Page",
              render: (r) => <span className="font-mono text-[11px] text-cyan-300">{r.page.replace("https://www.purstech.com", "") || "/"}</span>,
            },
            { key: "impr", label: "Impressions", align: "right", render: (r) => r.impressions.toLocaleString() },
            { key: "clicks", label: "Clicks", align: "right", render: (r) => r.clicks.toLocaleString() },
            { key: "ctr", label: "CTR", align: "right", render: (r) => `${r.ctr.toFixed(2)}%` },
            { key: "pos", label: "Avg Pos", align: "right", render: (r) => r.position.toFixed(1) },
          ]}
        />
      </div>

      {/* Weekly Generative AI Pages CSV Importer */}
      <div id="genai-upload" className="bg-[#121426] border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-wide">Generative AI Performance CSV Importer (Weekly 28-Day Export)</h2>
          <p className="text-xs text-gray-400 mt-1">
            Export <strong>Last 28 days → Download CSV</strong> from Search Console → Generative AI, unzip it, and upload <strong>Pages.csv</strong> here. Feeds Editorial &amp; Content with your top AI-cited pages and clears the weekly reminder ticker.
          </p>
          {csvMsg && <div className="text-xs text-emerald-300 mt-2">{csvMsg}</div>}
        </div>
        <label className="px-4 py-2.5 rounded-xl text-xs font-bold bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 cursor-pointer flex-shrink-0">
          {uploadingCsv ? "Importing..." : "Upload Generative AI Pages.csv"}
          <input type="file" accept=".csv,text/csv" onChange={handleGenAiCsv} className="hidden" />
        </label>
      </div>

      {/* Paginated GSC Manual Indexing Queue */}
      <AdminDataTable<GscQueueRow>
        title="GSC Manual Indexing Queue"
        subtitle="Mark URLs as requested after clicking Request Indexing in Google Search Console."
        rows={queueRows}
        defaultPageSize={10}
        dateAccessor={(r) => r.created_at}
        searchKeys={(r) => `${r.url} ${r.status}`}
        columns={[
          { key: "url", label: "URL", render: (r) => <span className="font-mono text-cyan-300">{r.url}</span> },
          {
            key: "status",
            label: "Status",
            render: (r) => <span className="px-2.5 py-0.5 rounded-full text-[11px] bg-white/10 text-gray-200">{r.status}</span>,
          },
          {
            key: "action",
            label: "Action",
            align: "right",
            render: (r) =>
              r.status === "pending_manual_request" ? (
                <button
                  type="button"
                  onClick={() => markRequested(r.id)}
                  className="px-3 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                >
                  Mark Request Done
                </button>
              ) : (
                <span className="text-gray-500">Done</span>
              ),
          },
        ]}
      />
    </div>
  );
}
