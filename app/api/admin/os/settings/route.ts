import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

const DEFAULT_SETTINGS = {
  id: "default",
  global_autonomy_enabled: true,
  enabled_departments: {
    maintenance_seo: true,
    cybersecurity: true,
    editorial: true,
    finance: true,
    creative_ugc: true,
    product_rd: true,
    linkedin_growth: true,
  },
  quota_soft_throttle_pct: 80,
  youtube_publish_mode: "scheduled",
  gsc_target_ctr_pct: 2.0,
};

export async function GET() {
  try {
    const sb = createAdminClient();
    const { data, error } = await sb.from("company_settings").select("*").eq("id", "default").maybeSingle();
    if (error?.code === "42P01") {
      return NextResponse.json({ schemaReady: false, settings: DEFAULT_SETTINGS });
    }
    return NextResponse.json({ schemaReady: true, settings: data ?? DEFAULT_SETTINGS });
  } catch (e: unknown) {
    return NextResponse.json({ schemaReady: false, settings: DEFAULT_SETTINGS, error: String(e) });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sb = createAdminClient();
    const payload = {
      id: "default",
      global_autonomy_enabled: Boolean(body.global_autonomy_enabled),
      enabled_departments: body.enabled_departments || DEFAULT_SETTINGS.enabled_departments,
      quota_soft_throttle_pct: Math.max(50, Math.min(95, Number(body.quota_soft_throttle_pct || 80))),
      youtube_publish_mode: body.youtube_publish_mode === "now" ? "now" : "scheduled",
      gsc_target_ctr_pct: Math.max(0.5, Math.min(15, Number(body.gsc_target_ctr_pct || 2.0))),
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await sb.from("company_settings").upsert(payload, { onConflict: "id" }).select().single();
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, settings: data });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Save failed" }, { status: 500 });
  }
}
