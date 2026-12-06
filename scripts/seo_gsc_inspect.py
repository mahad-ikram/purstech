#!/usr/bin/env python3
"""
PursTech OS — SEO/GEO Agent v2.0: GSC URL Inspection, SXO Strike-Zone & Drift Auditor
- Respects live Supabase company_settings (id='default') Master Controls (global_autonomy_enabled & enabled_departments.maintenance_seo)
- Runs deterministic repo SEO hygiene + drift baseline check (scripts/seo_qrg_lib.py)
- Calls FREE Google Search Console URL Inspection API (2,000 URLs/day) on pending/rejected URLs
  and updates Supabase `gsc_indexing_queue` WITHOUT overwriting manual `requested` statuses or titles
- Pulls live SXO Strike-Zone CTR leaks (sc-domain:purstech.com, America/Los_Angeles 28d window,
  Pos 4-15.5, >=300 imp, CTR < gsc_target_ctr_pct) into Supabase `gsc_opportunities`
- Logs live status to `company_departments` ('maintenance_seo'), `company_tasks`, and `api_quota_ledger` ('gsc')
- Zero paid APIs ($0.00/mo).
"""

from __future__ import annotations

import datetime as dt
import json
import os
import sys
import time
import urllib.parse
from typing import Any
from zoneinfo import ZoneInfo

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from seo_qrg_lib import audit_repo_seo_hygiene  # noqa: E402

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
GSC_SITE_URL = "sc-domain:purstech.com"
DEPT_ID = "maintenance_seo"

