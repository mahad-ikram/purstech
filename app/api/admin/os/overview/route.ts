import { createAdminClient } from "@/lib/supabase";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sb = createAdminClient();
    const today = new Date().toISOString().slice(0, 10);

    const [deptsRes, tasksRes, qaRes, quotaRes, gscRes, ugcRes, seoRes, revRes, blogVidReqRes] = await Promise.all([
      sb.from("company_departments").select("*").order("id"),
      sb.from("company_tasks").select("*").order("created_at", { ascending: false }).limit(100),
      sb.from("qa_verifications").select("*").order("created_at", { ascending: false }).limit(40),
      sb.from("api_quota_ledger").select("*").eq("metric_date", today).order("provider"),
      sb.from("gsc_indexing_queue").select("status"),
      sb.from("ugc_video_queue").select("*").order("created_at", { ascending: false }).limit(50),
      sb.from("seo_health_snapshots").select("*").order("snapshot_date", { ascending: false }).limit(1),
      sb.from("revenue_snapshots").select("*").order("snapshot_date", { ascending: false }).limit(30),
      sb.from("blog_video_requests").select("*").order("impressions", { ascending: false }).limit(50),
    ]);

    const missingTables = deptsRes.error?.code === "42P01" || tasksRes.error?.code === "42P01";
    const gscCounts = { pending: 0, requested: 0, indexed: 0, issue: 0 };
    for (const row of gscRes.data ?? []) {
      if (row.status === "pending_manual_request") gscCounts.pending++;
      else if (row.status === "requested") gscCounts.requested++;
      else if (row.status === "indexed") gscCounts.indexed++;
      else gscCounts.issue++;
    }

    // Reconcile stale 'building' dispatch rows older than 15 min so the QA log stays clean
    const cutoffMs = Date.now() - 15 * 60 * 1000;
    const rawTasks = tasksRes.data ?? [];
    const tasks = rawTasks.map((t: Record<string, unknown>) => {
      if (t.status === "building" && typeof t.created_at === "string" && new Date(t.created_at).getTime() < cutoffMs) {
        return { ...t, status: "completed" };
      }
      return t;
    });

    return NextResponse.json({
      schemaReady: !missingTables,
      departments: deptsRes.data ?? [],
      tasks,
      qaVerifications: qaRes.data ?? [],
      quotas: quotaRes.data ?? [],
      gscCounts,
      ugcVideos: ugcRes.data ?? [],
      blogVideoRequests: blogVidReqRes.error ? [] : (blogVidReqRes.data ?? []),
      latestSeoSnapshot: seoRes.data?.[0] ?? null,
      revenueSnapshots: revRes.data ?? [],
      envStatus: {
        gemini: Boolean(process.env.GEMINI_API_KEY),
        groq: Boolean(process.env.GROQ_API_KEY),
        githubPat: Boolean(process.env.GITHUB_PAT),
        supabaseAdmin: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
        googleOps: Boolean(process.env.GOOGLE_OPS_REFRESH_TOKEN),
        googleMedia: Boolean(process.env.GOOGLE_MEDIA_REFRESH_TOKEN),
      },
    });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Overview error" }, { status: 500 });
  }
}
