import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = new Set(["directory", "article", "social", "press", "partner", "other"]);

function isSafePublicHttpsUrl(raw: string): { ok: boolean; url?: URL; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { ok: false, error: "URL must be between 1 and 2048 characters" };
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:") {
      return { ok: false, error: "Only public https:// URLs are allowed" };
    }
    if (u.username || u.password) {
      return { ok: false, error: "Embedded URL credentials are not allowed" };
    }
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    const tld = host.includes(".") ? host.split(".").pop() || "" : "";
    if (
      !host ||
      !/^[a-z]{2,63}$/.test(tld) ||
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".localhost")
    ) {
      return { ok: false, error: "Private, numeric IP, or localhost URLs are not allowed" };
    }
    return { ok: true, url: u };
  } catch {
    return { ok: false, error: "Invalid URL format" };
  }
}

export async function GET() {
  try {
    const sb = createAdminClient();
    const { data, error } = await sb
      .from("seo_backlinks")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      return NextResponse.json({ items: [], error: error.message }, { status: 200 });
    }
    return NextResponse.json({ items: data ?? [] });
  } catch (e: unknown) {
    return NextResponse.json(
      { items: [], error: e instanceof Error ? e.message : "Failed to load backlinks" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    const checked = isSafePublicHttpsUrl(String(body.source_url || ""));
    if (!checked.ok || !checked.url) {
      return NextResponse.json({ error: checked.error || "Invalid source_url" }, { status: 400 });
    }

    const category = ALLOWED_CATEGORIES.has(String(body.category || ""))
      ? String(body.category)
      : "directory";

    const targetRaw = String(body.target_url || "https://www.purstech.com/").trim();
    let targetUrl = "https://www.purstech.com/";
    if (targetRaw.startsWith("https://www.purstech.com/")) {
      targetUrl = targetRaw.slice(0, 500);
    } else if (targetRaw.startsWith("/")) {
      targetUrl = `https://www.purstech.com${targetRaw.slice(0, 450)}`;
    }

    const sb = createAdminClient();
    const { data, error } = await sb
      .from("seo_backlinks")
      .upsert(
        {
          source_url: checked.url.toString(),
          source_domain: checked.url.hostname.replace(/^www\./, ""),
          target_url: targetUrl,
          category,
          notes: body.notes ? String(body.notes).slice(0, 240) : null,
        },
        { onConflict: "source_url" }
      )
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, item: data });
  } catch (e: unknown) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to save backlink" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const idParam = req.nextUrl.searchParams.get("id");
    let rawId: unknown = idParam;
    if (!rawId) {
      const body = await req.json().catch(() => ({}));
      rawId = body.id ?? null;
    }
    const idNum = Number(rawId);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return NextResponse.json({ error: "Provide a valid numeric backlink id" }, { status: 400 });
    }
    const sb = createAdminClient();
    const { error } = await sb.from("seo_backlinks").delete().eq("id", idNum);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Delete failed" },
      { status: 500 }
    );
  }
}
