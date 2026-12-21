"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AdminDataTable from "@/components/admin/AdminDataTable";
import GeminiDirectorStudio from "@/components/admin/GeminiDirectorStudio";
import SpotlightV3Studio from "@/components/admin/SpotlightV3Studio";

type StudioTab = "archive" | "spotlight" | "director" | "launch";
type ChannelFilter = "all" | "cinema_v2" | "youtube" | "linkedin" | "launch" | "blog_media";

interface UgcRow {
  id?: string | number;
  tool_slug: string;
  title?: string;
  status: string;
  ffprobe_ok?: boolean;
  drive_url?: string | null;
  supabase_staging_url?: string | null;
  yt_url?: string | null;
  ig_url?: string | null;
  fb_url?: string | null;
  pinterest_url?: string | null;
  created_at: string;
}

interface LinkedInRow {
  id: string;
  tool_slug: string;
  topic_title: string;
  format: string;
  community: string;
  status: string;
  drive_file_url?: string | null;
  post_urn?: string | null;
  caption_text?: string;
  first_comment_text?: string;
  youtube_title?: string;
  youtube_cta?: string;
  created_at: string;
}

interface CinemaStoryboardRow {
  id: string;
  tool_slug: string;
  tool_name: string;
  status: string;
  arc_id: string;
  ratios: string;
  youtube_template?: "cinema_v2" | "agency_v7" | "spotlight_v3";
  linkedin_template?: "cinema_v2" | "agency_v7" | "spotlight_v3";
  drive_url?: string | null;
  youtube_url?: string | null;
  video_format?: "short" | "long";
  style_theme?: string | null;
  youtube_title?: string;
  youtube_cta?: string;
  linkedin_caption?: string;
  linkedin_first_comment?: string;
  created_at: string;
}

interface BlogMediaItem {
  slug: string;
  title: string;
  heroSource: string;
  discoverScore: number;
  infographicImage: string | null;
  primaryToolSlug: string | null;
  updatedISO: string;
  videoEmbed?: { ytUrl?: string; orientation?: string } | null;
}

interface BlogVideoRequestRow {
  tool_slug: string;
  blog_slug: string;
  tool_name: string;
  impressions: number;
  status: string;
  yt_url?: string | null;
  updated_at?: string;
}

interface StudioItem {
  id: string;
  channel: "youtube" | "linkedin" | "launch" | "cinema_v2" | "blog_media";
  matchesChannels: Array<"cinema_v2" | "youtube" | "linkedin" | "launch" | "blog_media">;
  title: string;
  tool_slug: string;
  blog_slug?: string;
  formatLabel: string;
  community?: string;
  status: string;
  ffprobe_ok?: boolean;
  drive_url?: string | null;
  yt_url?: string | null;
  ig_url?: string | null;
  fb_url?: string | null;
  pinterest_url?: string | null;
  supabase_staging_url?: string | null;
  caption_text?: string;
  first_comment_text?: string;
  youtube_title?: string;
  youtube_cta?: string;
  post_urn?: string | null;
  created_at: string;
}

const FORMAT_BADGE: Record<string, string> = {
  carousel_pdf: "Carousel PDF",
  single_card: "1080×1080 Card",
  video: "LinkedIn Video",
};

function safeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function safeTimeMs(iso?: string | null): number {
  if (!iso) return 0;
  const ts = new Date(iso).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

function formatCreated(iso?: string | null): string {
  const ts = safeTimeMs(iso);
  return ts > 0 ? new Date(ts).toLocaleString() : "—";
}

export default function AdminCreativePage() {
  const [activeTab, setActiveTab] = useState<StudioTab>("archive");
  const [channel, setChannel] = useState<ChannelFilter>("all");
  const [ugcRows, setUgcRows] = useState<UgcRow[]>([]);
  const [liRows, setLiRows] = useState<LinkedInRow[]>([]);
  const [cinemaRows, setCinemaRows] = useState<CinemaStoryboardRow[]>([]);
  const [blogMediaRows, setBlogMediaRows] = useState<BlogMediaItem[]>([]);
  const [blogVideoRequests, setBlogVideoRequests] = useState<BlogVideoRequestRow[]>([]);
  const [approvalMode, setApprovalMode] = useState<string>("smart_window");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedKey, setCopiedKey] = useState("");
  const [skippingTool, setSkippingTool] = useState("");

  // Launch Film Generator controls (scoped cleanly to Launch Films tab)
  const [launchRatios, setLaunchRatios] = useState("1x1,9x16");
  const [launchHook, setLaunchHook] = useState("Too many logins. Too many paywalls.");
  const [launchTagline, setLaunchTagline] = useState("78+ Free Browser Tools · Zero Uploads");
  const [renderingLaunch, setRenderingLaunch] = useState(false);
  const [launchBanner, setLaunchBanner] = useState("");

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [ovRes, liRes, sbRes, bmRes] = await Promise.all([
        fetch("/api/admin/os/overview", { cache: "no-store" }),
        fetch("/api/admin/os/linkedin", { cache: "no-store" }),
        fetch("/api/admin/creative/storyboard", { cache: "no-store" }),
        fetch("/api/admin/os/blog-media", { cache: "no-store" }),
      ]);
      const errs: string[] = [];
      if (ovRes.ok) {
        const ov = await ovRes.json().catch(() => ({}));
        setUgcRows(Array.isArray(ov?.ugcVideos) ? ov.ugcVideos : []);
        setBlogVideoRequests(Array.isArray(ov?.blogVideoRequests) ? ov.blogVideoRequests : []);
      } else {
        errs.push(`Video feed HTTP ${ovRes.status}`);
      }
      if (liRes.ok) {
        const li = await liRes.json().catch(() => ({}));
        setLiRows(Array.isArray(li?.posts) ? li.posts : []);
      } else {
        errs.push(`LinkedIn feed HTTP ${liRes.status}`);
      }
      if (sbRes.ok) {
        const sb = await sbRes.json().catch(() => ({}));
        setCinemaRows(Array.isArray(sb?.storyboards) ? sb.storyboards : []);
        if (sb?.settings?.approval_mode) setApprovalMode(sb.settings.approval_mode);
      }
      if (bmRes.ok) {
        const bm = await bmRes.json().catch(() => ({}));
        setBlogMediaRows(Array.isArray(bm?.posts) ? bm.posts : []);
      } else {
        errs.push(`Blog media feed HTTP ${bmRes.status}`);
      }
      if (errs.length > 0) setErrorMsg(errs.join(" · "));
    } catch (e) {
      setErrorMsg(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleSkipVideoRequest = async (toolSlug: string) => {
    setSkippingTool(toolSlug);
    try {
      const r = await fetch("/api/admin/os/blog-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "skip_video_request", toolSlug }),
      });
      if (r.ok) {
        await fetchAll();
      } else {
        const j = await r.json().catch(() => ({}));
        setErrorMsg(j?.error || `Failed to clear video slot (HTTP ${r.status})`);
      }
    } catch (e) {
      setErrorMsg(String(e));
    } finally {
      setSkippingTool("");
    }
  };

  const handleRenderLaunchFilm = async () => {
    setRenderingLaunch(true);
    setLaunchBanner("");
    try {
      const r = await fetch("/api/admin/os/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departmentId: "creative_ugc",
          workflowFile: "render-launch-film.yml",
          inputs: {
            ratios: launchRatios,
            headline_hook: launchHook.trim() || "Too many logins. Too many paywalls.",
            tagline: launchTagline.trim() || "78+ Free Browser Tools · Zero Uploads",
          },
        }),
      });
      const j = await r.json().catch(() => ({}));
      setLaunchBanner(
        r.ok
          ? `✅ Launch Film render queued (${launchRatios}) — archives straight to 5 TB Google Drive (0 MB Supabase Storage) in ~2–3 min.`
          : `❌ ${j.error || "Dispatch failed"}`
      );
    } catch (e) {
      setLaunchBanner(`❌ ${String(e)}`);
    } finally {
      setRenderingLaunch(false);
    }
  };

  const pendingReviewCount = useMemo(
    () => cinemaRows.filter((r) => r.status === "pending_review").length,
    [cinemaRows]
  );

  const activeVideoRequests = useMemo(
    () => blogVideoRequests.filter((r) => r.status !== "skipped"),
    [blogVideoRequests]
  );

  const allItems = useMemo<StudioItem[]>(() => {
    const videoItems: StudioItem[] = ugcRows.map((r, idx) => {
      const isLaunch = r.tool_slug === "purstech-launch";
      const ch = isLaunch ? "launch" : "youtube";
      return {
        id: `${isLaunch ? "lf" : "yt"}-${r.id ?? idx}`,
        channel: ch,
        matchesChannels: [ch],
        title: r.title || r.tool_slug,
        tool_slug: r.tool_slug,
        formatLabel: isLaunch ? "6-Beat Launch Film" : "YouTube Short · Agency v7",
        status: r.status || "queued",
        ffprobe_ok: r.ffprobe_ok,
        drive_url: r.drive_url,
        yt_url: r.yt_url,
        ig_url: r.ig_url,
        fb_url: r.fb_url,
        pinterest_url: r.pinterest_url,
        supabase_staging_url: r.supabase_staging_url,
        created_at: r.created_at,
      };
    });

    const liItems: StudioItem[] = liRows.map((r) => ({
      id: `li-${r.id}`,
      channel: "linkedin",
      matchesChannels: ["linkedin"],
      title: r.topic_title || r.tool_slug,
      tool_slug: r.tool_slug,
      formatLabel: FORMAT_BADGE[r.format] || r.format,
      community: r.community,
      status: r.status || "draft_ready",
      drive_url: r.drive_file_url,
      caption_text: r.caption_text,
      first_comment_text: r.first_comment_text,
      post_urn: r.post_urn,
      created_at: r.created_at,
    }));

    const cinemaItems: StudioItem[] = cinemaRows
      .filter(
        (r) =>
          (r.status === "rendered" || r.status === "rendering" || Boolean(r.drive_url)) &&
          (r.youtube_template === "cinema_v2" || r.linkedin_template === "cinema_v2" || Boolean(r.drive_url))
      )
      .map((r) => {
        const matches: Array<"cinema_v2" | "youtube" | "linkedin"> = ["cinema_v2"];
        if (r.youtube_template === "cinema_v2" || r.youtube_template === "spotlight_v3") matches.push("youtube");
        if (r.linkedin_template === "cinema_v2" || r.linkedin_template === "spotlight_v3") matches.push("linkedin");
        return {
          id: `cv2-${r.id}`,
          channel: "cinema_v2",
          matchesChannels: matches,
          title: r.linkedin_template === "spotlight_v3" ? `${r.tool_name} · ${r.style_theme || "Spotlight v3"}` : `${r.tool_name} (${r.arc_id})`,
          tool_slug: r.tool_slug,
          formatLabel: r.linkedin_template === "spotlight_v3" ? `Spotlight v3 · ${r.video_format === "long" ? "Long 16:9" : r.ratios || "9x16,1x1,16x9"}` : `Cinema v2 · ${r.ratios || "9x16"}`,
          status: r.status,
          drive_url: r.drive_url,
          yt_url: r.youtube_url,
          caption_text: r.linkedin_caption,
          first_comment_text: r.linkedin_first_comment,
          youtube_title: r.youtube_title,
          youtube_cta: r.youtube_cta,
          created_at: r.created_at,
        };
      });

    const blogItems: StudioItem[] = blogMediaRows.map((b) => ({
      id: `bm-${b.slug}`,
      channel: "blog_media",
      matchesChannels: ["blog_media"],
      title: b.title,
      tool_slug: b.primaryToolSlug || b.slug,
      blog_slug: b.slug,
      formatLabel: `${b.heroSource} · Discover ${b.discoverScore}/100${b.infographicImage ? " · Guide ✓" : ""}`,
      status: b.discoverScore >= 80 ? "published" : "draft_ready",
      yt_url: b.videoEmbed?.ytUrl || null,
      created_at: b.updatedISO,
    }));

    return [...cinemaItems, ...videoItems, ...liItems, ...blogItems].sort(
      (a, b) => safeTimeMs(b.created_at) - safeTimeMs(a.created_at)
    );
  }, [ugcRows, liRows, cinemaRows, blogMediaRows]);

  const counts = useMemo(
    () => ({
      all: allItems.filter((i) => i.channel !== "blog_media").length,
      cinema_v2: allItems.filter((i) => i.matchesChannels.includes("cinema_v2")).length,
      youtube: allItems.filter((i) => i.matchesChannels.includes("youtube")).length,
      linkedin: allItems.filter((i) => i.matchesChannels.includes("linkedin")).length,
      launch: allItems.filter((i) => i.matchesChannels.includes("launch")).length,
      blog_media: allItems.filter((i) => i.matchesChannels.includes("blog_media")).length,
    }),
    [allItems]
  );

  const filteredItems = useMemo(() => {
    if (activeTab === "launch") return allItems.filter((item) => item.matchesChannels.includes("launch"));
    if (channel === "all") return allItems.filter((item) => item.channel !== "blog_media");
    return allItems.filter((item) => item.matchesChannels.includes(channel));
  }, [allItems, activeTab, channel]);

  const copyText = async (key: string, text?: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1600);
    } catch {
      setErrorMsg("Clipboard permission blocked by browser.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Clean Header + Top-Level Workspace Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-extrabold text-white">Creative &amp; UGC Studio</h1>
            <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              5 TB Drive · 0 MB Supabase
            </span>
            <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
              {approvalMode === "smart_window"
                ? "⏱️ Smart Window"
                : approvalMode === "full_autopilot"
                ? "⚡ Full Autopilot"
                : "🛑 Manual Gate"}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Organized workspace for Cinema v2 AI Director, YouTube &amp; LinkedIn cross-channel archive, Blog Media, and 6-Beat Launch Films.
          </p>
        </div>

        {/* Primary Workspace Tabs */}
        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex items-center gap-1 bg-[#121426] border border-white/10 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setActiveTab("archive")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "archive"
                  ? "bg-white/15 text-white shadow-sm"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              📦 Content Archive ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("spotlight")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "spotlight"
                  ? "bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] text-white shadow-md"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              ⚡ Spotlight v3 + Long-Form
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("director")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === "director"
                  ? "bg-gradient-to-r from-[#7C3AED] to-[#23CFEE] text-white shadow-md"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              ✨ AI Director Studio
              {pendingReviewCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-amber-400 text-black">
                  {pendingReviewCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("launch")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === "launch"
                  ? "bg-cyan-600 text-white shadow-md"
                  : "text-gray-400 hover:text-white hover:bg-white/5"
              }`}
            >
              🎬 Launch Films ({counts.launch})
            </button>
          </div>

          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-50 border border-white/10 text-xs font-semibold text-gray-200 transition-all"
          >
            {loading ? "Loading..." : "↻ Refresh"}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-200">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* WORKSPACE 0: SPOTLIGHT V3 + LONG-FORM STUDIO */}
      {activeTab === "spotlight" && <SpotlightV3Studio onDispatched={fetchAll} />}

      {/* WORKSPACE 1: AI DIRECTOR STUDIO */}
      {activeTab === "director" && <GeminiDirectorStudio onDispatched={fetchAll} />}

      {/* WORKSPACE 2: LAUNCH FILMS */}
      {activeTab === "launch" && (
        <div className="space-y-5">
          <div className="bg-[#121426] border border-cyan-500/25 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  🎬 Render 6-Beat Launch Film (FlowUp Style · 5 TB Drive Archive)
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Renders 24s beat-synced MP4s on GitHub Actions and archives directly to your 5 TB Google Drive.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <select
                value={launchRatios}
                onChange={(e) => setLaunchRatios(e.target.value)}
                className="bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="1x1,9x16">1×1 (LinkedIn) + 9×16 (Shorts)</option>
                <option value="16x9">16×9 Widescreen (Product Hunt / YT)</option>
                <option value="1x1,9x16,16x9">All 3 Cuts (1×1 + 9×16 + 16×9)</option>
                <option value="9x16">9×16 Vertical Only</option>
              </select>

              <input
                type="text"
                value={launchHook}
                onChange={(e) => setLaunchHook(e.target.value)}
                placeholder="Beat 1 Problem Hook"
                className="bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500"
              />

              <input
                type="text"
                value={launchTagline}
                onChange={(e) => setLaunchTagline(e.target.value)}
                placeholder="Beat 5 Payoff Tagline"
                className="bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500"
              />

              <button
                type="button"
                onClick={handleRenderLaunchFilm}
                disabled={renderingLaunch}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6C3AFF] to-cyan-500 hover:opacity-95 disabled:opacity-50 text-xs font-bold text-white shadow-lg shadow-violet-900/30 transition-all"
              >
                {renderingLaunch ? "Queuing Render..." : "▶ Render Launch Film"}
              </button>
            </div>

            {launchBanner && (
              <div className="bg-[#0A0A14] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-gray-200">
                {launchBanner}
              </div>
            )}
          </div>
        </div>
      )}

      {/* WORKSPACE 3: CONTENT ARCHIVE */}
      {(activeTab === "archive" || activeTab === "launch") && (
        <div className="space-y-4">
          {activeTab === "archive" && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex flex-wrap items-center gap-1.5 bg-[#121426] border border-white/10 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setChannel("all")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    channel === "all"
                      ? "bg-[#6C3AFF] text-white shadow-md shadow-violet-900/40"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  All ({counts.all})
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("cinema_v2")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    channel === "cinema_v2"
                      ? "bg-gradient-to-r from-[#7C3AED] to-[#23CFEE] text-white shadow-md"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  ✨ Cinema v2 ({counts.cinema_v2})
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("youtube")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    channel === "youtube"
                      ? "bg-red-600 text-white shadow-md shadow-red-900/40"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  ▶ YouTube ({counts.youtube})
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("linkedin")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    channel === "linkedin"
                      ? "bg-[#0A66C2] text-white shadow-md shadow-blue-900/40"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  💼 LinkedIn ({counts.linkedin})
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("launch")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    channel === "launch"
                      ? "bg-cyan-600 text-white shadow-md shadow-cyan-900/40"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  🎬 Launch Films ({counts.launch})
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("blog_media")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    channel === "blog_media"
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-900/40"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  📝 Blog Media ({counts.blog_media})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("director")}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED]/20 to-[#23CFEE]/20 hover:from-[#7C3AED]/30 hover:to-[#23CFEE]/30 border border-violet-500/30 text-xs font-bold text-cyan-200 transition-all"
              >
                ✨ Open AI Director {pendingReviewCount > 0 ? `(${pendingReviewCount} Pending)` : "→"}
              </button>
            </div>
          )}

          {/* Priority 3-Slot Blog Video Requests Queue (visible in Blog Media tab) */}
          {activeTab === "archive" && channel === "blog_media" && (
            <div className="bg-[#121426] border border-emerald-500/25 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    🎬 Blog Video Priority Queue (3-Slot Cap · 0 MB Supabase)
                  </h2>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    High-impression blog tools queued for YouTube video generation via <code>public.blog_video_requests</code>.
                  </p>
                </div>
                <Link
                  href="/admin/blog"
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold border border-emerald-500/30"
                >
                  Open Blog Media Studio →
                </Link>
              </div>

              {activeVideoRequests.length === 0 ? (
                <div className="text-xs text-gray-400 bg-[#0A0A14] border border-white/10 rounded-xl px-3.5 py-3">
                  No active blog video requests queued. Queue a tool video from{" "}
                  <Link href="/admin/blog" className="text-[#00D4FF] underline">
                    /admin/blog
                  </Link>{" "}
                  or let Editorial Autopilot fill up to 3 slots automatically.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {activeVideoRequests.slice(0, 6).map((req) => (
                    <div
                      key={req.tool_slug}
                      className="bg-[#0A0A14] border border-white/10 rounded-xl p-3 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-white truncate">
                            {req.tool_name || req.tool_slug}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              req.status === "published"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : req.status === "rendering"
                                ? "bg-cyan-500/20 text-cyan-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-cyan-300 mt-1">/tools/{req.tool_slug}</div>
                        <div className="font-mono text-[10px] text-gray-500 truncate">
                          Blog: /blog/{req.blog_slug}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
                        <span className="text-[10px] text-gray-400">
                          {req.impressions > 0 ? `${req.impressions.toLocaleString()} impr` : "Manual priority"}
                        </span>
                        {req.status === "queued" && (
                          <button
                            type="button"
                            disabled={skippingTool === req.tool_slug}
                            onClick={() => handleSkipVideoRequest(req.tool_slug)}
                            className="text-[10px] font-bold text-rose-300 hover:underline disabled:opacity-50"
                          >
                            {skippingTool === req.tool_slug ? "Clearing..." : "Clear Slot"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <AdminDataTable<StudioItem>
            key={`${activeTab}-${channel}`}
            title={
              activeTab === "launch"
                ? "6-Beat PursTech Launch Films (5 TB Drive)"
                : channel === "cinema_v2"
                ? "Cinema Engine v2 Renders (5 TB Drive Archive)"
                : channel === "youtube"
                ? "YouTube Shorts (Agency v7 + Cinema v2 9×16)"
                : channel === "linkedin"
                ? "LinkedIn Packs & Cinema v2 1×1 Videos"
                : channel === "blog_media"
                ? "Blog Discover Visuals, Infographics & Linked Videos"
                : "All Published & Archived Content"
            }
            subtitle="Filter by date range, platform, or tool slug; open 5 TB Drive archives, YouTube Shorts, Blog Media Studio, or copy captions directly."
            rows={filteredItems}
            defaultPageSize={12}
            dateAccessor={(r) => r.created_at}
            searchKeys={(r) => `${r.channel} ${r.formatLabel} ${r.community || ""} ${r.tool_slug} ${r.blog_slug || ""} ${r.title} ${r.status}`}
            emptyText={loading ? "Loading studio feeds..." : "No generated content found for this filter yet."}
            columns={[
              {
                key: "title",
                label: "Content & Tool",
                render: (r) => (
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          r.channel === "cinema_v2"
                            ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
                            : r.channel === "youtube"
                            ? "bg-red-500/20 text-red-300 border border-red-500/30"
                            : r.channel === "launch"
                            ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                            : r.channel === "blog_media"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                        }`}
                      >
                        {r.channel === "cinema_v2"
                          ? channel === "linkedin"
                            ? "LinkedIn · Cinema v2 1×1"
                            : channel === "youtube"
                            ? "YouTube · Cinema v2 9×16"
                            : r.formatLabel
                          : r.channel === "youtube"
                          ? "YouTube"
                          : r.channel === "launch"
                          ? "Launch Film"
                          : r.channel === "blog_media"
                          ? r.formatLabel
                          : `LinkedIn · ${r.formatLabel}`}
                      </span>
                      <span className="font-semibold text-white">{r.title}</span>
                    </div>
                    <div className="text-[11px] font-mono text-cyan-300 mt-0.5">
                      {r.channel === "launch"
                        ? "https://www.purstech.com"
                        : r.channel === "blog_media" && r.blog_slug
                        ? `/blog/${r.blog_slug}`
                        : `/tools/${r.tool_slug}`}
                      {r.community && <span className="text-gray-500 font-sans ml-2">· {r.community}</span>}
                    </div>
                  </div>
                ),
              },
              {
                key: "status",
                label: "Status",
                render: (r) => (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {r.ffprobe_ok && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300">
                        ffprobe ✓
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        r.status === "published" || r.status === "rendered"
                          ? "bg-purple-500/20 text-purple-300"
                          : r.status === "draft_ready"
                          ? "bg-amber-500/20 text-amber-300"
                          : r.status === "qa_passed" || r.status === "rendering"
                          ? "bg-cyan-500/20 text-cyan-300"
                          : r.status === "failed"
                          ? "bg-red-500/20 text-red-300"
                          : "bg-gray-500/20 text-gray-300"
                      }`}
                    >
                      {r.channel === "blog_media"
                        ? r.status === "published"
                          ? "Discover Ready"
                          : "Needs Upgrade"
                        : r.status}
                    </span>
                  </div>
                ),
              },
              {
                key: "links",
                label: "Archives & Platforms",
                render: (r) => (
                  <div className="flex flex-wrap gap-1.5">
                    {r.channel === "blog_media" && r.blog_slug && (
                      <>
                        <Link
                          href={`/blog/${r.blog_slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        >
                          Live Article
                        </Link>
                        <Link
                          href="/admin/blog"
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#6C3AFF]/25 text-purple-200 hover:bg-[#6C3AFF]/40"
                        >
                          Media Studio
                        </Link>
                      </>
                    )}
                    {safeHttpUrl(r.drive_url) && (
                      <a
                        href={safeHttpUrl(r.drive_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-500/20 text-blue-300 hover:bg-blue-500/30"
                      >
                        Google Drive
                      </a>
                    )}
                    {safeHttpUrl(r.yt_url) && (
                      <a
                        href={safeHttpUrl(r.yt_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-500/20 text-red-300 hover:bg-red-500/30"
                      >
                        YouTube Video
                      </a>
                    )}
                    {safeHttpUrl(r.ig_url) && (
                      <a
                        href={safeHttpUrl(r.ig_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-pink-500/20 text-pink-300 hover:bg-pink-500/30"
                      >
                        Instagram
                      </a>
                    )}
                    {safeHttpUrl(r.fb_url) && (
                      <a
                        href={safeHttpUrl(r.fb_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30"
                      >
                        Facebook
                      </a>
                    )}
                    {safeHttpUrl(r.pinterest_url) && (
                      <a
                        href={safeHttpUrl(r.pinterest_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                      >
                        Pinterest
                      </a>
                    )}
                    {safeHttpUrl(r.supabase_staging_url) && (
                      <a
                        href={safeHttpUrl(r.supabase_staging_url) ?? "#"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30"
                      >
                        Preview MP4
                      </a>
                    )}
                    {channel !== "youtube" && (r.channel === "linkedin" || r.channel === "cinema_v2") && r.caption_text && (
                      <button
                        type="button"
                        onClick={() => copyText(`cap-${r.id}`, r.caption_text)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/10 text-gray-200 hover:bg-white/20"
                      >
                        {copiedKey === `cap-${r.id}` ? "✓ Caption" : "Copy Caption"}
                      </button>
                    )}
                    {channel !== "youtube" && (r.channel === "linkedin" || r.channel === "cinema_v2") && r.first_comment_text && (
                      <button
                        type="button"
                        onClick={() => copyText(`cmt-${r.id}`, r.first_comment_text)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/10 text-gray-200 hover:bg-white/20"
                      >
                        {copiedKey === `cmt-${r.id}` ? "✓ 1st Comment" : "Copy 1st Comment"}
                      </button>
                    )}
                    {channel === "youtube" && r.channel === "cinema_v2" && r.youtube_title && (
                      <button
                        type="button"
                        onClick={() => copyText(`ytt-${r.id}`, r.youtube_title)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-200 hover:bg-red-500/25"
                      >
                        {copiedKey === `ytt-${r.id}` ? "✓ YT Title" : "Copy YT Title"}
                      </button>
                    )}
                    {channel === "youtube" && r.channel === "cinema_v2" && r.youtube_cta && (
                      <button
                        type="button"
                        onClick={() => copyText(`ytc-${r.id}`, r.youtube_cta)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-500/15 text-red-200 hover:bg-red-500/25"
                      >
                        {copiedKey === `ytc-${r.id}` ? "✓ YT CTA" : "Copy YT CTA"}
                      </button>
                    )}
                    {(r.channel === "linkedin" || r.matchesChannels.includes("linkedin")) && (
                      <Link
                        href="/admin/linkedin"
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-500/20 text-sky-300 hover:bg-sky-500/30"
                      >
                        LinkedIn Studio
                      </Link>
                    )}
                  </div>
                ),
              },
              {
                key: "time",
                label: "Created",
                align: "right",
                render: (r) => <span className="font-mono text-gray-400">{formatCreated(r.created_at)}</span>,
              },
            ]}
          />
        </div>
      )}
    </div>
  );
}
