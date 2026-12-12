"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

interface VideoEmbed {
  videoId: string;
  ytUrl: string;
  title: string;
  thumbnailUrl: string;
  uploadDateISO: string;
  durationISO?: string;
  orientation: "16:9" | "9:16";
}

interface BlogMediaPost {
  slug: string;
  title: string;
  category: string;
  source: "static" | "editorial_draft";
  publishedAt: string;
  updatedAt: string;
  words: number;
  faqCount: number;
  hasTable: boolean;
  heroImage: string | null;
  heroSource: string;
  hasSidecar: boolean;
  infographicImage: string | null;
  videoEmbed: VideoEmbed | null;
  discoverScore: number;
  primaryToolSlug: string | null;
  primaryToolName: string | null;
  matchedYtUrl: string | null;
  videoRequestStatus: string | null;
}

interface BlogMediaKpis {
  totalPosts: number;
  discoverReadyCount: number;
  inHouseVisualsCount: number;
  youtubeLinkedCount: number;
  legacyLeftCount: number;
  unsyncedYtMatches: number;
  queuedVideoRequestsCount: number;
  maxVideoQueueSlots: number;
  supabaseStorageMb: number;
}

type StatusFilter = "all" | "needs_upgrade" | "in_house" | "has_video" | "no_video";

