"use client";

import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import AdminDataTable from "@/components/admin/AdminDataTable";
import PerformanceChart from "@/components/admin/PerformanceChart";
import GenAiCsvTicker from "@/components/admin/GenAiCsvTicker";

type SeoTab = "search" | "health" | "geo" | "indexing";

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
  title?: string;
  page_type?: string;
  status: string;
  inspection_notes?: string;
  created_at: string;
}

interface OpportunityRow {
  id: string | number;
  query: string;
  page_url: string;
  impressions: number;
  clicks: number;
  ctr: number;
  position: number;
  intent_bucket: string;
  status: string;
  created_at: string;
}

interface DriftEventRow {
  id: string;
  url: string;
  rule: string;
  severity: "CRITICAL" | "WARNING" | "INFO" | string;
  message: string;
  old_value?: string | null;
  new_value?: string | null;
  resolved: boolean;
  created_at: string;
}

interface BaselineRow {
  url: string;
  updated_at: string;
  snapshot: {
    status_code?: number;
    title?: string;
    schema_types?: string[];
    word_count?: number;
  };
}

interface CwvPageRow {
  url: string;
  strategy?: string;
  performance_score: number | null;
  seo_score: number | null;
  crux_lcp_ms: number | null;
  crux_inp_ms: number | null;
  crux_cls_x100: number | null;
  crux_ttfb_ms: number | null;
  lab_lcp_ms: number | null;
  lab_cls: number | null;
  lab_tbt_ms: number | null;
}

interface GeoCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

interface CannibalizationRow {
  query: string;
  total_impressions: number;
  pages: Array<{ page: string; impressions: number; clicks: number; position: number }>;
}

interface BacklinkRow {
  id: string | number;
  source_url: string;
  source_domain: string;
  target_url: string;
  category: string;
  status: string;
  rel_type?: string | null;
  anchor_text?: string | null;
  http_status?: number | null;
  last_checked_at?: string | null;
  notes?: string | null;
  created_at: string;
}

interface SeoSnapshot {
  snapshot_date: string;
  total_tools: number;
  total_blogs: number;
  sitemap_urls: number;
  health_score?: number;
  schema_warnings_count?: number;
  score_breakdown?: Record<string, number>;
  cwv_summary?: {
    avg_performance_score?: number | null;
    rate_limited?: boolean;
    pages?: CwvPageRow[];
  };
  drift_summary?: {
    urls_checked?: number;
    critical?: number;
    warning?: number;
    info?: number;
  };
  transport_summary?: {
    https_ok?: boolean;
    apex_redirect_ok?: boolean;
    missing_headers?: string[];
  };
  geo_summary?: {
    checked_at?: string;
    fraction?: string;
    score?: number;
    checks?: GeoCheck[];
  };
  cannibalization_summary?: CannibalizationRow[];
  backlink_summary?: {
    checked_at?: string;
    counts?: { total?: number; verified?: number; dofollow?: number; nofollow?: number; lost?: number; link_removed?: number };
    common_crawl?: { release?: string | null; indexed_sample_count?: number; error?: string };
  };
  issues?: Array<{ source?: string; severity?: string; file?: string; url?: string; message?: string }>;
}

interface SentinelPayload {
  latest: SeoSnapshot | null;
  snapshots: SeoSnapshot[];
  driftEvents: DriftEventRow[];
  baselines: BaselineRow[];
  sxoOpportunities: OpportunityRow[];
  genaiPages: OpportunityRow[];
  bingKeywords: OpportunityRow[];
  bingConfigured: boolean;
}

const REGEX_PRESETS = [
  { label: "All Queries", expr: "" },
  { label: "Questions / AEO", expr: "^(how|what|why|when|where|can|does|is|best)\\b" },
  { label: "Free Tool Intent", expr: "(free|online|generator|converter|downloader|calculator|checker)" },
  { label: "5+ Word AI Prompts", expr: "(\\S+\\s+){4,}\\S+" },
  { label: "Brand Queries", expr: "purstech" },
];

const BREAKDOWN_LABELS: Array<{ key: string; label: string; weight: string }> = [
  { key: "technical", label: "Technical & Transport", weight: "22%" },
  { key: "content", label: "Content & Fact Hygiene", weight: "23%" },
  { key: "onpage", label: "On-Page Metadata", weight: "20%" },
  { key: "schema", label: "2026 JSON-LD Schema", weight: "10%" },
  { key: "performance", label: "Performance (CWV)", weight: "10%" },
  { key: "ai_readiness", label: "AI & Agentic Readiness", weight: "10%" },
  { key: "sitemap", label: "Sitemap & Parity", weight: "5%" },
];

function shortPath(u: string): string {
  return u.replace("https://www.purstech.com", "") || "/";
}