# Priority canonical URLs flagged as "Crawled - currently not indexed" in GSC Coverage Drilldown
PRIORITY_RECOVERY_URLS = [
    ("https://www.purstech.com/blog/strong-password-guide", "Strong Password Guide", "blog"),
    ("https://www.purstech.com/blog/hex-vs-rgb-vs-hsl-color-formats", "HEX vs RGB vs HSL Color Formats", "blog"),
    ("https://www.purstech.com/blog/loan-calculator-with-extra-payments", "Loan Calculator with Extra Payments", "blog"),
    ("https://www.purstech.com/blog/how-to-compress-images-without-losing-quality", "How to Compress Images Without Losing Quality", "blog"),
    ("https://www.purstech.com/blog/word-count-guide-every-platform", "Word Count Guide for Every Platform", "blog"),
    ("https://www.purstech.com/tools/bmi-calculator", "BMI Calculator", "tool"),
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


def sb_get(path: str) -> Any:
    if not (SUPABASE_URL and SUPABASE_KEY):
        return None
    try:
        r = requests.get(f"{SUPABASE_URL}/rest/v1/{path}", headers=sb_headers(), timeout=15)
        return r.json() if r.ok else None
    except Exception as e:
        print(f"[WARN] Supabase GET {path} failed: {e}")
        return None


def sb_post(table: str, payload: dict[str, Any] | list[dict[str, Any]], on_conflict: str | None = None):
    if not (SUPABASE_URL and SUPABASE_KEY):
        return None
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    if on_conflict:
        url += f"?on_conflict={on_conflict}"
    try:
        r = requests.post(url, headers=sb_headers(merge=bool(on_conflict)), json=payload, timeout=20)
        if not r.ok:
            print(f"[WARN] Supabase POST {table}: {r.status_code} {r.text[:180]}")
        return r.json() if r.ok else None
    except Exception as e:
        print(f"[WARN] Supabase POST {table} error: {e}")
        return None


def sb_patch(path: str, payload: dict[str, Any]):
    if not (SUPABASE_URL and SUPABASE_KEY):
        return None
    try:
        r = requests.patch(f"{SUPABASE_URL}/rest/v1/{path}", headers=sb_headers(), json=payload, timeout=20)
        if not r.ok:
            print(f"[WARN] Supabase PATCH {path}: {r.status_code} {r.text[:180]}")
        return r.json() if r.ok else None
    except Exception as e:
        print(f"[WARN] Supabase PATCH {path} error: {e}")
        return None


def load_master_controls(dept_key: str = DEPT_ID) -> tuple[bool, float]:
    """Returns (allowed_to_run, gsc_target_ctr_ratio)."""
    rows = sb_get("company_settings?id=eq.default&select=global_autonomy_enabled,enabled_departments,gsc_target_ctr_pct")
    target_ctr = 0.015  # default 1.5% threshold for SXO strike-zone alerts
    if isinstance(rows, list) and rows:
        cfg = rows[0]
        if not cfg.get("global_autonomy_enabled", True):
            print("[PAUSED] Global Autonomy is OFF in /admin/settings — skipping SEO/GEO v2 run.")
            return False, target_ctr
        depts = cfg.get("enabled_departments") or {}
        if depts.get(dept_key) is False:
            print(f"[PAUSED] Department '{dept_key}' is disabled in /admin/settings — skipping.")
            return False, target_ctr
        try:
            pct = float(cfg.get("gsc_target_ctr_pct") or 1.5)
            target_ctr = max(0.005, min(0.10, pct / 100.0))
        except Exception:
            pass
    return True, target_ctr


def get_google_ops_token() -> str | None:
    cid = os.environ.get("GOOGLE_CLIENT_ID", "")
    sec = os.environ.get("GOOGLE_CLIENT_SECRET", "")
    ref = os.environ.get("GOOGLE_OPS_REFRESH_TOKEN", "")
    if not (cid and sec and ref):
        return None
    try:
        r = requests.post(
            "https://oauth2.googleapis.com/token",
            data={
                "client_id": cid,
                "client_secret": sec,
                "refresh_token": ref,
                "grant_type": "refresh_token",
            },
            timeout=15,
        )
        return r.json().get("access_token") if r.ok else None
    except Exception as e:
        print(f"[WARN] Google OAuth refresh failed: {e}")
        return None


def inspect_gsc_url(token: str, inspection_url: str) -> dict[str, Any]:
    """Calls free GSC URL Inspection API v1 for a single URL."""
    try:
        r = requests.post(
            "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={
                "inspectionUrl": inspection_url,
                "siteUrl": GSC_SITE_URL,
                "languageCode": "en-US",
            },
            timeout=20,
        )
        if not r.ok:
            return {"url": inspection_url, "error": f"HTTP {r.status_code}: {r.text[:140]}"}
        res = r.json().get("inspectionResult", {}).get("indexStatusResult", {})
        return {
            "url": inspection_url,
            "verdict": res.get("verdict", "UNKNOWN"),
            "coverage_state": res.get("coverageState", "Unknown"),
            "google_canonical": res.get("googleCanonical", ""),
            "last_crawl_time": res.get("lastCrawlTime", ""),
        }
    except Exception as e:
        return {"url": inspection_url, "error": str(e)}


def resolve_next_queue_status(existing_status: str | None, verdict: str) -> str:
    """Promotes to 'indexed' on PASS, flags 'issue' on FAIL, and preserves manual 'requested' state."""
    if verdict == "PASS":
        return "indexed"
    if verdict == "FAIL":
        return "issue"
    if existing_status == "requested":
        return "requested"
    return "pending_manual_request"


