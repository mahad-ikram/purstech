import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sb = createAdminClient();
    const [snapsRes, eventsRes, baselinesRes, oppsRes] = await Promise.all([
      sb
        .from("seo_health_snapshots")
        .select("*")
        .order("snapshot_date", { ascending: false })
        .limit(30),
      sb
        .from("seo_drift_events")
        .select("*")
        .order("resolved", { ascending: true })
        .order("created_at", { ascending: false })
        .limit(50),
      sb
        .from("seo_drift_baselines")
        .select("url, snapshot, updated_at")
        .order("url", { ascending: true })
        .limit(50),
      sb
        .from("gsc_opportunities")
        .select("*")
        .order("impressions", { ascending: false })
        .limit(300),
    ]);

    const snapshots = snapsRes.error ? [] : (snapsRes.data ?? []);
    const driftEvents = eventsRes.error ? [] : (eventsRes.data ?? []);
    const baselines = baselinesRes.error ? [] : (baselinesRes.data ?? []);
    const allOpps = oppsRes.error ? [] : (oppsRes.data ?? []);

    const sxoOpportunities = allOpps.filter((o: { intent_bucket?: string }) => o.intent_bucket === "sxo_ctr_rewrite");
    const genaiPages = allOpps.filter((o: { intent_bucket?: string }) => o.intent_bucket === "genai_page");
    const bingKeywords = allOpps.filter((o: { intent_bucket?: string }) => o.intent_bucket === "bing_keyword");
    const latest = snapshots[0] ?? null;
    const bingFromGeo = Boolean((latest as { geo_summary?: { bing_configured?: boolean } } | null)?.geo_summary?.bing_configured);

    return NextResponse.json({
      latest,
      snapshots,
      driftEvents,
      baselines,
      sxoOpportunities,
      genaiPages,
      bingKeywords,
      bingConfigured: Boolean(process.env.BING_WEBMASTER_API_KEY) || bingFromGeo || bingKeywords.length > 0,
    });
  } catch (e: unknown) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load SEO Sentinel telemetry" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const sb = createAdminClient();

    if (body.kind === "drift_event" && body.id !== undefined && body.id !== null) {
      const { error } = await sb
        .from("seo_drift_events")
        .update({ resolved: Boolean(body.resolved ?? true) })
        .eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    if (body.kind === "opportunity" && body.id !== undefined && body.id !== null && body.status) {
      // Matches SQL CHECK constraint in phase4a_os_upgrade.sql: ('open', 'pr_opened', 'optimized', 'ignored')
      const allowed = new Set(["open", "pr_opened", "optimized", "ignored"]);
      if (!allowed.has(String(body.status))) {
        return NextResponse.json({ error: "Invalid opportunity status" }, { status: 400 });
      }
      const { error } = await sb
        .from("gsc_opportunities")
        .update({ status: String(body.status) })
        .eq("id", body.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Provide kind ('drift_event' | 'opportunity') and id" }, { status: 400 });
  } catch (e: unknown) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Update failed" },
      { status: 500 }
    );
  }
}
