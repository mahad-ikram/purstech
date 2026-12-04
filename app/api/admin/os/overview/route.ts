import { createAdminClient } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const sb = createAdminClient();
    const today = new Date().toISOString().slice(0, 10);

    const [deptsRes, tasksRes, qaRes, quotaRes, gscRes, ugcRes, seoRes, revRes] = await Promise.all([
      sb.from("company_departments").select("*").order("id"),
      sb.from("company_tasks").select("*").order("created_at", { ascending: false }).limit(25),
      sb.from("qa_verifications").select("*").order("created_at", { ascending: false }).limit(20),
      sb.from("api_quota_ledger").select("*").eq("metric_date", today).order("provider"),
      sb.from("gsc_indexing_queue").select("status"),
      sb.from("ugc_video_queue").select("*").order("created_at", { ascending: false }).limit(20),
      sb.from("seo_health_snapshots").select("*").order("snapshot_date", { ascending: false }).limit(1),
      sb.from("revenue_snapshots").select("*").order("snapshot_date", { ascending: false }).limit(14),
    ]);

    const missingTables = deptsRes.error?.code === "42P01" || tasksRes.error?.code === "42P01";
    const gscCounts = { pending: 0, requested: 0, indexed: 0, issue: 0 };
    for (const row of gscRes.data ?? []) {
      if (row.status === "pending_manual_request") gscCounts.pending++;
      else if (row.status === "requested") gscCounts.requested++;
      else if (row.status === "indexed") gscCounts.indexed++;
      else gscCounts.issue++;
    }

    return NextResponse.json({
      schemaReady: !missingTables,
      departments: deptsRes.data ?? [],
      tasks: tasksRes.data ?? [],
      qaVerifications: qaRes.data ?? [],
      quotas: quotaRes.data ?? [],
      gscCounts,
      ugcVideos: ugcRes.data ?? [],
      latestSeoSnapshot: seoRes.data?.[0] ?? null,
      revenueSnapshots: revRes.data ?? [],
      envStatus: {
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
        groqConfigured: Boolean(process.env.GROQ_API_KEY),
        githubPatConfigured: Boolean(process.env.GITHUB_PAT),
        supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      },
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