def sync_sxo_strike_zone(token: str, target_ctr: float) -> list[dict[str, Any]]:
    """Finds Pos 4-15.5 pages with >=300 impressions and CTR < target_ctr (28d Pacific Time window)."""
    pt_today = dt.datetime.now(ZoneInfo("America/Los_Angeles")).date()
    end_d = pt_today - dt.timedelta(days=2)
    start_d = end_d - dt.timedelta(days=28)
    try:
        r = requests.post(
            "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Apurstech.com/searchAnalytics/query",
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={
                "startDate": start_d.isoformat(),
                "endDate": end_d.isoformat(),
                "dimensions": ["query", "page"],
                "rowLimit": 250,
            },
            timeout=25,
        )
        if not r.ok:
            print(f"[WARN] GSC SXO query failed: {r.status_code}")
            return []
        rows = r.json().get("rows", [])
        seen: dict[tuple[str, str], dict[str, Any]] = {}
        for row in rows:
            keys = row.get("keys") or []
            if len(keys) < 2:
                continue
            q, p = keys[0], keys[1]
            imp = int(row.get("impressions", 0))
            clicks = int(row.get("clicks", 0))
            ctr = float(row.get("ctr", 0.0))
            pos = float(row.get("position", 99.0))
            if imp >= 300 and 4.0 <= pos <= 15.5 and ctr < target_ctr:
                seen[(q, p)] = {
                    "query": q,
                    "page_url": p,
                    "impressions": imp,
                    "clicks": clicks,
                    "ctr": round(ctr, 4),
                    "position": round(pos, 2),
                    "intent_bucket": "sxo_ctr_rewrite",
                    "status": "open",
                }
        ranked = sorted(seen.values(), key=lambda x: x["impressions"], reverse=True)[:25]
        if ranked:
            sb_post("gsc_opportunities", ranked, on_conflict="query,page_url")
        return ranked
    except Exception as e:
        print(f"[WARN] SXO strike-zone sync error: {e}")
        return []


def check_seo_drift(drift_map: dict[str, str]) -> dict[str, Any]:
    """Compares current tool metadata/canonical fingerprints against stored baseline."""
    baseline_path = os.path.join(ROOT, "content", "seo-drift-baseline.json")
    if not os.path.exists(baseline_path):
        return {"status": "no_baseline_yet", "changed": [], "added": [], "removed": []}
    try:
        old = json.loads(open(baseline_path, encoding="utf-8").read()).get("fingerprints", {})
        changed = [k for k, v in drift_map.items() if k in old and old[k] != v]
        added = [k for k in drift_map if k not in old]
        removed = [k for k in old if k not in drift_map]
        return {"status": "compared", "changed": changed, "added": added, "removed": removed}
    except Exception as e:
        return {"status": f"error: {e}", "changed": [], "added": [], "removed": []}


