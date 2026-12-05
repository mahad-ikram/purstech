import { createAdminClient } from "@/lib/supabase";
import { NextRequest, NextResponse } from "next/server";

type CacheEntry = { exp: number; data: unknown };
const CACHE = new Map<string, CacheEntry>();
const TTL_MS = 5 * 60 * 1000;

async function getGoogleAccessToken(refreshEnv: "GOOGLE_OPS_REFRESH_TOKEN" | "GOOGLE_MEDIA_REFRESH_TOKEN"): Promise<string | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";
  const refreshToken = process.env[refreshEnv] || "";
  if (!clientId || !clientSecret || !refreshToken) return null;

  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!r.ok) return null;
  const j = await r.json();
  return j.access_token || null;
}

function toPacificDate(dt: Date): string {
  // Google Search Console & AdSense APIs anchor dates in Pacific Time (prevents UTC midnight 400 errors)
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(dt);
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const d = parts.find((p) => p.type === "day")?.value || "01";
  return `${y}-${m}-${d}`;
}

function resolveDates(range: string, startParam?: string | null, endParam?: string | null) {
  const now = new Date();
  const end = endParam && /^\d{4}-\d{2}-\d{2}$/.test(endParam) ? endParam : toPacificDate(now);
  if (range === "custom" && startParam && /^\d{4}-\d{2}-\d{2}$/.test(startParam)) {
    return { start: startParam, end };
  }
  const daysMap: Record<string, number> = {
    "24h": 2,
    "7d": 7,
    "28d": 28,
    "3m": 90,
    "6m": 180,
    "12m": 365,
    "16m": 480,
  };
  const d = daysMap[range] ?? 28;
  const startDt = new Date(now.getTime() - d * 86400_000);
  return { start: toPacificDate(startDt), end };
}