function scoreColor(score: number): string {
  if (score >= 90) return "text-emerald-300";
  if (score >= 75) return "text-cyan-300";
  if (score >= 60) return "text-amber-300";
  return "text-rose-300";
}

function barColor(score: number): string {
  if (score >= 90) return "bg-emerald-400";
  if (score >= 75) return "bg-cyan-400";
  if (score >= 60) return "bg-amber-400";
  return "bg-rose-400";
}

export default function AdminSeoPage() {
  const [activeTab, setActiveTab] = useState<SeoTab>("search");
  const [range, setRange] = useState("28d");
  const [regex, setRegex] = useState("");
  const [regexMode, setRegexMode] = useState<"includingRegex" | "excludingRegex">("includingRegex");
  const [onlyStrike, setOnlyStrike] = useState(false);

  const [queryRows, setQueryRows] = useState<GscQueryRow[]>([]);
  const [queryErr, setQueryErr] = useState<string | null>(null);
  const [loadingQ, setLoadingQ] = useState(false);

  const [queueRows, setQueueRows] = useState<GscQueueRow[]>([]);
  const [newQueueUrl, setNewQueueUrl] = useState("");
  const [addingQueue, setAddingQueue] = useState(false);

  const [sentinel, setSentinel] = useState<SentinelPayload | null>(null);
  const [loadingSentinel, setLoadingSentinel] = useState(false);

  const [csvMsg, setCsvMsg] = useState<string>("");
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [csvRefresh, setCsvRefresh] = useState(0);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [backlinks, setBacklinks] = useState<BacklinkRow[]>([]);
  const [newBacklinkUrl, setNewBacklinkUrl] = useState("");
  const [newBacklinkCat, setNewBacklinkCat] = useState("directory");
  const [addingBacklink, setAddingBacklink] = useState(false);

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
    try {
      const r = await fetch("/api/admin/os/gsc-queue", { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        setQueueRows(j.items || j.rows || []);
      }
    } catch {
      setActionErr("Failed to load GSC indexing queue.");
    }
  }

  async function loadSentinel() {
    setLoadingSentinel(true);
    try {
      const r = await fetch("/api/admin/os/seo-sentinel", { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        setSentinel(j);
      } else {
        setActionErr("Failed to load SEO Sentinel telemetry.");
      }
    } catch {
      setActionErr("Network error loading SEO Sentinel telemetry.");
    } finally {
      setLoadingSentinel(false);
    }
  }

  async function markRequested(id: string | number) {
    setActionErr(null);
    try {
      const r = await fetch("/api/admin/os/gsc-queue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: "requested" }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setActionErr(j.error || "Failed to update indexing status.");
      }
      await loadQueue();
    } catch {
      setActionErr("Network error updating indexing status.");
    }
  }

  async function handleAddQueueUrl(e: FormEvent) {
    e.preventDefault();
    const u = newQueueUrl.trim();
    if (!u.startsWith("https://")) {
      setActionErr("URL must start with https://");
      return;
    }
    setAddingQueue(true);
    setActionErr(null);
    try {
      const r = await fetch("/api/admin/os/gsc-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: u }),
      });
      if (r.ok) {
        setNewQueueUrl("");
        await loadQueue();
      } else {
        const j = await r.json().catch(() => ({}));
        setActionErr(j.error || "Failed to add URL to queue.");
      }
    } catch {
      setActionErr("Network error adding URL to queue.");
    } finally {
      setAddingQueue(false);
    }
  }

  async function resolveDriftEvent(id: string) {
    setActionErr(null);
    try {
      const r = await fetch("/api/admin/os/seo-sentinel", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "drift_event", id, resolved: true }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setActionErr(j.error || "Failed to resolve drift event.");
      }
      await loadSentinel();
    } catch {
      setActionErr("Network error resolving drift event.");
    }
  }

  async function updateOpportunityStatus(id: string | number, status: "optimized" | "ignored") {
    setActionErr(null);
    try {
      const r = await fetch("/api/admin/os/seo-sentinel", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "opportunity", id, status }),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setActionErr(j.error || "Failed to update opportunity status.");
      }
      await loadSentinel();
    } catch {
      setActionErr("Network error updating opportunity status.");
    }
  }

  async function loadBacklinks() {
    try {
      const r = await fetch("/api/admin/os/seo-backlinks", { cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        setBacklinks(j.items || []);
      }
    } catch {
      setActionErr("Failed to load tracked backlinks.");
    }
  }

  async function handleAddBacklink(e: FormEvent) {
    e.preventDefault();
    const u = newBacklinkUrl.trim();
    if (!u.startsWith("https://")) {
      setActionErr("Backlink source URL must start with https://");
      return;
    }
    setAddingBacklink(true);
    setActionErr(null);
    try {
      const r = await fetch("/api/admin/os/seo-backlinks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_url: u, category: newBacklinkCat }),
      });
      if (r.ok) {
        setNewBacklinkUrl("");
        await loadBacklinks();
      } else {
        const j = await r.json().catch(() => ({}));
        setActionErr(j.error || "Failed to track backlink URL.");
      }
    } catch {
      setActionErr("Network error tracking backlink URL.");
    } finally {
      setAddingBacklink(false);
    }
  }

  async function handleDeleteBacklink(id: string | number) {
    setActionErr(null);
    try {
      const r = await fetch(`/api/admin/os/seo-backlinks?id=${encodeURIComponent(String(id))}`, { method: "DELETE" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        setActionErr(j.error || "Failed to remove backlink.");
      }
      await loadBacklinks();
    } catch {
      setActionErr("Network error removing backlink.");
    }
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
        await loadSentinel();
      } else {
        setCsvMsg(`Error: ${j.error}`);
      }
    } finally {
      setUploadingCsv(false);
      e.target.value = "";
    }
  }

  useEffect(() => {
    const syncHash = () => {
      if (typeof window !== "undefined" && window.location.hash === "#genai-upload") {
        setActiveTab("geo");
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    loadQueue();
    loadSentinel();
    loadBacklinks();
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  useEffect(() => {
    loadQueries(regex);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const latest = sentinel?.latest ?? null;
  const healthScore = latest?.health_score ?? null;
  const openDriftCount = (sentinel?.driftEvents ?? []).filter((d) => !d.resolved && d.severity !== "INFO").length;
  const openSxoCount = (sentinel?.sxoOpportunities ?? []).filter((o) => o.status === "open").length;
  const pendingQueueCount = queueRows.filter((q) => q.status === "pending_manual_request").length;
  const indexedQueueCount = queueRows.filter((q) => q.status === "indexed").length;
  const requestedQueueCount = queueRows.filter((q) => q.status === "requested").length;
  const displayedQueries = onlyStrike ? queryRows.filter((r) => r.strikeZone) : queryRows;

  const tabs: Array<{ id: SeoTab; label: string; badge?: string | number }> = [
    { id: "search", label: "Search & SXO", badge: openSxoCount || undefined },
    { id: "health", label: "Health, CWV & Drift", badge: openDriftCount || undefined },
    { id: "geo", label: "GEO & Agentic", badge: latest?.geo_summary?.fraction || undefined },
    { id: "indexing", label: "Indexing Queue", badge: pendingQueueCount || undefined },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header + 4-Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-white">SEO, GEO &amp; Sentinel Command Center</h1>
            {healthScore !== null && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/5 border border-white/10 ${scoreColor(healthScore)}`}
              >
                Health {healthScore}/100
              </span>
            )}
            {latest && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                {latest.total_tools} Tools · {latest.total_blogs} Blogs
              </span>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Live Google Search Console, SXO Strike-Zone opportunities, 17-rule Drift Sentinel, PSI/CrUX CWV, GEO/Agentic &amp; Bing intelligence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#0B0D18] border border-white/10 rounded-xl p-1 gap-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === t.id
                    ? "bg-[#6C3AFF] text-white shadow"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/30 text-amber-200">{t.badge}</span>
                )}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              loadSentinel();
              loadQueue();
              loadBacklinks();
              loadQueries(regex);
            }}
            className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#121426] border border-white/10 text-gray-300 hover:text-white hover:border-white/25"
          >
            {loadingSentinel ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {actionErr && (
        <div className="flex items-center justify-between gap-3 text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-2.5">
          <span>{actionErr}</span>
          <button type="button" onClick={() => setActionErr(null)} className="text-rose-200 hover:text-white font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* ── TAB 1: SEARCH & SXO ────────────────────────────────────────────── */}
      {activeTab === "search" && (
        <div className="space-y-6">
          <PerformanceChart defaultPlatform="gsc" />

          {/* Custom RE2 Regex Query & Strike-Zone Analyzer */}
          <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                  Custom RE2 Regex Keyword &amp; CTR Analyzer
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Strike-Zone flags Position 4–20 queries with 50+ impressions and CTR &lt; 2%.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(["24h", "7d", "28d", "3m", "6m", "12m", "16m"] as const).map((rk) => (
                  <button
                    key={rk}
                    type="button"
                    onClick={() => setRange(rk)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold uppercase ${
                      range === rk
                        ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                        : "bg-[#0B0D18] text-gray-400 border border-white/10"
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

            {queryErr && (
              <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5">
                {queryErr}
              </div>
            )}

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
                  render: (r) => <span className="font-mono text-[11px] text-cyan-300">{shortPath(r.page)}</span>,
                },
                { key: "impr", label: "Impressions", align: "right", render: (r) => Number(r.impressions ?? 0).toLocaleString() },
                { key: "clicks", label: "Clicks", align: "right", render: (r) => Number(r.clicks ?? 0).toLocaleString() },
                { key: "ctr", label: "CTR", align: "right", render: (r) => `${Number(r.ctr ?? 0).toFixed(2)}%` },
                { key: "pos", label: "Avg Pos", align: "right", render: (r) => Number(r.position ?? 0).toFixed(1) },
              ]}
            />
          </div>

          {/* Synced SXO Strike-Zone Opportunities from Sentinel */}
          <AdminDataTable<OpportunityRow>
            title="Sentinel SXO Strike-Zone Queue (Pos 4–15.5 · High Impressions · Low CTR)"
            subtitle="Synced daily by SEO Sentinel v3.1 and fed directly to Editorial for title/meta/FAQ upgrades."
            rows={sentinel?.sxoOpportunities ?? []}
            defaultPageSize={10}
            searchKeys={(r) => `${r.query} ${r.page_url} ${r.status}`}
            emptyText="No SXO Strike-Zone leaks synced yet. Run Maintenance & SEO Sentinel v3 in GitHub Actions."
            columns={[
              { key: "query", label: "Query", render: (r) => <span className="font-medium text-white">{r.query}</span> },
              {
                key: "page",
                label: "Target Page",
                render: (r) => <span className="font-mono text-[11px] text-cyan-300">{shortPath(r.page_url)}</span>,
              },
              { key: "impr", label: "Impr", align: "right", render: (r) => r.impressions.toLocaleString() },
              { key: "ctr", label: "CTR", align: "right", render: (r) => `${(Number(r.ctr) * 100).toFixed(2)}%` },
              { key: "pos", label: "Pos", align: "right", render: (r) => Number(r.position).toFixed(1) },
              {
                key: "status",
                label: "Status",
                render: (r) => (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-gray-200 uppercase">
                    {r.status}
                  </span>
                ),
              },
              {
                key: "action",
                label: "Action",
                align: "right",
                render: (r) =>
                  r.status === "open" ? (
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateOpportunityStatus(r.id, "optimized")}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                      >
                        Done
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOpportunityStatus(r.id, "ignored")}
                        className="px-2.5 py-1 rounded-lg text-[11px] bg-white/5 text-gray-400 hover:text-white"
                      >
                        Dismiss
                      </button>
                    </div>
                  ) : (
                    <span className="text-gray-500 text-[11px]">Closed</span>
                  ),
              },
            ]}
          />

          {/* Keyword Cannibalization Alerts (when present) */}
          {(latest?.cannibalization_summary?.length ?? 0) > 0 && (
            <div className="bg-[#121426] border border-amber-500/30 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-amber-300 uppercase tracking-wide">
                Keyword Cannibalization Alerts ({latest?.cannibalization_summary?.length})
              </h2>
              <p className="text-xs text-gray-400">
                Queries where 2+ PursTech URLs split 50+ impressions each in the last 28 days — consider consolidating or clarifying canonical intent.
              </p>
              <div className="space-y-2">
                {latest?.cannibalization_summary?.slice(0, 8).map((c) => (
                  <div key={c.query} className="bg-[#0B0D18] border border-white/10 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">{c.query}</div>
                      <div className="text-[11px] text-gray-400 mt-0.5">
                        {c.pages.map((p) => `${p.page} (${p.impressions} imp, pos ${p.position})`).join(" · ")}
                      </div>
                    </div>
                    <span className="text-xs font-mono text-amber-300">{c.total_impressions.toLocaleString()} total imp</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: HEALTH, CWV & DRIFT ─────────────────────────────────────── */}
      {activeTab === "health" && (
        <div className="space-y-6">
          {/* Top Health Score + Transport Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">Weighted SEO Health Score</div>
                <div className={`text-4xl font-black mt-2 ${scoreColor(healthScore ?? 0)}`}>
                  {healthScore !== null ? `${healthScore}/100` : "—"}
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  Snapshot: {latest?.snapshot_date ?? "Pending first Sentinel run"} · Deprecated schemas:{" "}
                  <strong className="text-white">{latest?.schema_warnings_count ?? 0}</strong>
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-gray-400">Live Drift URLs Checked</span>
                <span className="font-bold text-white">{latest?.drift_summary?.urls_checked ?? sentinel?.baselines.length ?? 0}</span>
              </div>
            </div>

            {/* 7-Category Score Breakdown */}
            <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 lg:col-span-2 space-y-2.5">
              <div className="text-xs font-bold text-white uppercase tracking-wide mb-2">
                7-Category Breakdown (claude-seo Weighted Rubric)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                {BREAKDOWN_LABELS.map((b) => {
                  const val = latest?.score_breakdown?.[b.key] ?? 0;
                  return (
                    <div key={b.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-300">
                          {b.label} <span className="text-gray-500">({b.weight})</span>
                        </span>
                        <span className={`font-bold ${scoreColor(val)}`}>{val}</span>
                      </div>
                      <div className="h-1.5 w-full bg-[#0B0D18] rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${barColor(val)}`} style={{ width: `${Math.min(100, Math.max(0, val))}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Transport & Security Headers Card */}
          <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">Transport, Redirects &amp; Security Headers</h2>
              <p className="text-xs text-gray-400 mt-1">
                HTTPS 200:{" "}
                <strong className={latest?.transport_summary?.https_ok ? "text-emerald-300" : "text-amber-300"}>
                  {latest?.transport_summary?.https_ok ? "PASS" : "CHECK"}
                </strong>{" "}
                · Apex 301/308 → www:{" "}
                <strong className={latest?.transport_summary?.apex_redirect_ok ? "text-emerald-300" : "text-amber-300"}>
                  {latest?.transport_summary?.apex_redirect_ok ? "PASS" : "CHECK"}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(latest?.transport_summary?.missing_headers ?? []).length === 0 ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  All Core Security Headers Present
                </span>
              ) : (
                latest?.transport_summary?.missing_headers?.map((h) => (
                  <span key={h} className="px-3 py-1 rounded-full text-xs font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30">
                    Missing: {h}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Google PSI v5 & CrUX Field CWV Table */}
          <AdminDataTable<CwvPageRow>
            title="Core Web Vitals — Google PSI v5 & CrUX Field Telemetry (Mobile)"
            subtitle={
              latest?.cwv_summary?.rate_limited
                ? "Anonymous PSI quota hit HTTP 429 — add a free PAGESPEED_API_KEY secret in GitHub Actions for guaranteed daily measurements."
                : "Real-user CrUX p75 (LCP, INP, CLS, TTFB) + Lighthouse mobile lab scores on top priority pages."
            }
            rows={latest?.cwv_summary?.pages ?? []}
            defaultPageSize={10}
            searchKeys={(r) => r.url}
            emptyText="No PSI/CrUX measurements recorded yet. Add free PAGESPEED_API_KEY in GitHub Secrets if anonymous quota is throttled."
            columns={[
              { key: "url", label: "Page", render: (r) => <span className="font-mono text-xs text-cyan-300">{shortPath(r.url)}</span> },
              {
                key: "perf",
                label: "Mobile Perf",
                align: "right",
                render: (r) => (
                  <span className={`font-bold ${typeof r.performance_score === "number" ? scoreColor(r.performance_score) : "text-gray-500"}`}>
                    {typeof r.performance_score === "number" ? `${r.performance_score}/100` : "—"}
                  </span>
                ),
              },
              {
                key: "seo",
                label: "LH SEO",
                align: "right",
                render: (r) => (typeof r.seo_score === "number" ? `${r.seo_score}/100` : "—"),
              },
              {
                key: "lcp",
                label: "LCP (Field / Lab)",
                align: "right",
                render: (r) =>
                  `${r.crux_lcp_ms ? `${(r.crux_lcp_ms / 1000).toFixed(2)}s` : "—"} / ${r.lab_lcp_ms ? `${(r.lab_lcp_ms / 1000).toFixed(2)}s` : "—"}`,
              },
              {
                key: "inp",
                label: "CrUX INP",
                align: "right",
                render: (r) => (r.crux_inp_ms ? `${r.crux_inp_ms}ms` : "—"),
              },
              {
                key: "cls",
                label: "Lab CLS",
                align: "right",
                render: (r) => (typeof r.lab_cls === "number" ? String(r.lab_cls) : "—"),
              },
            ]}
          />

          {/* Live SEO Drift Events */}
          <AdminDataTable<DriftEventRow>
            title="Live 17-Rule SEO Drift Events"
            subtitle="CRITICAL & WARNING regressions detected against persistent known-good baselines."
            rows={sentinel?.driftEvents ?? []}
            defaultPageSize={10}
            dateAccessor={(r) => r.created_at}
            searchKeys={(r) => `${r.url} ${r.rule} ${r.severity} ${r.message}`}
            emptyText="Zero live SEO drift regressions detected — all monitored pages match their known-good baselines."
            columns={[
              {
                key: "sev",
                label: "Severity",
                render: (r) => (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      r.severity === "CRITICAL"
                        ? "bg-rose-500/20 text-rose-300"
                        : r.severity === "WARNING"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-white/10 text-gray-300"
                    }`}
                  >
                    {r.severity}
                  </span>
                ),
              },
              { key: "url", label: "Page", render: (r) => <span className="font-mono text-xs text-cyan-300">{shortPath(r.url)}</span> },
              { key: "rule", label: "Rule", render: (r) => <span className="font-mono text-[11px] text-white">{r.rule}</span> },
              { key: "msg", label: "Detail", render: (r) => <span className="text-xs text-gray-300">{r.message}</span> },
              {
                key: "action",
                label: "Status",
                align: "right",
                render: (r) =>
                  !r.resolved ? (
                    <button
                      type="button"
                      onClick={() => resolveDriftEvent(r.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                    >
                      Mark Resolved
                    </button>
                  ) : (
                    <span className="text-xs text-gray-500">Resolved</span>
                  ),
              },
            ]}
          />

          {/* Monitored Baselines */}
          <AdminDataTable<BaselineRow>
            title="Monitored Live Drift Baselines"
            subtitle="Known-good production snapshots stored in Supabase `seo_drift_baselines`."
            rows={sentinel?.baselines ?? []}
            defaultPageSize={10}
            searchKeys={(r) => `${r.url} ${r.snapshot?.title ?? ""}`}
            emptyText="No live baselines stored yet."
            columns={[
              { key: "url", label: "URL", render: (r) => <span className="font-mono text-xs text-cyan-300">{shortPath(r.url)}</span> },
              { key: "status", label: "HTTP", align: "right", render: (r) => <span className="text-emerald-300 font-mono">{r.snapshot?.status_code ?? 200}</span> },
              { key: "title", label: "Title", render: (r) => <span className="text-xs text-white">{(r.snapshot?.title ?? "").slice(0, 65)}</span> },
              {
                key: "schemas",
                label: "Live JSON-LD Types",
                render: (r) => (
                  <span className="font-mono text-[11px] text-gray-300">
                    {(r.snapshot?.schema_types ?? []).join(", ") || "—"}
                  </span>
                ),
              },
              { key: "words", label: "Words", align: "right", render: (r) => (r.snapshot?.word_count ?? 0).toLocaleString() },
            ]}
          />
        </div>
      )}

      {/* ── TAB 3: GEO & AGENTIC ───────────────────────────────────────────── */}
      {activeTab === "geo" && (
        <div className="space-y-6">
          <GenAiCsvTicker onSeoPage refreshKey={csvRefresh} />

          {/* 6-Point GEO & Agentic Readiness Card */}
          <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                  GEO &amp; Agentic Browsing Readiness
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Audited weekly by `dept-seo-geo-weekly.yml` across llms.txt, A2A Agent Card, MCP, AI crawlers, real HTTP 404, and no-JS SSR.
                </p>
              </div>
              {latest?.geo_summary?.fraction && (
                <span className={`px-3 py-1 rounded-full text-xs font-bold bg-white/5 border border-white/10 ${scoreColor(latest.geo_summary.score ?? 0)}`}>
                  {latest.geo_summary.fraction} Passed ({latest.geo_summary.score ?? 0}/100)
                </span>
              )}
            </div>

            {(latest?.geo_summary?.checks?.length ?? 0) > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {latest?.geo_summary?.checks?.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-xl p-3.5 border ${
                      c.passed ? "bg-emerald-500/5 border-emerald-500/25" : "bg-rose-500/5 border-rose-500/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{c.label}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${c.passed ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>
                        {c.passed ? "PASS" : "FAIL"}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-400 font-mono mt-1.5 break-words">{c.detail}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-gray-400 bg-[#0B0D18] border border-white/10 rounded-xl p-4">
                Trigger <strong>PursTech OS — Weekly GEO, Agentic &amp; Bing Intel</strong> in GitHub Actions to run your first 6-point Agentic &amp; GEO readiness scan.
              </div>
            )}
          </div>

          {/* Weekly Generative AI Pages CSV Importer */}
          <div id="genai-upload" className="bg-[#121426] border border-white/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                Generative AI Performance CSV Importer (Weekly 28-Day Export)
              </h2>
              <p className="text-xs text-gray-400 mt-1">
                Export <strong>Last 28 days → Download CSV</strong> from Search Console → Generative AI and upload <strong>Pages.csv</strong> here.
              </p>
              {csvMsg && <div className="text-xs text-emerald-300 mt-2">{csvMsg}</div>}
            </div>
            <label className="px-4 py-2.5 rounded-xl text-xs font-bold bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 cursor-pointer flex-shrink-0">
              {uploadingCsv ? "Importing..." : "Upload Generative AI Pages.csv"}
              <input type="file" accept=".csv,text/csv" onChange={handleGenAiCsv} className="hidden" />
            </label>
          </div>

          {/* Top AI-Cited Pages */}
          <AdminDataTable<OpportunityRow>
            title="Top AI-Cited Pages (Google Search Generative AI)"
            subtitle="Imported from your weekly GSC Generative AI Pages.csv export."
            rows={sentinel?.genaiPages ?? []}
            defaultPageSize={10}
            searchKeys={(r) => r.page_url}
            emptyText="Upload Pages.csv above to track your top AI-cited pages."
            columns={[
              { key: "page", label: "AI-Cited Page", render: (r) => <span className="font-mono text-xs text-cyan-300">{shortPath(r.page_url)}</span> },
              { key: "impr", label: "AI Impressions", align: "right", render: (r) => r.impressions.toLocaleString() },
              { key: "clicks", label: "Clicks", align: "right", render: (r) => Number(r.clicks ?? 0).toLocaleString() },
              { key: "ctr", label: "CTR", align: "right", render: (r) => `${(Number(r.ctr) * 100).toFixed(2)}%` },
            ]}
          />

          {/* Bing Webmaster Live Keywords */}
          <AdminDataTable<OpportunityRow>
            title="Bing Webmaster & Copilot Live Keywords"
            subtitle={
              sentinel?.bingConfigured || (sentinel?.bingKeywords.length ?? 0) > 0
                ? "Synced automatically via free Bing Webmaster Tools API (`BING_WEBMASTER_API_KEY`)."
                : "Add your free `BING_WEBMASTER_API_KEY` to GitHub Actions Secrets (Bing Webmaster → Settings → API Access) to auto-sync Bing & Copilot queries."
            }
            rows={sentinel?.bingKeywords ?? []}
            defaultPageSize={10}
            searchKeys={(r) => r.query}
            emptyText="No Bing Webmaster queries synced yet. Add BING_WEBMASTER_API_KEY in GitHub Secrets and run Weekly GEO & Bing Intel."
            columns={[
              { key: "query", label: "Bing / Copilot Query", render: (r) => <span className="font-medium text-white">{r.query}</span> },
              { key: "impr", label: "Impressions", align: "right", render: (r) => Number(r.impressions ?? 0).toLocaleString() },
              { key: "clicks", label: "Clicks", align: "right", render: (r) => Number(r.clicks ?? 0).toLocaleString() },
              { key: "ctr", label: "CTR", align: "right", render: (r) => `${(Number(r.ctr) * 100).toFixed(2)}%` },
              { key: "pos", label: "Avg Pos", align: "right", render: (r) => Number(r.position).toFixed(1) },
            ]}
          />
          {/* Off-Site Backlinks & Common Crawl Authority */}
          <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wide">
                  Off-Site Backlinks &amp; Common Crawl Authority
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Auto-verified weekly by `dept-seo-backlinks-weekly.yml` (HTTP liveness, dofollow/nofollow rel, anchor text &amp; Common Crawl CDX index).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-semibold">
                  Common Crawl: {latest?.backlink_summary?.common_crawl?.indexed_sample_count ?? 0} URLs
                  {latest?.backlink_summary?.common_crawl?.release ? ` (${latest.backlink_summary.common_crawl.release})` : ""}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                  {backlinks.filter((b) => b.status === "verified").length}/{backlinks.length} Verified
                </span>
              </div>
            </div>

            <form onSubmit={handleAddBacklink} className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={newBacklinkUrl}
                onChange={(e) => setNewBacklinkUrl(e.target.value)}
                placeholder="https://dev.to/... or https://alternativeto.net/software/purstech/"
                className="flex-1 min-w-[240px] bg-[#0B0D18] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono placeholder-gray-500 focus:outline-none focus:border-[#6C3AFF]"
              />
              <select
                value={newBacklinkCat}
                onChange={(e) => setNewBacklinkCat(e.target.value)}
                className="bg-[#0B0D18] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="directory">Directory</option>
                <option value="article">Article / Dev.to</option>
                <option value="social">Social / Launch</option>
                <option value="press">Press</option>
                <option value="partner">Partner</option>
              </select>
              <button
                type="submit"
                disabled={addingBacklink}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#6C3AFF] hover:bg-[#5b2ee6] text-white"
              >
                {addingBacklink ? "Saving..." : "Track Backlink"}
              </button>
            </form>

            <AdminDataTable<BacklinkRow>
              rows={backlinks}
              defaultPageSize={10}
              searchKeys={(r) => `${r.source_domain} ${r.source_url} ${r.category} ${r.status} ${r.rel_type ?? ""}`}
              emptyText="Add your Dev.to, AlternativeTo, SaaSHub, Uneed, or Product Hunt URLs above to auto-verify them weekly."
              columns={[
                {
                  key: "source",
                  label: "Referring Page",
                  render: (r) => (
                    <a href={r.source_url.startsWith("https://") ? r.source_url : "#"} target="_blank" rel="noopener noreferrer" className="font-mono text-xs text-cyan-300 hover:underline">
                      {r.source_domain}
                    </a>
                  ),
                },
                {
                  key: "cat",
                  label: "Type",
                  render: (r) => <span className="text-[11px] text-gray-300 uppercase">{r.category}</span>,
                },
                {
                  key: "status",
                  label: "Status",
                  render: (r) => (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        r.status === "verified"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : r.status === "lost" || r.status === "link_removed"
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-white/10 text-gray-300"
                      }`}
                    >
                      {r.status}
                    </span>
                  ),
                },
                {
                  key: "rel",
                  label: "Rel",
                  render: (r) => (
                    <span className={`font-mono text-[11px] ${r.rel_type === "dofollow" ? "text-emerald-300 font-bold" : "text-gray-400"}`}>
                      {r.rel_type ?? "pending"}
                    </span>
                  ),
                },
                {
                  key: "anchor",
                  label: "Anchor",
                  render: (r) => <span className="text-xs text-gray-300">{(r.anchor_text ?? "—").slice(0, 45)}</span>,
                },
                {
                  key: "action",
                  label: "Action",
                  align: "right",
                  render: (r) => (
                    <button
                      type="button"
                      onClick={() => handleDeleteBacklink(r.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] bg-white/5 text-gray-400 hover:text-rose-300"
                    >
                      Remove
                    </button>
                  ),
                },
              ]}
            />
          </div>
        </div>
      )}

      {/* ── TAB 4: INDEXING QUEUE ──────────────────────────────────────────── */}
      {activeTab === "indexing" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#121426] border border-white/10 rounded-xl p-4">
              <div className="text-[11px] text-gray-400 uppercase font-semibold">Indexed (PASS)</div>
              <div className="text-2xl font-black text-emerald-300 mt-1">{indexedQueueCount}</div>
            </div>
            <div className="bg-[#121426] border border-white/10 rounded-xl p-4">
              <div className="text-[11px] text-gray-400 uppercase font-semibold">Pending Manual</div>
              <div className="text-2xl font-black text-amber-300 mt-1">{pendingQueueCount}</div>
            </div>
            <div className="bg-[#121426] border border-white/10 rounded-xl p-4">
              <div className="text-[11px] text-gray-400 uppercase font-semibold">Requested</div>
              <div className="text-2xl font-black text-cyan-300 mt-1">{requestedQueueCount}</div>
            </div>
            <div className="bg-[#121426] border border-white/10 rounded-xl p-4">
              <div className="text-[11px] text-gray-400 uppercase font-semibold">Total Tracked</div>
              <div className="text-2xl font-black text-white mt-1">{queueRows.length}</div>
            </div>
          </div>

          <form onSubmit={handleAddQueueUrl} className="bg-[#121426] border border-white/10 rounded-2xl p-4 flex flex-wrap items-center gap-2">
            <input
              type="url"
              value={newQueueUrl}
              onChange={(e) => setNewQueueUrl(e.target.value)}
              placeholder="https://www.purstech.com/tools/..."
              className="flex-1 min-w-[240px] bg-[#0B0D18] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white font-mono placeholder-gray-500 focus:outline-none focus:border-[#6C3AFF]"
            />
            <button
              type="submit"
              disabled={addingQueue}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#6C3AFF] hover:bg-[#5b2ee6] text-white"
            >
              {addingQueue ? "Adding..." : "Queue URL for Inspection"}
            </button>
          </form>

          <AdminDataTable<GscQueueRow>
            title="GSC Manual Indexing Queue"
            subtitle="Auto-verified daily via free GSC URL Inspection API; mark URLs as requested after clicking Request Indexing in GSC."
            rows={queueRows}
            defaultPageSize={10}
            dateAccessor={(r) => r.created_at}
            searchKeys={(r) => `${r.url} ${r.status} ${r.inspection_notes ?? ""}`}
            columns={[
              { key: "url", label: "URL", render: (r) => <span className="font-mono text-xs text-cyan-300">{shortPath(r.url)}</span> },
              {
                key: "status",
                label: "Status",
                render: (r) => (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      r.status === "indexed"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : r.status === "issue"
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-white/10 text-gray-200"
                    }`}
                  >
                    {r.status}
                  </span>
                ),
              },
              {
                key: "notes",
                label: "GSC Inspection Notes",
                render: (r) => <span className="text-[11px] text-gray-400">{(r.inspection_notes ?? "—").slice(0, 75)}</span>,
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
                    <span className="text-gray-500 text-xs">{r.status === "indexed" ? "Verified" : "Done"}</span>
                  ),
              },
            ]}
          />
        </div>
      )}
    </div>
  );
}