def main() -> int:
    allowed, target_ctr = load_master_controls(DEPT_ID)
    if not allowed:
        return 0

    print("=== PursTech SEO/GEO Agent v2.0 — Deterministic Audit ===")
    hygiene = audit_repo_seo_hygiene(ROOT)
    drift = check_seo_drift(hygiene["drift_map"])
    print(
        f"[HYGIENE] Tools: {hygiene['tools_audited']} | "
        f"Metadata flags: {hygiene['metadata_issue_count']} (High: {len(hygiene['high_severity_metadata'])}) | "
        f"Fact contradictions: {len(hygiene['fact_contradictions'])} | "
        f"Deprecated schemas: {len(hygiene['schema_warnings'])} | "
        f"Drift changed: {len(drift['changed'])}"
    )

    inspected_ok = 0
    inspected_unindexed = 0
    sxo_count = 0
    gsc_api_calls = 0

    tok = get_google_ops_token()
    if tok:
        # 1. Load existing queue map so we NEVER clobber manual 'requested' statuses or titles
        queue_rows = sb_get("gsc_indexing_queue?select=id,url,status,title&limit=100") or []
        existing_map = {r["url"]: r for r in queue_rows if isinstance(r, dict) and r.get("url")}

        # Build deduplicated inspection list (priority recovery + pending queue items, cap 20/run)
        candidates: list[tuple[str, str, str]] = list(PRIORITY_RECOVERY_URLS)
        for r in queue_rows:
            if isinstance(r, dict) and r.get("url") and r.get("status") != "indexed":
                u = r["url"]
                candidates.append((u, r.get("title") or u.rstrip("/").split("/")[-1], "blog" if "/blog/" in u else "tool"))

        deduped: list[tuple[str, str, str]] = []
        seen_urls: set[str] = set()
        for u, title, ptype in candidates:
            if u not in seen_urls:
                seen_urls.add(u)
                deduped.append((u, title, ptype))

        now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
        for u, title, ptype in deduped[:20]:
            res = inspect_gsc_url(tok, u)
            gsc_api_calls += 1
            if res.get("error"):
                print(f"[GSC-INSPECT WARN] {u}: {res['error']}")
                continue
            verdict = res.get("verdict", "UNKNOWN")
            is_indexed = verdict == "PASS"
            if is_indexed:
                inspected_ok += 1
            else:
                inspected_unindexed += 1
            note = f"{res.get('coverage_state')} | canonical={res.get('google_canonical') or 'none'} | crawled={res.get('last_crawl_time') or 'never'}"
            print(f"[GSC-INSPECT] {'INDEXED' if is_indexed else 'NOT_INDEXED'} | {u} -> {note}")

            existing = existing_map.get(u)
            next_status = resolve_next_queue_status(existing.get("status") if existing else None, verdict)
            if existing:
                patch_body: dict[str, Any] = {
                    "status": next_status,
                    "inspection_notes": note[:400],
                }
                if is_indexed:
                    patch_body["verified_at"] = now_iso
                sb_patch(f"gsc_indexing_queue?url=eq.{urllib.parse.quote(u, safe='')}", patch_body)
            else:
                sb_post(
                    "gsc_indexing_queue",
                    {
                        "url": u,
                        "title": title,
                        "page_type": ptype,
                        "status": next_status,
                        "inspection_notes": note[:400],
                        "verified_at": now_iso if is_indexed else None,
                    },
                    on_conflict="url",
                )
            time.sleep(0.25)

        # 2. Sync SXO Strike-Zone CTR leaks
        sxo_leaks = sync_sxo_strike_zone(tok, target_ctr)
        gsc_api_calls += 1
        sxo_count = len(sxo_leaks)
        print(f"[SXO] Synced {sxo_count} high-impression low-CTR (<{target_ctr*100:.1f}%) opportunities.")

        # 3. Increment GSC API usage in quota ledger (additive across multiple runs/day)
        today_str = dt.date.today().isoformat()
        q_rows = sb_get(f"api_quota_ledger?provider=eq.gsc&metric_date=eq.{today_str}&select=requests_used")
        prev_used = int(q_rows[0].get("requests_used", 0)) if isinstance(q_rows, list) and q_rows else 0
        total_used = prev_used + gsc_api_calls
        sb_post(
            "api_quota_ledger",
            {
                "provider": "gsc",
                "metric_date": today_str,
                "requests_used": total_used,
                "daily_limit": 2000,
                "status": "soft_throttle" if total_used >= 1600 else "ok",
                "updated_at": now_iso,
            },
            on_conflict="provider,metric_date",
        )
    else:
        print("[INFO] GOOGLE_OPS_REFRESH_TOKEN not set — ran offline hygiene & drift checks only.")

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    summary = (
        f"SEO/GEO v2: {hygiene['tools_audited']} tools audited, "
        f"{len(hygiene['fact_contradictions'])} fact contradictions, "
        f"{len(hygiene['high_severity_metadata'])} high-sev metadata flags | "
        f"GSC Inspect: {inspected_ok} indexed / {inspected_unindexed} unindexed | "
        f"SXO CTR leaks: {sxo_count}"
    )
    print(f"[SUMMARY] {summary}")

    sb_patch(
        f"company_departments?id=eq.{DEPT_ID}",
        {
            "status": "idle",
            "last_run_at": now_iso,
            "last_result": summary[:300],
            "updated_at": now_iso,
        },
    )
    sb_post(
        "company_tasks",
        {
            "department_id": DEPT_ID,
            "sub_department": "SEO/GEO v2 Inspection & SXO Auditor",
            "task_type": "seo_geo_v2_audit",
            "title": summary[:140],
            "status": "approved" if not hygiene["fact_contradictions"] else "ceo_review",
            "updated_at": now_iso,
        },
    )
    return 1 if hygiene["fact_contradictions"] else 0


if __name__ == "__main__":
    sys.exit(main())