const SOURCE_LABELS: Record<string, { label: string; cls: string }> = {
  in_house_ui: { label: "Live UI", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" },
  in_house_runware: { label: "Runware", cls: "bg-violet-500/20 text-violet-300 border-violet-500/30" },
  in_house_vector: { label: "Studio", cls: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30" },
  pixabay: { label: "Pixabay", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  legacy: { label: "Legacy PNG", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};

const IN_HOUSE_SET = new Set(["in_house_ui", "in_house_runware", "in_house_vector"]);

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export default function AdminBlogPage() {
  const [posts, setPosts] = useState<BlogMediaPost[]>([]);
  const [kpis, setKpis] = useState<BlogMediaKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("All");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const fetchStudio = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/os/blog-media", { cache: "no-store" });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setBanner({ type: "err", text: data?.error || `HTTP ${r.status}` });
      } else {
        setPosts(Array.isArray(data?.posts) ? data.posts : []);
        setKpis(data?.kpis ?? null);
        setBanner((prev) => (prev?.type === "err" ? null : prev));
      }
    } catch (e) {
      setBanner({ type: "err", text: String(e) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudio();
  }, [fetchStudio]);

  const runAction = async (key: string, payload: Record<string, unknown>) => {
    setBusyKey(key);
    setBanner(null);
    try {
      const r = await fetch("/api/admin/os/blog-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setBanner({ type: "err", text: data?.error || `Action failed (HTTP ${r.status})` });
      } else {
        setBanner({ type: "ok", text: data?.message || "Action dispatched." });
        if (payload.action === "queue_video") {
          await fetchStudio();
        }
      }
    } catch (e) {
      setBanner({ type: "err", text: String(e) });
    } finally {
      setBusyKey("");
    }
  };

  const categories = useMemo(() => {
    return ["All", ...Array.from(new Set(posts.map((p) => p.category))).sort()];
  }, [posts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (cat !== "All" && p.category !== cat) return false;
      if (statusFilter === "needs_upgrade" && IN_HOUSE_SET.has(p.heroSource)) return false;
      if (statusFilter === "in_house" && !IN_HOUSE_SET.has(p.heroSource)) return false;
      if (statusFilter === "has_video" && !p.videoEmbed?.videoId) return false;
      if (statusFilter === "no_video" && Boolean(p.videoEmbed?.videoId)) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.slug.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [posts, cat, statusFilter, search]);

  return (
    <div className="space-y-6 text-white max-w-7xl mx-auto">
      {/* Header + Bulk Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-black tracking-tight">Blog &amp; Discover Media Studio</h1>
            <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              $0.00/mo · 0 MB Supabase
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Unified static + approved editorial drafts with 1280×720 in-house Discover visuals, workflow infographics, and privacy-mode YouTube embeds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyKey !== "" || loading || (kpis !== null && kpis.legacyLeftCount === 0)}
            onClick={() => runAction("batch-5", { action: "dispatch_backfill", mode: "batch", limit: 5 })}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#6C3AFF] to-cyan-500 hover:opacity-95 disabled:opacity-50 text-xs font-bold text-white shadow-lg shadow-violet-900/30 transition-all"
          >
            {busyKey === "batch-5"
              ? "Queuing Backfill..."
              : kpis && kpis.legacyLeftCount === 0
              ? "✓ All Upgraded"
              : "⚡ Backfill Next 5"}
          </button>

          <button
            type="button"
            disabled={busyKey !== "" || loading || (kpis !== null && kpis.unsyncedYtMatches === 0)}
            onClick={() => runAction("sync-videos", { action: "dispatch_backfill", mode: "sync_videos" })}
            className="px-3.5 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/35 disabled:opacity-50 text-xs font-bold text-red-200 transition-all"
          >
            {busyKey === "sync-videos"
              ? "Syncing..."
              : kpis && kpis.unsyncedYtMatches === 0
              ? "✓ Videos Synced"
              : `▶ Sync Matched Videos${kpis && kpis.unsyncedYtMatches > 0 ? ` (${kpis.unsyncedYtMatches})` : ""}`}
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={fetchStudio}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200"
          >
            {loading ? "Loading..." : "↻ Refresh"}
          </button>

          <Link
            href="/blog"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
          >
            View Live Blog →
          </Link>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`rounded-xl px-4 py-3 text-xs border ${
            banner.type === "ok"
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          {banner.type === "ok" ? "✅ " : "⚠️ "}
          {banner.text}
        </div>
      )}

      {/* 5-Card KPI Bar */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">Discover-Ready (≥80)</div>
          <div className="text-2xl font-black text-emerald-400 mt-1">
            {kpis ? `${kpis.discoverReadyCount}/${kpis.totalPosts}` : "—"}
          </div>
        </div>
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">In-House Visuals</div>
          <div className="text-2xl font-black text-[#00D4FF] mt-1">
            {kpis ? `${kpis.inHouseVisualsCount}/${kpis.totalPosts}` : "—"}
          </div>
        </div>
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">YouTube Linked</div>
          <div className="text-2xl font-black text-red-400 mt-1">
            {kpis ? kpis.youtubeLinkedCount : "—"}
          </div>
          {kpis && kpis.queuedVideoRequestsCount > 0 && (
            <div className="text-[10px] text-amber-300 mt-0.5">
              {kpis.queuedVideoRequestsCount}/{kpis.maxVideoQueueSlots} queued{" "}
              <Link href="/admin/creative" className="underline text-[#00D4FF]">
                Manage →
              </Link>
            </div>
          )}
        </div>
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">Legacy Left</div>
          <div className="text-2xl font-black text-amber-300 mt-1">
            {kpis ? kpis.legacyLeftCount : "—"}
          </div>
        </div>
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">Supabase Storage</div>
          <div className="text-2xl font-black text-purple-300 mt-1">0 MB</div>
          <div className="text-[10px] text-gray-500 mt-0.5">Git WebP + YouTube CDN</div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 text-xs">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search title or slug..."
          className="flex-1 rounded-xl bg-[#13131F] border border-white/10 px-3.5 py-2.5 text-white placeholder-gray-500"
        />
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="rounded-xl bg-[#13131F] border border-white/10 px-3.5 py-2.5 text-white"
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="rounded-xl bg-[#13131F] border border-white/10 px-3.5 py-2.5 text-white"
        >
          <option value="all">All Visual States</option>
          <option value="needs_upgrade">Needs In-House Upgrade</option>
          <option value="in_house">In-House Upgraded ✓</option>
          <option value="has_video">Has YouTube Embed</option>
          <option value="no_video">Missing Video</option>
        </select>
      </div>

      {/* Blog Media Studio Table */}
      <div className="rounded-2xl bg-[#13131F] border border-white/10 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-gray-400">
            <tr>
              <th className="p-3.5">Visual &amp; Article</th>
              <th className="p-3.5">Discover</th>
              <th className="p-3.5">Video / Embed</th>
              <th className="p-3.5">Verified Tool CTA</th>
              <th className="p-3.5 text-right">Studio Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading && posts.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray-400">
                  Loading unified blog registry &amp; Discover media sidecars...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray-400">
                  No blog posts match your current filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const srcBadge = SOURCE_LABELS[p.heroSource] ?? {
                  label: p.heroSource,
                  cls: "bg-white/10 text-gray-300 border-white/15",
                };
                const scoreCls =
                  p.discoverScore >= 85
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                    : p.discoverScore >= 60
                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                    : "bg-rose-500/15 text-rose-300 border-rose-500/30";
                const regenKey = `regen-${p.slug}`;
                const queueKey = `queue-${p.slug}`;

                return (
                  <tr key={p.slug} className="hover:bg-white/[0.02] align-middle">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-20 h-[45px] rounded-lg overflow-hidden bg-[#0A0A14] border border-white/10 shrink-0 flex items-center justify-center">
                          {p.heroImage ? (
                            <img
                              src={p.heroImage}
                              alt={p.title}
                              width={80}
                              height={45}
                              loading="lazy"
                              className="w-full h-full object-cover"
                              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                            />
                          ) : (
                            <span className="text-[10px] text-gray-500">No img</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${srcBadge.cls}`}>
                              {srcBadge.label}
                            </span>
                            {p.source === "editorial_draft" && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                Auto Draft
                              </span>
                            )}
                            <span className="font-bold text-white truncate max-w-[340px]" title={p.title}>
                              {p.title}
                            </span>
                          </div>
                          <div className="font-mono text-[11px] text-gray-500 mt-0.5">
                            /blog/{p.slug} · {p.words}w · {p.faqCount} FAQs
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="p-3.5">
                      <div className="flex flex-col gap-1 items-start">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${scoreCls}`}>
                          {p.discoverScore}/100
                        </span>
                        <span className="text-[10px] text-gray-400">
                          {p.infographicImage ? "Infographic ✓" : "No infographic"}
                        </span>
                      </div>
                    </td>

                    <td className="p-3.5">
                      {p.videoEmbed?.videoId && safeHttpUrl(p.videoEmbed.ytUrl) ? (
                        <a
                          href={safeHttpUrl(p.videoEmbed.ytUrl) ?? "#"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30"
                        >
                          ▶ {p.videoEmbed.orientation} Linked
                        </a>
                      ) : p.matchedYtUrl ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                          YT Ready · Click Sync
                        </span>
                      ) : p.videoRequestStatus === "queued" || p.videoRequestStatus === "rendering" ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          ⏳ {p.videoRequestStatus}
                        </span>
                      ) : (
                        <span className="text-gray-500 text-[11px]">None</span>
                      )}
                    </td>

                    <td className="p-3.5">
                      {p.primaryToolSlug ? (
                        <Link
                          href={`/tools/${p.primaryToolSlug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[11px] text-[#00D4FF] hover:underline"
                        >
                          /tools/{p.primaryToolSlug}
                        </Link>
                      ) : (
                        <span className="text-gray-500 text-[11px]">—</span>
                      )}
                    </td>

                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          type="button"
                          disabled={busyKey !== ""}
                          onClick={() =>
                            runAction(regenKey, {
                              action: "dispatch_backfill",
                              mode: "single",
                              slug: p.slug,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#6C3AFF]/25 hover:bg-[#6C3AFF]/40 text-purple-200 border border-[#6C3AFF]/40 disabled:opacity-50"
                        >
                          {busyKey === regenKey ? "Queuing..." : "Regenerate"}
                        </button>

                        {!p.videoEmbed?.videoId &&
                          !p.matchedYtUrl &&
                          p.primaryToolSlug &&
                          p.videoRequestStatus !== "queued" &&
                          p.videoRequestStatus !== "rendering" && (
                            <button
                              type="button"
                              disabled={busyKey !== ""}
                              onClick={() =>
                                runAction(queueKey, {
                                  action: "queue_video",
                                  blogSlug: p.slug,
                                  toolSlug: p.primaryToolSlug,
                                })
                              }
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/30 disabled:opacity-50"
                            >
                              {busyKey === queueKey ? "..." : "+ Queue Video"}
                            </button>
                          )}

                        <Link
                          href={`/blog/${p.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white/5 hover:bg-white/10 text-[#00D4FF]"
                        >
                          Open →
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
