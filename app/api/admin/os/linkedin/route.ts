import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const COMMUNITIES = [
  "designers",
  "developers",
  "finance_ops",
  "seo_marketers",
  "pdf_office",
  "security_privacy",
] as const;

const ALLOWED_FORMATS = new Set(["auto", "carousel_pdf", "single_card", "video", "long_video"]);
const ALLOWED_COMMUNITIES = new Set(["auto", ...COMMUNITIES]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Known 365-day token mint baseline (Dec 11, 2026) used until the next workflow run writes live API TTL
const DEFAULT_TOKEN_EXPIRES_AT = "2027-12-11T10:12:00.000Z";
const WARN_DAYS_THRESHOLD = 30;

interface TokenHealth {
  status: "ok" | "expiring_soon" | "expired";
  expiresAt: string;
  daysLeft: number;
  hoursLeft: number;
  source: "live_api" | "mint_baseline";
  checkedAt: string | null;
  error: string | null;
}

function computeTokenHealth(
  posts: Array<Record<string, unknown>>,
  deptLastResult: string | null
): TokenHealth {
  let expiresAt = DEFAULT_TOKEN_EXPIRES_AT;
  let source: "live_api" | "mint_baseline" = "mint_baseline";
  let checkedAt: string | null = null;
  let errorMsg: string | null = null;

  for (const p of posts) {
    const slides = p.slides_json as Record<string, unknown> | null;
    const th = slides && typeof slides === "object" ? (slides._token_health as Record<string, unknown> | undefined) : undefined;
    if (th && typeof th === "object") {
      if (typeof th.refresh_token_expires_at === "string" && th.refresh_token_expires_at) {
        expiresAt = th.refresh_token_expires_at;
        source = "live_api";
      }
      if (typeof th.checked_at === "string") checkedAt = th.checked_at;
      if (typeof th.error === "string" && th.error) errorMsg = th.error;
      break;
    }
  }

  const lastRes = (deptLastResult || "").toLowerCase();
  const explicitExpired =
    lastRes.includes("[token_expired]") ||
    lastRes.includes("token refresh failed") ||
    Boolean(errorMsg && errorMsg.toLowerCase().includes("token refresh failed"));

  const parsedExp = new Date(expiresAt).getTime();
  const safeExpMs = Number.isFinite(parsedExp) ? parsedExp : new Date(DEFAULT_TOKEN_EXPIRES_AT).getTime();
  if (!Number.isFinite(parsedExp)) expiresAt = DEFAULT_TOKEN_EXPIRES_AT;
  const diffMs = safeExpMs - Date.now();
  const totalHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
  const daysLeft = Math.floor(totalHours / 24);
  const hoursLeft = totalHours % 24;

  let status: "ok" | "expiring_soon" | "expired" = "ok";
  if (explicitExpired || diffMs <= 0) {
    status = "expired";
  } else if (daysLeft <= WARN_DAYS_THRESHOLD) {
    status = "expiring_soon";
  }

  return {
    status,
    expiresAt,
    daysLeft: explicitExpired ? 0 : daysLeft,
    hoursLeft: explicitExpired ? 0 : hoursLeft,
    source,
    checkedAt,
    error: explicitExpired ? errorMsg || "LinkedIn refresh token expired or was revoked." : null,
  };
}

export async function GET() {
  try {
    const sb = createAdminClient();
    const today = new Date().toISOString().slice(0, 10);

    const [postsRes, deptRes, quotaRes] = await Promise.all([
      sb
        .from("linkedin_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40),
      sb
        .from("company_departments")
        .select("*")
        .eq("id", "linkedin_growth")
        .maybeSingle(),
      sb
        .from("api_quota_ledger")
        .select("*")
        .eq("provider", "linkedin")
        .eq("metric_date", today)
        .maybeSingle(),
    ]);

    if (postsRes.error?.code === "42P01") {
      return NextResponse.json({ schemaReady: false, posts: [], leaderboard: [], summary: null, tokenHealth: null });
    }

    const posts = postsRes.data ?? [];
    const published = posts.filter((p) => p.status === "published");
    const draftReady = posts.filter((p) => p.status === "draft_ready");
    const totalImpressions = posts.reduce((acc, p) => acc + Number(p.impressions || 0), 0);
    const totalReactions = posts.reduce((acc, p) => acc + Number(p.reactions || 0), 0);
    const totalComments = posts.reduce((acc, p) => acc + Number(p.comments_count || 0), 0);
    const totalClicks = posts.reduce((acc, p) => acc + Number(p.clicks || 0), 0);
    const scoredPosts = posts.filter((p) => Number(p.engagement_rate || 0) > 0);
    const avgEngagementRate =
      scoredPosts.length > 0
        ? scoredPosts.reduce((acc, p) => acc + Number(p.engagement_rate || 0), 0) / scoredPosts.length
        : 0;

    const leaderboard = COMMUNITIES.map((community) => {
      const cPosts = posts.filter((p) => p.community === community);
      const cImps = cPosts.reduce((acc, p) => acc + Number(p.impressions || 0), 0);
      const cScored = cPosts.filter((p) => Number(p.engagement_rate || 0) > 0);
      const cAvgEr =
        cScored.length > 0
          ? cScored.reduce((acc, p) => acc + Number(p.engagement_rate || 0), 0) / cScored.length
          : 0;
      return {
        community,
        posts: cPosts.length,
        impressions: cImps,
        avgEngagementRate: Number(cAvgEr.toFixed(4)),
      };
    }).sort((a, b) => b.avgEngagementRate - a.avgEngagementRate || b.posts - a.posts);

    const tokenHealth = computeTokenHealth(
      posts as Array<Record<string, unknown>>,
      (deptRes.data?.last_result as string | null) ?? null
    );

    return NextResponse.json({
      schemaReady: true,
      posts,
      leaderboard,
      department: deptRes.data ?? null,
      quota: quotaRes.data ?? { requests_used: 0, daily_limit: 500, status: "ok" },
      tokenHealth,
      summary: {
        total: posts.length,
        published: published.length,
        draftReady: draftReady.length,
        totalImpressions,
        totalReactions,
        totalComments,
        totalClicks,
        avgEngagementRate: Number(avgEngagementRate.toFixed(4)),
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to load LinkedIn dashboard data." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "dispatch");
    const sb = createAdminClient();

    if (action === "mark_published") {
      const id = String(body?.id || "");
      if (!UUID_RE.test(id)) {
        return NextResponse.json({ error: "Valid post UUID is required." }, { status: 400 });
      }
      const { data, error } = await sb
        .from("linkedin_posts")
        .update({ status: "published", updated_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, post: data });
    }

    if (action === "delete") {
      const id = String(body?.id || "");
      if (!UUID_RE.test(id)) {
        return NextResponse.json({ error: "Valid post UUID is required." }, { status: 400 });
      }
      const { error } = await sb.from("linkedin_posts").delete().eq("id", id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, deletedId: id });
    }

    // Default action: dispatch linkedin-daily-growth.yml via GitHub Actions API
    const pat = process.env.GITHUB_PAT;
    const repo = process.env.PURSTECH_GITHUB_REPO || "mahad-ikram/purstech";
    if (!pat) {
      return NextResponse.json(
        { error: "GITHUB_PAT is not set in Vercel Environment Variables." },
        { status: 400 }
      );
    }

    const rawFmt = String(body?.format_override || "auto");
    const rawComm = String(body?.community_override || "auto");
    const formatOverride = ALLOWED_FORMATS.has(rawFmt) ? rawFmt : "auto";
    const communityOverride = ALLOWED_COMMUNITIES.has(rawComm) ? rawComm : "auto";
    const forceStr = Boolean(body?.force) ? "true" : "false";

    const ghRes = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/linkedin-daily-growth.yml/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${pat}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify({
          ref: "main",
          inputs: {
            format_override: formatOverride,
            community_override: communityOverride,
            dry_run: "false",
            force: forceStr,
          },
        }),
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!ghRes.ok) {
      const txt = await ghRes.text();
      return NextResponse.json(
        { error: `GitHub Actions dispatch failed (${ghRes.status}): ${txt.slice(0, 240)}` },
        { status: 502 }
      );
    }

    const now = new Date().toISOString();
    await Promise.all([
      sb
        .from("company_departments")
        .update({ status: "running", updated_at: now })
        .eq("id", "linkedin_growth"),
      sb.from("company_tasks").insert({
        department_id: "linkedin_growth",
        sub_department: "Manual CEO Dispatch",
        task_type: "workflow_dispatch",
        title: `Dispatched linkedin-daily-growth.yml (${formatOverride} / ${communityOverride})`,
        status: "building",
        updated_at: now,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      message: `Dispatched LinkedIn Growth Engine (${formatOverride} / ${communityOverride})`,
    });
  } catch {
    return NextResponse.json({ error: "LinkedIn action failed." }, { status: 500 });
  }
}
