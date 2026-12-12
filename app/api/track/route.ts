import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

// POST /api/track
// Body: { slug: string, category: string, sessionId?: string }
//
// Called silently from every tool page on mount.
// Uses service role key — never exposed to the browser.
// Fails silently so it never breaks the tool itself.

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { slug, category, sessionId } = body;

    const SAFE_SLUG_RE = /^[a-z0-9-]{1,80}$/;
    const SAFE_SESSION_RE = /^[a-zA-Z0-9_-]{1,64}$/;
    const cleanSlug = typeof slug === "string" ? slug.toLowerCase().trim() : "";
    if (!SAFE_SLUG_RE.test(cleanSlug)) {
      return NextResponse.json({ ok: false, error: "Invalid slug" }, { status: 400 });
    }
    const rawCat = typeof category === "string" ? category.toLowerCase().trim() : "unknown";
    const cleanCat = SAFE_SLUG_RE.test(rawCat) ? rawCat : "unknown";
    const cleanSession =
      typeof sessionId === "string" && SAFE_SESSION_RE.test(sessionId.trim())
        ? sessionId.trim()
        : null;

    const supabase = createAdminClient();

    const { error } = await supabase.from("tool_uses").insert({
      tool_slug:     cleanSlug,
      tool_category: cleanCat,
      session_id:    cleanSession,
    });

    if (error) {
      console.error("[track] Supabase error:", error.message);
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[track] Unexpected error:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
