"use client";

import { useCallback, useEffect, useState } from "react";

interface LinkedInPost {
  id: string;
  post_date: string;
  community: string;
  format: string;
  hook_style: string;
  topic_title: string;
  tool_slug: string;
  tool_url: string;
  blog_url: string | null;
  caption_text: string;
  first_comment_text: string;
  hashtags: string[];
  drive_file_url: string | null;
  post_urn: string | null;
  comment_urn: string | null;
  status: string;
  impressions: number;
  clicks: number;
  reactions: number;
  comments_count: number;
  shares_count: number;
  engagement_rate: number;
  created_at: string;
}

interface CommunityLeader {
  community: string;
  posts: number;
  impressions: number;
  avgEngagementRate: number;
}

interface SummaryData {
  total: number;
  published: number;
  draftReady: number;
  totalImpressions: number;
  totalReactions: number;
  totalComments: number;
  totalClicks: number;
  avgEngagementRate: number;
}

interface TokenHealth {
  status: "ok" | "expiring_soon" | "expired";
  expiresAt: string;
  daysLeft: number;
  hoursLeft: number;
  source: "live_api" | "mint_baseline";
  checkedAt: string | null;
  error: string | null;
}

const COMMUNITY_LABELS: Record<string, string> = {
  designers: "🎨 Designers",
  developers: "💻 Developers",
  finance_ops: "📈 Finance & Ops",
  seo_marketers: "🔍 SEO & Growth",
  pdf_office: "📄 PDF & Office",
  security_privacy: "🛡️ Security & Privacy",
};

const FORMAT_LABELS: Record<string, string> = {
  carousel_pdf: "6-Slide PDF Carousel",
  single_card: "1080×1080 Card",
  video: "Direct-Pitch Video",
  long_video: "Long-Form Video (16:9)",
};

const RENEW_COMMAND = `LINKEDIN_CLIENT_ID="7750ssdip28rg9" LINKEDIN_CLIENT_SECRET="YOUR_PRIMARY_CLIENT_SECRET" python3 scripts/linkedin_oauth_helper.py`;

function clampTitle58(raw?: string | null): string {
  const clean = (raw || "").trim().replace(/\s+/g, " ");
  if (clean.length <= 58) return clean;
  const cut = clean.slice(0, 58).replace(/\s+\S*$/, "");
  return (cut.length >= 20 ? cut : clean.slice(0, 58)).replace(/[.,;:\-—–|\s]+$/, "");
}

function formatCountdown(expiresAt: string, expired: boolean): string {
  if (expired) return "0d 0h 0m (Expired)";
  const diffMs = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / (60 * 24));
  const hours = Math.floor((totalMins % (60 * 24)) / 60);
  const mins = totalMins % 60;
  return `${days}d ${hours}h ${mins}m`;
}

