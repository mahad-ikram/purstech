import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import {
  getAllBlogPosts,
  getBlogMediaManifest,
  getBlogPostBySlug,
  type BlogMediaSidecar,
  type BlogVideoEmbed,
} from "@/lib/blog-registry.server";
import { PURSTECH_TOOL_CATALOG } from "@/lib/distilled-vault";

export const dynamic = "force-dynamic";

const SAFE_SLUG_RE = /^[a-z0-9-]{2,120}$/;
const SAFE_REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const YT_ID_RE = /(?:youtube\.com\/(?:shorts\/|watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
const IN_HOUSE_SOURCES = new Set(["in_house_ui", "in_house_runware", "in_house_vector"]);
const MAX_VIDEO_QUEUE_SLOTS = 3;

interface VideoRequestRow {
  tool_slug: string;
  blog_slug: string;
  tool_name: string;
  impressions: number;
  status: string;
  yt_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface UgcVideoRow {
  tool_slug: string;
  yt_url?: string | null;
  status?: string;
  created_at?: string;
}

function estimateFallbackDiscoverScore(
  heroImage: string | undefined,
  heroSource: string | undefined,
  hasInfographic: boolean,
  hasTool: boolean,
  hasVideo: boolean
): number {
  let score = 0;
  if (heroImage) {
    if (heroSource && IN_HOUSE_SOURCES.has(heroSource)) {
      score += heroSource === "in_house_vector" ? 55 : 60;
    } else if (heroImage.endsWith(".webp") && heroImage.startsWith("/blog/")) {
      score += 45;
    } else {
      score += 20; // legacy /blog-images/*.png
    }
  }
  if (hasInfographic) score += 15;
  if (hasTool) score += 15;
  if (hasVideo) score += 10;
  return Math.min(100, score);
}

export async function GET() {
  try {
    const posts = getAllBlogPosts();
    const manifest: Record<string, BlogMediaSidecar> = getBlogMediaManifest();

    let videoRequests: VideoRequestRow[] = [];
    let ugcVideos: UgcVideoRow[] = [];
    let supabaseConnected = false;

    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const sb = createAdminClient();
        const [reqRes, ugcRes] = await Promise.all([
          sb
            .from("blog_video_requests")
            .select("tool_slug,blog_slug,tool_name,impressions,status,yt_url,created_at,updated_at")
            .order("impressions", { ascending: false })
            .limit(50),
          sb
            .from("ugc_video_queue")
            .select("tool_slug,yt_url,status,created_at")
            .not("yt_url", "is", null)
            .neq("status", "failed")
            .order("created_at", { ascending: false })
            .limit(250),
        ]);
        supabaseConnected = true;
        if (!reqRes.error && Array.isArray(reqRes.data)) {
          videoRequests = reqRes.data as VideoRequestRow[];
        }
        if (!ugcRes.error && Array.isArray(ugcRes.data)) {
          ugcVideos = ugcRes.data as UgcVideoRow[];
        }
      } catch {
        // Non-fatal: still return local registry + sidecar data
      }
    }

    const reqByTool = new Map<string, VideoRequestRow>();
    const reqByBlog = new Map<string, VideoRequestRow>();
    for (const r of videoRequests) {
      if (r.tool_slug) reqByTool.set(r.tool_slug, r);
      if (r.blog_slug) reqByBlog.set(r.blog_slug, r);
    }

    const ytByTool = new Map<string, string>();
    for (const u of ugcVideos) {
      const yt = typeof u.yt_url === "string" ? u.yt_url.trim() : "";
      if (u.tool_slug && yt && YT_ID_RE.test(yt) && !ytByTool.has(u.tool_slug)) {
        ytByTool.set(u.tool_slug, yt);
      }
    }

    const items = posts.map((p) => {
      const sidecar = manifest[p.slug];
      const plain = p.content.replace(/<[^>]+>/g, " ");
      const words = plain.trim().split(/\s+/).filter(Boolean).length;
      const primaryTool = p.relatedTools[0] ?? null;
      const primaryToolSlug = sidecar?.relatedToolSlug || primaryTool?.slug || null;

      let matchedYtUrl: string | null = null;
      for (const rt of p.relatedTools) {
        const hit = ytByTool.get(rt.slug);
        if (hit) {
          matchedYtUrl = hit;
          break;
        }
      }
      if (!matchedYtUrl && primaryToolSlug && ytByTool.has(primaryToolSlug)) {
        matchedYtUrl = ytByTool.get(primaryToolSlug) ?? null;
      }

      const vReq =
        (primaryToolSlug ? reqByTool.get(primaryToolSlug) : undefined) ||
        reqByBlog.get(p.slug) ||
        null;

      const heroSource = p.heroSource || (p.heroImage?.startsWith("/blog-images/") ? "legacy" : "pixabay");
      const hasInfographic = Boolean(p.infographicImage);
      const hasVideo = Boolean(p.videoEmbed?.videoId);
      const discoverScore =
        typeof sidecar?.discoverScore === "number"
          ? sidecar.discoverScore
          : estimateFallbackDiscoverScore(
              p.heroImage,
              heroSource,
              hasInfographic,
              Boolean(primaryToolSlug),
              hasVideo
            );

      return {
        slug: p.slug,
        title: p.title,
        category: p.category,
        source: p.source,
        publishedAt: p.publishedAt,
        publishedISO: p.publishedISO,
        updatedAt: p.updatedAt,
        updatedISO: p.updatedISO,
        words,
        faqCount: p.faqs?.length ?? 0,
        hasTable: p.content.includes("<table"),
        heroImage: p.heroImage || null,
        heroSource,
        hasSidecar: Boolean(sidecar),
        infographicImage: p.infographicImage || null,
        videoEmbed: (p.videoEmbed ?? null) as BlogVideoEmbed | null,
        discoverScore,
        primaryToolSlug,
        primaryToolName: primaryTool?.name || null,
        relatedTools: p.relatedTools,
        matchedYtUrl,
        videoRequestStatus: vReq?.status || null,
      };
    });

    const totalPosts = items.length;
    const discoverReadyCount = items.filter((i) => i.discoverScore >= 80).length;
    const inHouseVisualsCount = items.filter((i) => IN_HOUSE_SOURCES.has(i.heroSource)).length;
    const youtubeLinkedCount = items.filter((i) => Boolean(i.videoEmbed?.videoId)).length;
    const legacyLeftCount = items.filter((i) => !IN_HOUSE_SOURCES.has(i.heroSource)).length;
    const unsyncedYtMatches = items.filter((i) => !i.videoEmbed?.videoId && Boolean(i.matchedYtUrl)).length;
    const queuedVideoRequestsCount = videoRequests.filter((r) => r.status === "queued").length;

    return NextResponse.json({
      ok: true,
      supabaseConnected,
      kpis: {
        totalPosts,
        discoverReadyCount,
        inHouseVisualsCount,
        youtubeLinkedCount,
        legacyLeftCount,
        unsyncedYtMatches,
        queuedVideoRequestsCount,
        maxVideoQueueSlots: MAX_VIDEO_QUEUE_SLOTS,
        supabaseStorageMb: 0,
      },
      posts: items,
      videoRequests,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load blog media studio" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
    }
    const action = String(body?.action || "").trim();

    if (action === "dispatch_backfill") {
      const mode = String(body?.mode || "batch").trim();
      if (!["batch", "single", "sync_videos"].includes(mode)) {
        return NextResponse.json({ error: "Invalid backfill mode. Use batch, single, or sync_videos." }, { status: 400 });
      }

      const rawSlug = String(body?.slug || "").trim().toLowerCase();
      if (mode === "single") {
        if (!SAFE_SLUG_RE.test(rawSlug)) {
          return NextResponse.json({ error: "Invalid blog slug format." }, { status: 400 });
        }
        const exists = getBlogPostBySlug(rawSlug);
        if (!exists) {
          return NextResponse.json({ error: `Blog post '${rawSlug}' not found in registry.` }, { status: 404 });
        }
      }

      const parsedLimit = Number.parseInt(String(body?.limit ?? "5"), 10);
      const limit = Number.isNaN(parsedLimit) ? 5 : Math.max(1, Math.min(10, parsedLimit));

      const pat = process.env.GITHUB_PAT;
      if (!pat) {
        return NextResponse.json(
          { error: "GITHUB_PAT is not configured in Vercel Environment Variables." },
          { status: 400 }
        );
      }

      const targetRepo = (process.env.PURSTECH_GITHUB_REPO || "mahad-ikram/purstech").trim();
      if (!SAFE_REPO_RE.test(targetRepo)) {
        return NextResponse.json({ error: "Invalid PURSTECH_GITHUB_REPO configuration." }, { status: 500 });
      }
      const workflowFile = "backfill-discover-images.yml";
      const dispatchPayload = {
        ref: "main",
        inputs: {
          mode,
          slug: mode === "single" ? rawSlug : "",
          limit: String(limit),
        },
      };

      const ghRes = await fetch(
        `https://api.github.com/repos/${targetRepo}/actions/workflows/${workflowFile}/dispatches`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${pat}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
          },
          body: JSON.stringify(dispatchPayload),
          signal: AbortSignal.timeout(15_000),
        }
      );

      if (!ghRes.ok) {
        const txt = await ghRes.text();
        return NextResponse.json(
          { error: `GitHub Actions dispatch failed (${ghRes.status}): ${txt.slice(0, 220)}` },
          { status: 502 }
        );
      }

      // Best-effort audit log in Supabase company_tasks
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        try {
          const sb = createAdminClient();
          const now = new Date().toISOString();
          await sb.from("company_tasks").insert({
            department_id: "editorial",
            sub_department: "Blog & Discover Media Studio",
            task_type: "workflow_dispatch",
            title:
              mode === "single"
                ? `Regenerate Discover visuals for /blog/${rawSlug}`
                : mode === "sync_videos"
                ? "Sync matched YouTube videos to blog sidecars"
                : `Backfill Discover visuals (next ${limit} blogs)`,
            status: "building",
            updated_at: now,
          });
        } catch {
          // Non-fatal
        }
      }

      return NextResponse.json({
        ok: true,
        message:
          mode === "single"
            ? `Queued in-house visual regeneration for /blog/${rawSlug}. A PR will open on GitHub in ~2 min.`
            : mode === "sync_videos"
            ? "Queued YouTube video sidecar sync. A PR will open on GitHub if new matches are verified."
            : `Queued Discover visual backfill for the next ${limit} legacy blogs. A PR will open on GitHub in ~2–3 min.`,
      });
    }

    if (action === "queue_video") {
      const blogSlug = String(body?.blogSlug || "").trim().toLowerCase();
      const toolSlug = String(body?.toolSlug || "").trim().toLowerCase();
      if (!SAFE_SLUG_RE.test(blogSlug) || !SAFE_SLUG_RE.test(toolSlug)) {
        return NextResponse.json({ error: "Valid blogSlug and toolSlug are required." }, { status: 400 });
      }
      const post = getBlogPostBySlug(blogSlug);
      if (!post) {
        return NextResponse.json({ error: `Blog '${blogSlug}' not found.` }, { status: 404 });
      }
      const tool = PURSTECH_TOOL_CATALOG.find((t) => t.slug === toolSlug);
      if (!tool) {
        return NextResponse.json({ error: `Tool '${toolSlug}' not found in PursTech catalog.` }, { status: 404 });
      }

      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return NextResponse.json({ error: "Supabase admin credentials are not configured." }, { status: 503 });
      }
      const sb = createAdminClient();
      const [{ data: existingRow }, { data: existingQueued }, { data: existingUgc }] = await Promise.all([
        sb.from("blog_video_requests").select("tool_slug,status").eq("tool_slug", toolSlug).maybeSingle(),
        sb.from("blog_video_requests").select("tool_slug,status").eq("status", "queued"),
        sb
          .from("ugc_video_queue")
          .select("yt_url")
          .eq("tool_slug", toolSlug)
          .not("yt_url", "is", null)
          .neq("status", "failed")
          .limit(1),
      ]);

      const existingYt = Array.isArray(existingUgc) && typeof existingUgc[0]?.yt_url === "string" ? existingUgc[0].yt_url.trim() : "";
      if (existingYt && YT_ID_RE.test(existingYt)) {
        return NextResponse.json(
          {
            error: `A YouTube video already exists for '${toolSlug}'. Click 'Sync Matched Videos' to attach it.`,
          },
          { status: 409 }
        );
      }

      if (existingRow && (existingRow.status === "rendering" || existingRow.status === "published")) {
        return NextResponse.json(
          { error: `Video request for '${toolSlug}' is already ${existingRow.status}.` },
          { status: 409 }
        );
      }

      const queuedList = Array.isArray(existingQueued) ? existingQueued : [];
      const alreadyQueued = queuedList.some((r) => r.tool_slug === toolSlug);
      if (!alreadyQueued && queuedList.length >= MAX_VIDEO_QUEUE_SLOTS) {
        return NextResponse.json(
          {
            error: `Priority queue is full (${MAX_VIDEO_QUEUE_SLOTS}/${MAX_VIDEO_QUEUE_SLOTS} slots). Wait for a video to render or skip one in Creative Studio.`,
          },
          { status: 409 }
        );
      }

      const now = new Date().toISOString();
      const { error } = await sb.from("blog_video_requests").upsert(
        {
          tool_slug: toolSlug,
          blog_slug: blogSlug,
          tool_name: tool.name,
          impressions: Math.min(2_000_000_000, Math.max(0, Number.parseInt(String(body?.impressions ?? "0"), 10) || 0)),
          status: "queued",
          updated_at: now,
        },
        { onConflict: "tool_slug" }
      );

      if (error) {
        return NextResponse.json({ error: `Supabase error: ${error.message}` }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        message: `Queued ${tool.name} (/tools/${toolSlug}) in blog_video_requests for video production.`,
      });
    }

    if (action === "skip_video_request") {
      const toolSlug = String(body?.toolSlug || "").trim().toLowerCase();
      if (!SAFE_SLUG_RE.test(toolSlug)) {
        return NextResponse.json({ error: "Valid toolSlug is required." }, { status: 400 });
      }
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
        return NextResponse.json({ error: "Supabase admin credentials are not configured." }, { status: 503 });
      }
      const sb = createAdminClient();
      const { error } = await sb
        .from("blog_video_requests")
        .update({ status: "skipped", updated_at: new Date().toISOString() })
        .eq("tool_slug", toolSlug)
        .neq("status", "published");

      if (error) {
        return NextResponse.json({ error: `Supabase error: ${error.message}` }, { status: 500 });
      }
      return NextResponse.json({ ok: true, message: `Cleared '${toolSlug}' from priority video queue.` });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Blog media action failed" },
      { status: 500 }
    );
  }
}
