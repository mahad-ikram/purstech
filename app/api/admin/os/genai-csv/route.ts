import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

const REFRESH_DAYS = 7;

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseNum(raw: string): number {
  const s = (raw || "").replace(/[%,$\s,]/g, "").trim();
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export async function GET() {
  try {
    const sb = createAdminClient();
    const { data, error } = await sb
      .from("gsc_opportunities")
      .select("page_url, impressions, clicks, ctr, created_at, status")
      .eq("intent_bucket", "genai_page")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json({ needsRefresh: true, daysSinceUpload: null, lastUploadedAt: null, totalGenAiPages: 0, pages: [] });
    }
    const rows = data ?? [];
    const lastUploadedAt = rows[0]?.created_at || null;
    const daysSinceUpload = lastUploadedAt
      ? Math.floor((Date.now() - new Date(lastUploadedAt).getTime()) / 86400_000)
      : null;
    const needsRefresh = daysSinceUpload === null || daysSinceUpload >= REFRESH_DAYS;

    return NextResponse.json({
      needsRefresh,
      refreshCadenceDays: REFRESH_DAYS,
      daysSinceUpload,
      lastUploadedAt,
      totalGenAiPages: rows.length,
      pages: rows,
    });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed to check GenAI CSV status" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { csvText } = await req.json();
    if (!csvText || typeof csvText !== "string") {
      return NextResponse.json({ error: "csvText is required" }, { status: 400 });
    }
    if (csvText.length > 2 * 1024 * 1024) {
      return NextResponse.json({ error: "CSV payload too large (2 MB max)." }, { status: 413 });
    }
    const cleaned = csvText.replace(/^\uFEFF/, "").trim();
    const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return NextResponse.json({ error: "CSV must include a header row and at least 1 data row." }, { status: 400 });
    }
    if (lines.length > 5001) {
      return NextResponse.json({ error: "CSV exceeds maximum of 5,000 rows." }, { status: 413 });
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const pageIdx = headers.findIndex((h) => h.includes("page") || h.includes("url"));
    const clickIdx = headers.findIndex((h) => h.includes("click"));
    const imprIdx = headers.findIndex((h) => h.includes("impression"));
    const ctrIdx = headers.findIndex((h) => h.includes("ctr"));

    if (pageIdx === -1 || imprIdx === -1) {
      return NextResponse.json(
        { error: "Could not find Pages & Impressions columns. Export 'Pages.csv' from Search Console -> Generative AI." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const dedup = new Map<string, Record<string, unknown>>();
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const pageUrl = (cols[pageIdx] || "").trim();
      if (!pageUrl.startsWith("http")) continue;
      const clicks = clickIdx >= 0 ? Math.round(parseNum(cols[clickIdx])) : 0;
      const impressions = Math.round(parseNum(cols[imprIdx]));
      const ctrPct = ctrIdx >= 0 ? parseNum(cols[ctrIdx]) : impressions > 0 ? (clicks / impressions) * 100 : 0;
      dedup.set(pageUrl, {
        query: "[Generative AI Page]",
        page_url: pageUrl,
        impressions,
        clicks,
        ctr: Number((ctrPct / 100).toFixed(4)),
        position: 1.0,
        intent_bucket: "genai_page",
        status: "open",
        created_at: nowIso,
      });
    }

    const records = Array.from(dedup.values());
    if (records.length === 0) {
      return NextResponse.json({ error: "No valid https:// page rows found in CSV." }, { status: 400 });
    }

    const sb = createAdminClient();
    const { error } = await sb.from("gsc_opportunities").upsert(records, { onConflict: "query,page_url" });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      imported: records.length,
      lastUploadedAt: nowIso,
    });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "CSV import failed" }, { status: 500 });
  }
}