async function discoverGscSiteUrl(token: string): Promise<string> {
  const r = await fetch("https://www.googleapis.com/webmasters/v3/sites", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (r.ok) {
    const j = await r.json();
    const entries: Array<{ siteUrl: string }> = j.siteEntry || [];
    const domainProp = entries.find((e) => e.siteUrl.toLowerCase() === "sc-domain:purstech.com");
    if (domainProp) return domainProp.siteUrl;
    const wwwProp = entries.find((e) => e.siteUrl.toLowerCase().startsWith("https://www.purstech.com"));
    if (wwwProp) return wwwProp.siteUrl;
    const anyProp = entries.find((e) => e.siteUrl.toLowerCase().includes("purstech.com"));
    if (anyProp) return anyProp.siteUrl;
  }
  return "sc-domain:purstech.com";
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const platform = sp.get("platform") || "gsc";
  const range = sp.get("range") || "28d";
  const regex = (sp.get("regex") || "").trim();
  const regexMode = sp.get("regexMode") === "excludingRegex" ? "excludingRegex" : "includingRegex";
  const mode = sp.get("mode") || "series"; // 'series' | 'queries'
  const { start, end } = resolveDates(range, sp.get("start"), sp.get("end"));

  const cacheKey = `${platform}|${range}|${start}|${end}|${mode}|${regexMode}|${regex}`;
  const hit = CACHE.get(cacheKey);
  if (hit && hit.exp > Date.now()) {
    return NextResponse.json(hit.data);
  }

  try {
    if (platform === "gsc") {
      const token = await getGoogleAccessToken("GOOGLE_OPS_REFRESH_TOKEN");
      if (!token) {
        return NextResponse.json({
          error: "Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET & GOOGLE_OPS_REFRESH_TOKEN to Vercel Environment Variables to view live Search Console graphs.",
          series: [],
          rows: [],
        });
      }
      const siteUrl = await discoverGscSiteUrl(token);
      const endpoint = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`;

      if (mode === "queries") {
        const body: Record<string, unknown> = {
          startDate: start,
          endDate: end,
          dimensions: ["query", "page"],
          rowLimit: 250,
          dataState: "all",
        };
        if (regex) {
          body.dimensionFilterGroups = [
            { filters: [{ dimension: "query", operator: regexMode, expression: regex }] },
          ];
        }
        const r = await fetch(endpoint, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const j = await r.json();
        if (!r.ok) {
          return NextResponse.json({ error: j.error?.message || `GSC HTTP ${r.status}`, rows: [] }, { status: 400 });
        }
        const rows = (j.rows || []).map((rw: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }) => {
          const impressions = Math.round(rw.impressions || 0);
          const clicks = Math.round(rw.clicks || 0);
          const ctr = Number(((rw.ctr || 0) * 100).toFixed(2));
          const position = Number((rw.position || 0).toFixed(1));
          const strikeZone = position >= 4 && position <= 20 && impressions >= 50 && ctr < 2.0;
          return {
            query: rw.keys?.[0] || "",
            page: rw.keys?.[1] || "",
            clicks,
            impressions,
            ctr,
            position,
            strikeZone,
          };
        });
        const payload = { siteUrl, start, end, regex, rows };
        CACHE.set(cacheKey, { exp: Date.now() + TTL_MS, data: payload });
        return NextResponse.json(payload);
      }

      // Time-series graph: true hourly for 24h, daily for 7d-16m
      const isHourly = range === "24h";
      const body = isHourly
        ? { startDate: start, endDate: end, dimensions: ["hour"], dataState: "hourly_all", rowLimit: 48 }
        : { startDate: start, endDate: end, dimensions: ["date"], dataState: "all", rowLimit: 500 };

      const r = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await r.json();
      if (!r.ok) {
        return NextResponse.json({ error: j.error?.message || `GSC HTTP ${r.status}`, series: [] }, { status: 400 });
      }
      const rawRows: Array<{ keys: string[]; clicks: number; impressions: number; ctr: number; position: number }> = j.rows || [];
      const sliced = isHourly ? rawRows.slice(-24) : rawRows;
      const series = sliced.map((rw) => ({
        label: isHourly ? (rw.keys[0] || "").slice(5, 16).replace("T", " ") : rw.keys[0] || "",
        m1: Math.round(rw.clicks || 0),
        m2: Math.round(rw.impressions || 0),
        m3: Number(((rw.ctr || 0) * 100).toFixed(2)),
        m4: Number((rw.position || 0).toFixed(1)),
      }));
      const totalClicks = series.reduce((a, b) => a + b.m1, 0);
      const totalImpr = series.reduce((a, b) => a + b.m2, 0);
      const avgCtr = totalImpr > 0 ? Number(((totalClicks / totalImpr) * 100).toFixed(2)) : 0;
      const avgPos = series.length ? Number((series.reduce((a, b) => a + b.m4, 0) / series.length).toFixed(1)) : 0;

      const payload = {
        siteUrl,
        series,
        totals: { m1: totalClicks, m2: totalImpr, m3: avgCtr, m4: avgPos },
        note: `Live Google Search Console (${siteUrl}) • ${start} to ${end}${isHourly ? " (Hourly)" : ""}`,
      };
      CACHE.set(cacheKey, { exp: Date.now() + TTL_MS, data: payload });
      return NextResponse.json(payload);
    }

    if (platform === "adsense") {
      const token = await getGoogleAccessToken("GOOGLE_OPS_REFRESH_TOKEN");
      if (!token) {
        return NextResponse.json({
          error: "Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET & GOOGLE_OPS_REFRESH_TOKEN to Vercel Environment Variables for live AdSense charts.",
          series: [],
        });
      }
      const accRes = await fetch("https://adsense.googleapis.com/v2/accounts", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const accJson = await accRes.json();
      const accountName = accJson.accounts?.[0]?.name;
      if (!accountName) {
        return NextResponse.json({ error: "No AdSense account found on GOOGLE_OPS_REFRESH_TOKEN.", series: [] });
      }
      const [sy, sm, sd] = start.split("-");
      const [ey, em, ed] = end.split("-");
      const repUrl =
        `https://adsense.googleapis.com/v2/${accountName}/reports:generate?dateRange=CUSTOM` +
        `&startDate.year=${sy}&startDate.month=${Number(sm)}&startDate.day=${Number(sd)}` +
        `&endDate.year=${ey}&endDate.month=${Number(em)}&endDate.day=${Number(ed)}` +
        `&dimensions=DATE&metrics=ESTIMATED_EARNINGS&metrics=PAGE_VIEWS&metrics=PAGE_VIEWS_RPM&metrics=CLICKS`;
      const repRes = await fetch(repUrl, { headers: { Authorization: `Bearer ${token}` } });
      const repJson = await repRes.json();
      if (!repRes.ok) {
        return NextResponse.json({ error: repJson.error?.message || `AdSense HTTP ${repRes.status}`, series: [] }, { status: 400 });
      }
      const series = (repJson.rows || []).map((rw: { cells: Array<{ value: string }> }) => ({
        label: rw.cells?.[0]?.value || "",
        m1: Number(rw.cells?.[1]?.value || 0),
        m2: Number(rw.cells?.[2]?.value || 0),
        m3: Number(rw.cells?.[3]?.value || 0),
        m4: Number(rw.cells?.[4]?.value || 0),
      }));
      const earn = series.reduce((a: number, b: { m1: number }) => a + b.m1, 0);
      const pv = series.reduce((a: number, b: { m2: number }) => a + b.m2, 0);
      const rpm = pv > 0 ? Number(((earn / pv) * 1000).toFixed(2)) : 0;
      const clicks = series.reduce((a: number, b: { m4: number }) => a + b.m4, 0);
      const payload = {
        series,
        totals: { m1: earn, m2: pv, m3: rpm, m4: clicks },
        note: `Live AdSense API v2 (${accountName}) • ${start} to ${end}`,
      };
      CACHE.set(cacheKey, { exp: Date.now() + TTL_MS, data: payload });
      return NextResponse.json(payload);
    }

    if (platform === "youtube") {
      const token = await getGoogleAccessToken("GOOGLE_MEDIA_REFRESH_TOKEN");
      if (!token) {
        return NextResponse.json({
          error: "Add GOOGLE_MEDIA_REFRESH_TOKEN to Vercel Environment Variables for live YouTube Analytics charts.",
          series: [],
        });
      }
      const ytUrl =
        `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${start}&endDate=${end}` +
        `&dimensions=day&metrics=views,estimatedMinutesWatched,likes,subscribersGained&sort=day`;
      const r = await fetch(ytUrl, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json();
      if (!r.ok) {
        return NextResponse.json({ error: j.error?.message || `YouTube Analytics HTTP ${r.status}`, series: [] }, { status: 400 });
      }
      const series = (j.rows || []).map((rw: [string, number, number, number, number]) => ({
        label: rw[0],
        m1: Number(rw[1] || 0),
        m2: Number(rw[2] || 0),
        m3: Number(rw[3] || 0),
        m4: Number(rw[4] || 0),
      }));
      const payload = {
        series,
        totals: {
          m1: series.reduce((a: number, b: { m1: number }) => a + b.m1, 0),
          m2: series.reduce((a: number, b: { m2: number }) => a + b.m2, 0),
          m3: series.reduce((a: number, b: { m3: number }) => a + b.m3, 0),
          m4: series.reduce((a: number, b: { m4: number }) => a + b.m4, 0),
        },
        note: `Live YouTube Analytics API v2 • ${start} to ${end}`,
      };
      CACHE.set(cacheKey, { exp: Date.now() + TTL_MS, data: payload });
      return NextResponse.json(payload);
    }

    if (platform === "visits") {
      const sb = createAdminClient();
      const startIso = `${start}T00:00:00Z`;
      const endIso = `${end}T23:59:59Z`;
      let rows: Array<Record<string, unknown>> = [];
      for (const tbl of ["tool_uses", "tool_usage"]) {
        const res = await sb
          .from(tbl)
          .select("created_at, tool_slug")
          .gte("created_at", startIso)
          .lte("created_at", endIso)
          .limit(5000);
        if (!res.error && res.data && res.data.length > 0) {
          rows = res.data;
          break;
        }
      }
      const byDay = new Map<string, { total: number; tools: Set<string> }>();
      const allTools = new Set<string>();
      for (const r of rows) {
        const day = String(r.created_at || "").slice(0, 10);
        const slug = String(r.tool_slug || "site");
        if (!day) continue;
        const entry = byDay.get(day) || { total: 0, tools: new Set<string>() };
        entry.total += 1;
        entry.tools.add(slug);
        allTools.add(slug);
        byDay.set(day, entry);
      }
      const series = Array.from(byDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([label, v]) => ({
          label,
          m1: v.total,
          m2: v.tools.size,
          m3: v.tools.size > 0 ? Number((v.total / v.tools.size).toFixed(1)) : 0,
          m4: v.total,
        }));
      const totalVisits = rows.length;
      const payload = {
        series,
        totals: {
          m1: totalVisits,
          m2: allTools.size,
          m3: series.length ? Number((totalVisits / series.length).toFixed(1)) : 0,
          m4: series.length ? Math.max(...series.map((s) => s.m1)) : 0,
        },
        note: `Live Internal PursTech Visits (Supabase tool_uses/tool_usage) • ${start} to ${end}`,
      };
      CACHE.set(cacheKey, { exp: Date.now() + TTL_MS, data: payload });
      return NextResponse.json(payload);
    }

    return NextResponse.json({ error: "Unsupported platform" }, { status: 400 });
  } catch (e: unknown) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Analytics error", series: [] }, { status: 500 });
  }
}