export default function AdminLinkedInPage() {
  const [posts, setPosts] = useState<LinkedInPost[]>([]);
  const [leaderboard, setLeaderboard] = useState<CommunityLeader[]>([]);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [quota, setQuota] = useState<{ requests_used: number; daily_limit: number }>({
    requests_used: 0,
    daily_limit: 500,
  });
  const [deptStatus, setDeptStatus] = useState<{ status?: string; last_result?: string } | null>(null);
  const [tokenHealth, setTokenHealth] = useState<TokenHealth | null>(null);
  const [showRenewModal, setShowRenewModal] = useState(false);
  const [modalDismissed, setModalDismissed] = useState(false);
  const [tick, setTick] = useState(0);

  const [loading, setLoading] = useState(true);
  const [schemaReady, setSchemaReady] = useState(true);

  const [formatOverride, setFormatOverride] = useState("auto");
  const [communityOverride, setCommunityOverride] = useState("auto");
  const [forceRun, setForceRun] = useState(false);
  const [dispatching, setDispatching] = useState(false);
  const [busyPostId, setBusyPostId] = useState<string>("");
  const [banner, setBanner] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string>("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/os/linkedin", { cache: "no-store" });
      if (!r.ok) {
        setBanner(`⚠️ Failed to load LinkedIn dashboard (HTTP ${r.status}).`);
        return;
      }
      const j = await r.json();
      setSchemaReady(j.schemaReady !== false);
      setPosts(j.posts || []);
      setLeaderboard(j.leaderboard || []);
      setSummary(j.summary || null);
      if (j.quota) setQuota(j.quota);
      if (j.department) setDeptStatus(j.department);
      if (j.tokenHealth) {
        setTokenHealth(j.tokenHealth);
        if (
          (j.tokenHealth.status === "expired" || j.tokenHealth.status === "expiring_soon") &&
          !modalDismissed
        ) {
          setShowRenewModal(true);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [modalDismissed]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Update the live token countdown timer every 60 seconds
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  // Close renewal modal on Escape key
  useEffect(() => {
    if (!showRenewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowRenewModal(false);
        setModalDismissed(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showRenewModal]);

  const handleDispatch = async () => {
    setDispatching(true);
    setBanner("");
    try {
      const r = await fetch("/api/admin/os/linkedin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "dispatch",
          format_override: formatOverride,
          community_override: communityOverride,
          force: forceRun,
        }),
      });
      const j = await r.json().catch(() => ({}));
      setBanner(r.ok ? `✅ ${j.message}` : `❌ ${j.error || "Dispatch failed"}`);
      if (r.ok) fetchData();
    } catch (e) {
      setBanner(`❌ ${String(e)}`);
    } finally {
      setDispatching(false);
    }
  };

  const handleMarkPublished = async (id: string) => {
    setBusyPostId(id);
    setBanner("");
    try {
      const r = await fetch("/api/admin/os/linkedin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_published", id }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setBanner("✅ Marked post as published.");
        fetchData();
      } else {
        setBanner(`❌ ${j.error || "Failed to update post status"}`);
      }
    } catch (e) {
      setBanner(`❌ ${String(e)}`);
    } finally {
      setBusyPostId("");
    }
  };

  const handleDeletePost = async (id: string) => {
    if (!window.confirm("Delete this LinkedIn queue entry from Supabase?")) return;
    setBusyPostId(id);
    setBanner("");
    try {
      const r = await fetch("/api/admin/os/linkedin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setBanner("🗑️ Deleted queue entry.");
        fetchData();
      } else {
        setBanner(`❌ ${j.error || "Failed to delete entry"}`);
      }
    } catch (e) {
      setBanner(`❌ ${String(e)}`);
    } finally {
      setBusyPostId("");
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1800);
    } catch {
      setBanner("⚠️ Clipboard permission blocked by browser.");
    }
  };

  // Reference tick so countdown recomputes every minute
  const countdownLabel =
    tokenHealth && tick >= 0
      ? formatCountdown(tokenHealth.expiresAt, tokenHealth.status === "expired")
      : "—";

  const expiryDateLabel = tokenHealth
    ? new Date(tokenHealth.expiresAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "";

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Automatic Token Renewal Popup Modal (triggers <= 30 days left or on token expiry) */}
      {showRenewModal && tokenHealth && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="li-token-modal-title"
          onClick={() => {
            setShowRenewModal(false);
            setModalDismissed(true);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#121426] border border-amber-500/40 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  {tokenHealth.status === "expired"
                    ? "🚨 Action Required — Token Expired"
                    : "⏳ LinkedIn Token Renewal Reminder"}
                </div>
                <h2 id="li-token-modal-title" className="text-lg font-black text-white mt-1">
                  {tokenHealth.status === "expired"
                    ? "LinkedIn Refresh Token Needs Renewal Now"
                    : `LinkedIn Refresh Token Expires in ${tokenHealth.daysLeft} Days`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRenewModal(false);
                  setModalDismissed(true);
                }}
                className="text-gray-400 hover:text-white text-sm px-2 py-1"
                aria-label="Close renewal dialog"
              >
                ✕
              </button>
            </div>

            <p className="text-sm text-gray-300 leading-relaxed">
              {tokenHealth.error ||
                `Your 365-day LINKEDIN_REFRESH_TOKEN expires on ${expiryDateLabel} (${countdownLabel} remaining). Re-mint it once in Terminal and update the LINKEDIN_REFRESH_TOKEN secret in GitHub Actions so daily auto-publishing stays uninterrupted.`}
            </p>

            <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3 text-xs text-cyan-300 font-mono break-all">
              {RENEW_COMMAND}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => copyText("renew-cmd", RENEW_COMMAND)}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
              >
                {copiedKey === "renew-cmd" ? "✓ Command Copied" : "Copy Renewal Command"}
              </button>
              <a
                href="https://github.com/mahad-ikram/purstech/settings/secrets/actions"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2BE8] text-xs font-bold text-white"
              >
                Open GitHub Secrets ↗
              </a>
              <button
                type="button"
                onClick={() => {
                  setShowRenewModal(false);
                  setModalDismissed(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-300"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2.5">
            <span>💼</span> LinkedIn Growth Studio
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Daily 13:00 UTC · 6-Community Indirect Carousels, 1080×1080 Cards &amp; Direct-Pitch Videos · 70/30 Learner
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="https://www.linkedin.com/company/122374405/admin/dashboard/"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 transition-all"
          >
            LinkedIn Page Admin ↗
          </a>
          <button
            type="button"
            onClick={fetchData}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 transition-all"
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Live LinkedIn Refresh Token Expiry Timer Bar */}
      {tokenHealth && (
        <div
          className={`rounded-2xl px-4 py-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            tokenHealth.status === "expired"
              ? "bg-red-500/10 border-red-500/40 text-red-200"
              : tokenHealth.status === "expiring_soon"
              ? "bg-amber-500/10 border-amber-500/40 text-amber-200"
              : "bg-[#121426] border-emerald-500/25 text-gray-200"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span
              className={`px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                tokenHealth.status === "expired"
                  ? "bg-red-500/25 text-red-200"
                  : tokenHealth.status === "expiring_soon"
                  ? "bg-amber-500/25 text-amber-200"
                  : "bg-emerald-500/20 text-emerald-300"
              }`}
            >
              {tokenHealth.status === "expired"
                ? "Token Expired"
                : tokenHealth.status === "expiring_soon"
                ? "Renew Soon"
                : "Token Active"}
            </span>
            <span className="font-semibold text-white">
              Refresh Token Timer: <span className="text-cyan-300 font-mono">{countdownLabel}</span>
            </span>
            <span className="text-gray-400">
              · Expires {expiryDateLabel} ({tokenHealth.source === "live_api" ? "Live LinkedIn TTL" : "365d Mint Timer"})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowRenewModal(true)}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex-shrink-0"
          >
            Renewal Guide
          </button>
        </div>
      )}

      {!schemaReady && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 text-sm text-amber-200">
          Run <code className="bg-black/40 px-1.5 py-0.5 rounded">supabase/phase5_linkedin_engine.sql</code> in Supabase SQL Editor to activate LinkedIn tracking.
        </div>
      )}

      {banner && (
        <div className="bg-[#121426] border border-purple-500/30 rounded-xl px-4 py-3 text-sm text-gray-100">
          {banner}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#121426] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Total Posts</div>
          <div className="text-2xl font-black mt-1">{summary?.total ?? 0}</div>
          <div className="text-xs text-gray-400 mt-1">
            <span className="text-green-400 font-semibold">{summary?.published ?? 0} live</span> ·{" "}
            <span className="text-amber-300 font-semibold">{summary?.draftReady ?? 0} draft-ready</span>
          </div>
        </div>
        <div className="bg-[#121426] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Impressions</div>
          <div className="text-2xl font-black mt-1">{(summary?.totalImpressions ?? 0).toLocaleString()}</div>
          <div className="text-xs text-gray-400 mt-1">
            {summary?.totalReactions ?? 0} reactions · {summary?.totalComments ?? 0} comments
          </div>
        </div>
        <div className="bg-[#121426] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Avg Engagement</div>
          <div className="text-2xl font-black text-cyan-400 mt-1">
            {((summary?.avgEngagementRate ?? 0) * 100).toFixed(2)}%
          </div>
          <div className="text-xs text-gray-400 mt-1">Weighted 70/30 learner score</div>
        </div>
        <div className="bg-[#121426] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-gray-400 font-semibold uppercase tracking-wider">API Quota Today</div>
          <div className="text-2xl font-black mt-1">
            {quota.requests_used} <span className="text-sm text-gray-500 font-semibold">/ {quota.daily_limit}</span>
          </div>
          <div className="text-xs text-gray-400 mt-1 truncate">
            {deptStatus?.last_result || "Ready for next run"}
          </div>
        </div>
      </div>

      {/* Manual Dispatch Bar */}
      <div className="bg-[#121426] border border-white/10 rounded-2xl p-5">
        <div className="text-xs font-bold uppercase tracking-wider text-purple-300 mb-3">
          Manual CEO Dispatch (GitHub Actions)
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={formatOverride}
            onChange={(e) => setFormatOverride(e.target.value)}
            className="bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
          >
            <option value="auto">Format: Auto (Weekly Cadence)</option>
            <option value="carousel_pdf">6-Slide PDF Carousel</option>
            <option value="single_card">1080×1080 Single Card</option>
            <option value="video">Direct-Pitch Video</option>
            <option value="long_video">Long-Form Video (16:9 · Spotlight v3)</option>
          </select>

          <select
            value={communityOverride}
            onChange={(e) => setCommunityOverride(e.target.value)}
            className="bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
          >
            <option value="auto">Community: Auto (70/30 Learner)</option>
            {Object.entries(COMMUNITY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <label className="flex items-center gap-2 text-xs text-gray-300 px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={forceRun}
              onChange={(e) => setForceRun(e.target.checked)}
              className="rounded accent-[#6C3AFF]"
            />
            Force (bypass same-day guard)
          </label>

          <button
            type="button"
            onClick={handleDispatch}
            disabled={dispatching}
            className="ml-auto px-4 py-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2BE8] disabled:opacity-50 text-sm font-bold text-white shadow-lg shadow-violet-900/30 transition-all"
          >
            {dispatching ? "Dispatching..." : "▶ Generate / Publish Now"}
          </button>
        </div>
      </div>

      {/* 70/30 Community Engagement Leaderboard */}
      <div className="bg-[#121426] border border-white/10 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-purple-300">
            70/30 Adaptive Community Engagement Weights
          </h2>
          <span className="text-xs text-gray-500">Top performers receive 70% exploit priority</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {leaderboard.map((c, idx) => (
            <div
              key={c.community}
              className="bg-[#0A0A14] border border-white/5 rounded-xl p-3.5 flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-bold text-white">
                  {COMMUNITY_LABELS[c.community] || c.community}
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {c.posts} posts · {c.impressions.toLocaleString()} impr
                </div>
              </div>
              <div className="text-right">
                <div className={`text-sm font-black ${idx === 0 && c.avgEngagementRate > 0 ? "text-green-400" : "text-cyan-400"}`}>
                  {(c.avgEngagementRate * 100).toFixed(2)}%
                </div>
                <div className="text-[10px] text-gray-500 uppercase">Eng. Rate</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Generated Posts Queue & 1-Click Copy Desk */}
      <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-wider text-purple-300">
          Generated Packs &amp; Publishing Queue ({posts.length})
        </h2>

        {loading ? (
          <div className="text-sm text-gray-500 py-8 text-center">Loading LinkedIn posts...</div>
        ) : posts.length === 0 ? (
          <div className="text-sm text-gray-500 py-8 text-center">
            No posts logged yet. Click <strong>Generate / Publish Now</strong> above to create your first pack.
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map((p) => {
              const isOpen = expandedId === p.id;
              const isBusy = busyPostId === p.id;
              return (
                <div
                  key={p.id}
                  className="bg-[#0A0A14] border border-white/10 rounded-xl p-4 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            p.status === "published"
                              ? "bg-green-500/20 text-green-300 border border-green-500/30"
                              : p.status === "draft_ready"
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              : "bg-red-500/20 text-red-300 border border-red-500/30"
                          }`}
                        >
                          {p.status}
                        </span>
                        {p.status === "published" && p.post_urn && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              p.comment_urn
                                ? "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                                : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                            }`}
                          >
                            {p.comment_urn ? "✓ 1st Comment Live" : "⚠ 1st Comment Missing"}
                          </span>
                        )}
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300">
                          {FORMAT_LABELS[p.format] || p.format}
                        </span>
                        <span className="text-[11px] text-gray-400">
                          {COMMUNITY_LABELS[p.community] || p.community} · {p.post_date}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-white">{p.topic_title}</div>
                      <div className="text-xs text-gray-500">
                        Tool: <span className="text-cyan-400">/tools/{p.tool_slug}</span>
                        {p.impressions > 0 && (
                          <span className="ml-3 text-gray-300">
                            {p.impressions.toLocaleString()} impr · {p.reactions} likes · {p.comments_count} comments
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {p.drive_file_url && (
                        <a
                          href={p.drive_file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-xs font-semibold text-cyan-300"
                        >
                          Drive Pack ↗
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => copyText(`ttl-${p.id}`, clampTitle58(p.topic_title))}
                        className="px-3 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-xs font-semibold text-purple-200"
                      >
                        {copiedKey === `ttl-${p.id}` ? "✓ Title" : "Copy Title (≤58)"}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(`cap-${p.id}`, p.caption_text)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200"
                      >
                        {copiedKey === `cap-${p.id}` ? "✓ Copied" : "Copy Caption"}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(`cmt-${p.id}`, p.first_comment_text)}
                        className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200"
                      >
                        {copiedKey === `cmt-${p.id}` ? "✓ Copied" : "Copy 1st Comment"}
                      </button>
                      {p.status === "draft_ready" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleMarkPublished(p.id)}
                          className="px-3 py-1.5 rounded-lg bg-green-500/15 hover:bg-green-500/25 disabled:opacity-50 border border-green-500/30 text-xs font-semibold text-green-300"
                        >
                          {isBusy ? "Saving..." : "Mark Posted"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDeletePost(p.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 disabled:opacity-50 border border-red-500/20 text-xs font-semibold text-red-300"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : p.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-gray-400"
                      >
                        {isOpen ? "Hide" : "Preview"}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/5">
                      <div className="bg-[#121426] rounded-lg p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                          Link-Free Main Caption
                        </div>
                        <pre className="text-xs text-gray-200 whitespace-pre-wrap font-sans leading-relaxed">
                          {p.caption_text}
                        </pre>
                      </div>
                      <div className="bg-[#121426] rounded-lg p-3">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                          Automated First-Comment CTA
                        </div>
                        <pre className="text-xs text-cyan-200 whitespace-pre-wrap font-sans leading-relaxed">
                          {p.first_comment_text}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
