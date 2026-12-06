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

const ALLOWED_FORMATS = new Set(["auto", "carousel_pdf", "single_card", "video"]);
const ALLOWED_COMMUNITIES = new Set(["auto", ...COMMUNITIES]);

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
      return NextResponse.json({ schemaReady: false, posts: [], leaderboard: [], summary: null });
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

    return NextResponse.json({
      schemaReady: true,
      posts,
      leaderboard,
      department: deptRes.data ?? null,
      quota: quotaRes.data ?? { requests_used: 0, daily_limit: 500, status: "ok" },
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
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action || "dispatch");
    const sb = createAdminClient();

    if (action === "mark_published") {
      const id = String(body.id || "");
      if (!id) {
        return NextResponse.json({ error: "Post id is required" }, { status: 400 });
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
      const id = String(body.id || "");
      if (!id) {
        return NextResponse.json({ error: "Post id is required" }, { status: 400 });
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

    const rawFmt = String(body.format_override || "auto");
    const rawComm = String(body.community_override || "auto");
    const formatOverride = ALLOWED_FORMATS.has(rawFmt) ? rawFmt : "auto";
    const communityOverride = ALLOWED_COMMUNITIES.has(rawComm) ? rawComm : "auto";
    const forceStr = Boolean(body.force) ? "true" : "false";

    // GitHub REST workflow_dispatch expects string values for all inputs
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
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
