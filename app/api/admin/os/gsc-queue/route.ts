import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const sb = createAdminClient();
    const { data, error } = await sb
      .from("gsc_indexing_queue")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      return NextResponse.json({ schemaReady: error.code !== "42P01", items: [], error: error.message });
    }
    return NextResponse.json({ schemaReady: true, items: data ?? [] });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { url, title, pageType } = await req.json();
    if (!url || !String(url).startsWith("https://")) {
      return NextResponse.json({ error: "Provide a valid https:// URL" }, { status: 400 });
    }
    const sb = createAdminClient();
    const { data, error } = await sb
      .from("gsc_indexing_queue")
      .upsert(
        {
          url: String(url).trim(),
          title: String(title || url).trim(),
          page_type: pageType || (String(url).includes("/blog/") ? "blog" : "tool"),
          status: "pending_manual_request",
        },
        { onConflict: "url" }
      )
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: data });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { id, status, notes } = await req.json();
    if (!id || !status) {
      return NextResponse.json({ error: "id and status are required" }, { status: 400 });
    }
    const sb = createAdminClient();
    const now = new Date().toISOString();
    const update: Record<string, unknown> = { status };
    if (status === "requested") update.requested_at = now;
    if (status === "indexed") update.verified_at = now;
    if (notes !== undefined) update.inspection_notes = notes;

    const { data, error } = await sb
      .from("gsc_indexing_queue")
      .update(update)
      .eq("id", id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ item: data });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
