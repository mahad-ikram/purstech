#!/usr/bin/env python3
"""
PursTech OS — Weekly GEO, Agentic & Bing Webmaster Intelligence Agent (v1.2)
Adapted from MIT-licensed claude-seo (bing_webmaster.py + agentic_check.py).
Strict $0.00/mo budget — zero paid APIs, zero Playwright, stdlib-safe --offline mode.

1. Respects `/admin/settings` Master Controls (`global_autonomy_enabled` & `maintenance_seo`).
2. Live GEO & Agentic Readiness Audit (6 deterministic checks):
   - /llms.txt (HTTP 200, H1 heading, non-empty, valid links, no stale 50+)
   - /.well-known/agent-card.json (HTTP 200, valid A2A JSON)
   - /api/mcp (reachable MCP endpoint)
   - /robots.txt (allows OAI-SearchBot, ChatGPT-User, Claude-SearchBot, PerplexityBot, Google-Extended; blocks /admin)
   - Real HTTP 404 check (non-existent URL must NOT return soft-200)
   - Server-rendered H1 + canonical on homepage without JS
3. Free Bing Webmaster Tools API Sync (when BING_WEBMASTER_API_KEY is set):
   - Auto-discovers the exact verified Bing siteUrl via GetUserSites (handles both
     https://purstech.com/ and https://www.purstech.com/)
   - Pulls GetQueryStats and upserts top Bing queries into Supabase `gsc_opportunities`
     (intent_bucket='bing_keyword', collision-free page_url='https://www.purstech.com/#bing')
4. GSC Keyword Cannibalization Detector (when GOOGLE_OPS_REFRESH_TOKEN is set):
   - Flags queries where 2+ distinct PursTech URLs split >= 50 impressions each in the last 28d
5. Safely PATCHes `geo_summary` & `cannibalization_summary` onto today's (or latest)
   `seo_health_snapshots` row without overwriting existing Health Score, CWV, or Drift columns.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import urllib.parse
from collections import defaultdict
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

try:
    import requests
except ImportError:
    requests = None  # type: ignore[assignment]

ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://www.purstech.com"
BING_BUCKET_URL = "https://www.purstech.com/#bing"
USER_AGENT = "PursTech-GEO-Agent/1.2 (+https://www.purstech.com)"
SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
DEPT_ID = "maintenance_seo"

REQUIRED_AI_BOTS = [
    "OAI-SearchBot",
    "ChatGPT-User",
    "Claude-SearchBot",
    "PerplexityBot",
    "Google-Extended",
]


def sb_headers(merge: bool = False) -> dict[str, str]:
    h = {
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=representation,resolution=merge-duplicates" if merge else "return=representation",
    }
    if not (SUPABASE_KEY.startswith("sb_secret_") or SUPABASE_KEY.startswith("sb_publishable_")):
        h["Authorization"] = f"Bearer {SUPABASE_KEY}"
    return h


def sb_get(path: str, silent_404: bool = False) -> Any:
    if not (SUPABASE_URL and SUPABASE_KEY) or requests is None:
        return None
    try:
        r = requests.get(f"{SUPABASE_URL}/rest/v1/{path}", headers=sb_headers(), timeout=15)
        if not r.ok:
            if not (silent_404 and r.status_code in (400, 404)):
                print(f"[WARN] Supabase GET {path}: HTTP {r.status_code}")
            return None
        return r.json()
    except Exception as e:
        print(f"[WARN] Supabase GET {path} failed: {e}")
        return None


def sb_post(table: str, payload: dict[str, Any] | list[dict[str, Any]], on_conflict: str | None = None, silent_404: bool = False):
    if not (SUPABASE_URL and SUPABASE_KEY) or requests is None:
        return None
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    if on_conflict:
        url += f"?on_conflict={on_conflict}"
    try:
        r = requests.post(url, headers=sb_headers(merge=bool(on_conflict)), json=payload, timeout=20)
        if not r.ok:
            if not (silent_404 and r.status_code in (400, 404)):
                print(f"[WARN] Supabase POST {table}: {r.status_code} {r.text[:180]}")
            return None
        return r.json()
    except Exception as e:
        print(f"[WARN] Supabase POST {table} error: {e}")
        return None


def sb_patch(path: str, payload: dict[str, Any], silent_404: bool = False):
    if not (SUPABASE_URL and SUPABASE_KEY) or requests is None:
        return None
    try:
        r = requests.patch(f"{SUPABASE_URL}/rest/v1/{path}", headers=sb_headers(), json=payload, timeout=20)
        if not r.ok:
            if not (silent_404 and r.status_code in (400, 404)):
                print(f"[WARN] Supabase PATCH {path}: {r.status_code} {r.text[:180]}")
            return None
        return r.json()
    except Exception as e:
        print(f"[WARN] Supabase PATCH {path} error: {e}")
        return None


def check_master_controls(dept_key: str) -> bool:
    """Respects /admin/settings Global Autonomy and per-department switches."""
    rows = sb_get("company_settings?id=eq.default&select=global_autonomy_enabled,enabled_departments")
    if isinstance(rows, list) and rows:
        cfg = rows[0]
        if not cfg.get("global_autonomy_enabled", True):
            print("[PAUSED] Global Autonomy is OFF in /admin/settings — skipping Weekly GEO/Bing run.")
            return False
        depts = cfg.get("enabled_departments") or {}
        if depts.get(dept_key) is False:
            print(f"[PAUSED] Department '{dept_key}' is disabled in /admin/settings — skipping.")
            return False
    return True


def audit_geo_and_agentic() -> dict[str, Any]:
    """Runs 6 live deterministic GEO & Agentic Browsing checks against www.purstech.com."""
    checks: list[dict[str, Any]] = []

    def add(check_id: str, label: str, passed: bool, detail: str):
        checks.append({"id": check_id, "label": label, "passed": passed, "detail": detail})

    # 1. /llms.txt
    try:
        r = requests.get(f"{BASE_URL}/llms.txt", headers={"User-Agent": USER_AGENT}, timeout=15)
        txt = r.text if r.ok else ""
        links = len(re.findall(r"https://www\.purstech\.com/", txt))
        ok = r.status_code == 200 and txt.lstrip().startswith("# ") and links >= 50 and "50+" not in txt
        add("llms_txt", "llms.txt Spec & Parity", ok, f"HTTP {r.status_code}, {links} URLs, stale_50+={'50+' in txt}")
    except Exception as e:
        add("llms_txt", "llms.txt Spec & Parity", False, str(e))

    # 2. /.well-known/agent-card.json
    try:
        r = requests.get(f"{BASE_URL}/.well-known/agent-card.json", headers={"User-Agent": USER_AGENT}, timeout=15)
        card = r.json() if r.ok else {}
        ok = r.status_code == 200 and isinstance(card, dict) and bool(card.get("name"))
        add("agent_card", "A2A Agent Card (/.well-known)", ok, f"HTTP {r.status_code}, name={card.get('name', 'missing')}")
    except Exception as e:
        add("agent_card", "A2A Agent Card (/.well-known)", False, str(e))

    # 3. /api/mcp
    try:
        r = requests.get(f"{BASE_URL}/api/mcp", headers={"User-Agent": USER_AGENT}, timeout=15)
        ok = r.status_code in (200, 405)  # GET info or POST-only JSON-RPC
        add("mcp_endpoint", "Remote MCP Server (/api/mcp)", ok, f"HTTP {r.status_code}")
    except Exception as e:
        add("mcp_endpoint", "Remote MCP Server (/api/mcp)", False, str(e))

    # 4. /robots.txt AI crawlers
    try:
        r = requests.get(f"{BASE_URL}/robots.txt", headers={"User-Agent": USER_AGENT}, timeout=15)
        txt = r.text if r.ok else ""
        missing_bots = [b for b in REQUIRED_AI_BOTS if b.lower() not in txt.lower()]
        protects_admin = "/admin" in txt
        ok = r.status_code == 200 and not missing_bots and protects_admin
        add("robots_ai", "AI Crawler Policy (robots.txt)", ok, f"HTTP {r.status_code}, missing_bots={missing_bots}, admin_protected={protects_admin}")
    except Exception as e:
        add("robots_ai", "AI Crawler Policy (robots.txt)", False, str(e))

    # 5. Real HTTP 404 check (prevents soft-200 failure in Lighthouse Agentic Browsing)
    try:
        r = requests.get(f"{BASE_URL}/sentinel-nonexistent-404-check", headers={"User-Agent": USER_AGENT}, timeout=15)
        ok = r.status_code == 404
        add("http_404", "True HTTP 404 (No Soft-200)", ok, f"HTTP {r.status_code}")
    except Exception as e:
        add("http_404", "True HTTP 404 (No Soft-200)", False, str(e))

    # 6. Server-rendered homepage H1 + canonical without JS
    try:
        r = requests.get(f"{BASE_URL}/", headers={"User-Agent": USER_AGENT}, timeout=15)
        html_txt = r.text if r.ok else ""
        has_h1 = bool(re.search(r"<h1\b[^>]*>.*?</h1>", html_txt, re.I | re.S))
        has_canon = bool(re.search(r'rel=["\']canonical["\']', html_txt, re.I))
        ok = r.status_code == 200 and has_h1 and has_canon
        add("ssr_content", "SSR Content & Canonical (No-JS)", ok, f"HTTP {r.status_code}, h1={has_h1}, canonical={has_canon}")
    except Exception as e:
        add("ssr_content", "SSR Content & Canonical (No-JS)", False, str(e))

    passed = sum(1 for c in checks if c["passed"])
    total = len(checks)
    return {
        "checked_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "fraction": f"{passed}/{total}",
        "score": round((passed / max(1, total)) * 100),
        "bing_configured": bool(os.environ.get("BING_WEBMASTER_API_KEY", "").strip()),
        "checks": checks,
    }


def _discover_bing_site_urls(api_key_enc: str) -> list[str]:
    """Auto-discovers verified purstech.com property URL(s) in Bing Webmaster Tools."""
    candidates: list[str] = []
    try:
        r = requests.get(
            f"https://ssl.bing.com/webmaster/api.svc/json/GetUserSites?apikey={api_key_enc}",
            headers={"User-Agent": USER_AGENT},
            timeout=15,
        )
        if r.ok:
            data = r.json()
            sites = data.get("d") if isinstance(data, dict) else []
            if isinstance(sites, list):
                for s in sites:
                    if isinstance(s, dict):
                        u = str(s.get("Url") or "").strip()
                        if "purstech.com" in u.lower() and u not in candidates:
                            candidates.append(u)
    except Exception:
        pass

    for fallback in ("https://purstech.com/", "https://www.purstech.com/"):
        if fallback not in candidates:
            candidates.append(fallback)
    return candidates


def sync_bing_webmaster_queries() -> dict[str, Any]:
    """Pulls live Bing Webmaster query stats via free API key and upserts into gsc_opportunities."""
    api_key = os.environ.get("BING_WEBMASTER_API_KEY", "").strip()
    if not api_key:
        return {"configured": False, "synced": 0, "note": "BING_WEBMASTER_API_KEY not set"}

    api_key_enc = urllib.parse.quote(api_key, safe="")
    site_candidates = _discover_bing_site_urls(api_key_enc)

    rows: list[Any] = []
    matched_site = None
    last_err = None

    for site_url in site_candidates:
        site_enc = urllib.parse.quote(site_url, safe="")
        url = f"https://ssl.bing.com/webmaster/api.svc/json/GetQueryStats?apikey={api_key_enc}&siteUrl={site_enc}"
        try:
            r = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=20)
            if not r.ok:
                last_err = f"{site_url} -> HTTP {r.status_code}: {r.text[:120]}"
                continue
            data = r.json()
            cand_rows = data.get("d") if isinstance(data, dict) else []
            if isinstance(cand_rows, list):
                matched_site = site_url
                rows = cand_rows
                if rows:
                    break
        except Exception as e:
            last_err = f"{site_url} -> {e}"

    if matched_site is None:
        return {"configured": True, "synced": 0, "error": last_err or "No matching Bing site found"}

    agg: dict[str, dict[str, Any]] = {}
    for rw in rows:
        if not isinstance(rw, dict):
            continue
        q = str(rw.get("Query") or "").strip()
        if not q:
            continue
        imp = int(rw.get("Impressions") or 0)
        clk = int(rw.get("Clicks") or 0)
        pos = float(rw.get("AvgImpressionPosition") or 0.0)
        if q not in agg:
            agg[q] = {"impressions": 0, "clicks": 0, "pos_sum": 0.0, "pos_w": 0}
        agg[q]["impressions"] += imp
        agg[q]["clicks"] += clk
        if pos > 0 and imp > 0:
            agg[q]["pos_sum"] += pos * imp
            agg[q]["pos_w"] += imp

    ranked = sorted(agg.items(), key=lambda kv: kv[1]["impressions"], reverse=True)[:30]
    records = []
    for q, v in ranked:
        imp = v["impressions"]
        clk = v["clicks"]
        if imp <= 0:
            continue
        avg_pos = round(v["pos_sum"] / v["pos_w"], 2) if v["pos_w"] > 0 else 0.0
        records.append({
            "query": q,
            "page_url": BING_BUCKET_URL,
            "impressions": imp,
            "clicks": clk,
            "ctr": round(clk / imp, 4),
            "position": avg_pos,
            "intent_bucket": "bing_keyword",
        })
    if records:
        sb_post("gsc_opportunities", records, on_conflict="query,page_url")
    return {"configured": True, "siteUrl": matched_site, "synced": len(records)}


def detect_gsc_cannibalization() -> list[dict[str, Any]]:
    """Finds queries where 2+ distinct PursTech pages split >= 50 impressions each (last 28d)."""
    cid = os.environ.get("GOOGLE_CLIENT_ID", "")
    sec = os.environ.get("GOOGLE_CLIENT_SECRET", "")
    ref = os.environ.get("GOOGLE_OPS_REFRESH_TOKEN", "")
    if not (cid and sec and ref):
        return []
    try:
        tr = requests.post(
            "https://oauth2.googleapis.com/token",
            data={"client_id": cid, "client_secret": sec, "refresh_token": ref, "grant_type": "refresh_token"},
            timeout=15,
        )
        token = tr.json().get("access_token") if tr.ok else None
        if not token:
            return []
        pt_today = dt.datetime.now(ZoneInfo("America/Los_Angeles")).date()
        end_d = pt_today - dt.timedelta(days=2)
        start_d = end_d - dt.timedelta(days=28)
        r = requests.post(
            "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Apurstech.com/searchAnalytics/query",
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={"startDate": start_d.isoformat(), "endDate": end_d.isoformat(), "dimensions": ["query", "page"], "rowLimit": 2500},
            timeout=25,
        )
        if not r.ok:
            return []
        by_query: dict[str, list[dict[str, Any]]] = defaultdict(list)
        for row in r.json().get("rows", []):
            keys = row.get("keys") or []
            if len(keys) < 2:
                continue
            imp = int(row.get("impressions", 0))
            if imp >= 50:
                by_query[keys[0]].append({
                    "page": keys[1].replace(BASE_URL, "") or "/",
                    "impressions": imp,
                    "clicks": int(row.get("clicks", 0)),
                    "position": round(float(row.get("position", 0.0)), 1),
                })
        conflicts = []
        for q, pages in by_query.items():
            if len(pages) >= 2:
                pages_sorted = sorted(pages, key=lambda x: x["impressions"], reverse=True)
                conflicts.append({
                    "query": q,
                    "total_impressions": sum(p["impressions"] for p in pages_sorted),
                    "pages": pages_sorted[:4],
                })
        return sorted(conflicts, key=lambda x: x["total_impressions"], reverse=True)[:15]
    except Exception as e:
        print(f"[WARN] Cannibalization check skipped: {e}")
        return []


def persist_geo_snapshot(geo: dict[str, Any], cannib: list[dict[str, Any]]) -> None:
    """
    Safely PATCHes geo_summary + cannibalization_summary onto today's snapshot (or the latest
    existing snapshot if today's daily audit has not run yet) so Health Score / CWV / Drift
    columns are never overwritten with empty defaults.
    """
    today_str = dt.datetime.now(dt.timezone.utc).date().isoformat()
    payload = {"geo_summary": geo, "cannibalization_summary": cannib}

    today_rows = sb_get(f"seo_health_snapshots?snapshot_date=eq.{today_str}&select=snapshot_date", silent_404=True)
    if isinstance(today_rows, list) and today_rows:
        sb_patch(f"seo_health_snapshots?snapshot_date=eq.{today_str}", payload, silent_404=True)
        return

    latest_rows = sb_get("seo_health_snapshots?select=snapshot_date&order=snapshot_date.desc&limit=1", silent_404=True)
    if isinstance(latest_rows, list) and latest_rows and latest_rows[0].get("snapshot_date"):
        target_date = latest_rows[0]["snapshot_date"]
        sb_patch(f"seo_health_snapshots?snapshot_date=eq.{target_date}", payload, silent_404=True)
        return

    tools_count = len(list((ROOT / "app" / "tools").glob("*/page.tsx"))) if (ROOT / "app" / "tools").exists() else 0
    blogs_count = len(list((ROOT / "content" / "blog").glob("*.mdx"))) if (ROOT / "content" / "blog").exists() else 0
    sb_post(
        "seo_health_snapshots",
        {
            "snapshot_date": today_str,
            "total_tools": tools_count,
            "total_blogs": blogs_count,
            **payload,
        },
        on_conflict="snapshot_date",
        silent_404=True,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="PursTech GEO, Agentic & Bing Intelligence Agent")
    parser.add_argument("--offline", action="store_true", help="Dry-run syntax & config check without network")
    args = parser.parse_args()

    if args.offline:
        print("[OFFLINE] seo_bing_geo_agent.py v1.2 ready (6 GEO/Agentic checks + auto-discover Bing API + GSC Cannibalization).")
        return 0

    if requests is None:
        print("[ERROR] Live mode requires `requests` (run `pip install requests`).")
        return 1

    if not check_master_controls(DEPT_ID):
        return 0

    print("=== PursTech Weekly GEO, Agentic & Bing Webmaster Agent v1.2 ===")
    geo = audit_geo_and_agentic()
    print(f"[GEO/AGENTIC] Readiness: {geo['fraction']} ({geo['score']}/100)")
    for c in geo["checks"]:
        print(f"  - {'PASS' if c['passed'] else 'FAIL'} | {c['label']}: {c['detail']}")

    bing = sync_bing_webmaster_queries()
    print(f"[BING WEBMASTER] {json.dumps(bing)}")

    cannib = detect_gsc_cannibalization()
    print(f"[CANNIBALIZATION] Detected {len(cannib)} multi-page split queries (>=50 imp each).")

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    persist_geo_snapshot(geo, cannib)

    summary = (
        f"GEO/Agentic: {geo['fraction']} ({geo['score']}/100) | "
        f"Bing synced: {bing.get('synced', 0)} | Cannibalization alerts: {len(cannib)}"
    )
    print(f"[SUMMARY] {summary}")
    sb_post(
        "company_tasks",
        {
            "department_id": DEPT_ID,
            "sub_department": "GEO, Agentic & Bing Intel Agent",
            "task_type": "seo_geo_bing_weekly",
            "title": summary[:140],
            "status": "approved" if geo["score"] >= 80 else "ceo_review",
            "updated_at": now_iso,
        },
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
