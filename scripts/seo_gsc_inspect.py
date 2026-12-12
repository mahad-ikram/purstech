#!/usr/bin/env python3
"""
PursTech OS — SEO/GEO Sentinel v3.1 (Hardened): Technical, Persistent Live 17-Rule Drift,
Free PSI/CrUX, GSC Inspection & SXO Auditor
- Persists known-good live HTML baselines in Supabase `seo_drift_baselines` across ephemeral CI runs
  (only updates baselines for URLs with zero CRITICAL errors)
- Preserves `seo_health_snapshots.issues` as a JSON array (merges Step 1 sync_registries.py issues
  instead of clobbering them) while writing structured telemetry to dedicated JSONB columns
- Calls FREE Google Search Console URL Inspection API (2,000 URLs/day) & SXO Strike-Zone sync
- Strict $0.00/mo budget.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
from typing import Any
from zoneinfo import ZoneInfo

try:
    import requests
except ImportError:
    requests = None  # type: ignore[assignment]

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from seo_qrg_lib import audit_repo_seo_hygiene, compute_weighted_health_score  # noqa: E402
from seo_sentinel_lib import (  # noqa: E402
    check_blog_video_embeds,
    check_psi_and_crux,
    check_transport_and_headers,
    run_live_drift_check,
)

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
GSC_SITE_URL = "sc-domain:purstech.com"
DEPT_ID = "maintenance_seo"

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


def sb_patch(path: str, payload: dict[str, Any]):
    if not (SUPABASE_URL and SUPABASE_KEY) or requests is None:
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
    rows = sb_get("company_settings?id=eq.default&select=global_autonomy_enabled,enabled_departments,gsc_target_ctr_pct")
    target_ctr = 0.015
    if isinstance(rows, list) and rows:
        cfg = rows[0]
        if not cfg.get("global_autonomy_enabled", True):
            print("[PAUSED] Global Autonomy is OFF in /admin/settings — skipping SEO Sentinel v3 run.")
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
    if verdict == "PASS":
        return "indexed"
    if verdict == "FAIL":
        return "issue"
    if existing_status == "requested":
        return "requested"
    return "pending_manual_request"


def sync_sxo_strike_zone(token: str, target_ctr: float) -> list[dict[str, Any]]:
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


def load_drift_baseline(offline: bool = False) -> dict[str, Any]:
    """Loads static fingerprints from disk and live baselines from Supabase `seo_drift_baselines`."""
    baseline_path = os.path.join(ROOT, "content", "seo-drift-baseline.json")
    disk_data: dict[str, Any] = {"fingerprints": {}, "live_snapshots": {}}
    if os.path.exists(baseline_path):
        try:
            disk_data = json.loads(open(baseline_path, encoding="utf-8").read())
        except Exception:
            pass

    live_map: dict[str, dict[str, Any]] = dict(disk_data.get("live_snapshots") or {})
    if not offline:
        rows = sb_get("seo_drift_baselines?select=url,snapshot&limit=100", silent_404=True)
        if isinstance(rows, list):
            for row in rows:
                if isinstance(row, dict) and row.get("url") and isinstance(row.get("snapshot"), dict):
                    live_map[row["url"]] = row["snapshot"]

    return {
        "fingerprints": disk_data.get("fingerprints") or {},
        "live_snapshots": live_map,
    }


def save_healthy_live_baselines(healthy_snapshots: dict[str, dict[str, Any]]) -> None:
    """Persists known-good live snapshots to Supabase so ephemeral CI runs diff day-over-day."""
    if not healthy_snapshots:
        return
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    rows = [
        {"url": u, "snapshot": snap, "updated_at": now_iso}
        for u, snap in healthy_snapshots.items()
    ]
    sb_post("seo_drift_baselines", rows, on_conflict="url", silent_404=True)


def check_static_seo_drift(drift_map: dict[str, str], baseline: dict[str, Any]) -> dict[str, Any]:
    old = baseline.get("fingerprints", {})
    if not old:
        return {"status": "no_baseline_yet", "changed": [], "added": [], "removed": []}
    changed = [k for k, v in drift_map.items() if k in old and old[k] != v]
    added = [k for k in drift_map if k not in old]
    removed = [k for k in old if k not in drift_map]
    return {"status": "compared", "changed": changed, "added": added, "removed": removed}


def persist_health_snapshot(
    hygiene: dict[str, Any],
    score_obj: dict[str, Any],
    live_drift: dict[str, Any],
    transport: dict[str, Any],
    cwv: dict[str, Any],
) -> None:
    """
    Upserts daily SEO Health Snapshot to Supabase while preserving `issues` strictly as a JSON array
    (merging any Step 1 sync_registries.py issues cleanly).
    """
    today_str = dt.datetime.now(dt.timezone.utc).date().isoformat()
    sm_audit = hygiene.get("sitemap_audit") or {}
    total_tools = hygiene.get("tools_audited", 74)
    total_blogs = hygiene.get("blogs_audited", 36)
    sitemap_urls = 8 + 8 + total_tools + total_blogs

    # Preserve any existing array issues written earlier today by sync_registries.py
    merged_issues: list[dict[str, Any]] = []
    existing_snap = sb_get(f"seo_health_snapshots?snapshot_date=eq.{today_str}&select=issues", silent_404=True)
    if isinstance(existing_snap, list) and existing_snap:
        prev_issues = existing_snap[0].get("issues")
        if isinstance(prev_issues, list):
            merged_issues.extend(
                [x for x in prev_issues if isinstance(x, dict) and x.get("source") != "seo_sentinel_v3"]
            )

    for c in hygiene.get("fact_contradictions", [])[:10]:
        merged_issues.append({"source": "seo_sentinel_v3", "severity": "CRITICAL", "file": c.get("file"), "message": c.get("issue")})
    for sm_i in sm_audit.get("issues", []):
        merged_issues.append({"source": "seo_sentinel_v3", "severity": "WARNING", "file": "app/sitemap.ts", "message": sm_i})
    for f in live_drift.get("findings", [])[:15]:
        if f.get("severity") in ("CRITICAL", "WARNING"):
            merged_issues.append({
                "source": "seo_sentinel_v3",
                "severity": f.get("severity"),
                "url": f.get("url"),
                "rule": f.get("rule"),
                "message": f.get("message"),
            })

    transport_summary = (
        {
            "https_ok": transport.get("https_ok"),
            "apex_redirect_ok": transport.get("apex_redirect_ok"),
            "missing_headers": transport.get("missing_headers", []),
        }
        if not transport.get("skipped")
        else {}
    )
    cwv_summary = (
        {
            "avg_performance_score": cwv.get("avg_performance_score"),
            "rate_limited": cwv.get("rate_limited", False),
            "pages": cwv.get("pages", []),
        }
        if not cwv.get("skipped")
        else {}
    )
    drift_summary = {
        "urls_checked": live_drift.get("urls_checked", 0),
        "critical": live_drift.get("critical_count", 0),
        "warning": live_drift.get("warning_count", 0),
        "info": live_drift.get("info_count", 0),
        "findings": live_drift.get("findings", [])[:15],
    }

    extended_payload = {
        "snapshot_date": today_str,
        "total_tools": total_tools,
        "total_blogs": total_blogs,
        "sitemap_urls": sitemap_urls,
        "health_score": score_obj["health_score"],
        "schema_warnings_count": len(hygiene.get("schema_warnings", [])),
        "score_breakdown": score_obj["breakdown"],
        "cwv_summary": cwv_summary,
        "drift_summary": drift_summary,
        "transport_summary": transport_summary,
        "issues": merged_issues,
    }
    res = sb_post("seo_health_snapshots", extended_payload, on_conflict="snapshot_date", silent_404=True)
    if res is None:
        base_payload = {
            "snapshot_date": today_str,
            "total_tools": total_tools,
            "total_blogs": total_blogs,
            "sitemap_urls": sitemap_urls,
            "issues": merged_issues,
        }
        sb_post("seo_health_snapshots", base_payload, on_conflict="snapshot_date")

    drift_rows = [
        {
            "url": f.get("url", ""),
            "rule": f.get("rule", "unknown"),
            "severity": f.get("severity", "INFO"),
            "message": f.get("message", "")[:300],
            "old_value": json.dumps(f.get("old"))[:300] if f.get("old") is not None else None,
            "new_value": json.dumps(f.get("new"))[:300] if f.get("new") is not None else None,
        }
        for f in live_drift.get("findings", [])
        if f.get("severity") in ("CRITICAL", "WARNING")
    ]
    if drift_rows:
        sb_post("seo_drift_events", drift_rows[:20], silent_404=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="PursTech SEO/GEO Sentinel v3.1")
    parser.add_argument("--offline", action="store_true", help="Skip live HTTP drift, PSI/CrUX, and GSC API calls")
    parser.add_argument("--skip-cwv", action="store_true", help="Skip Google PSI v5 / CrUX calls")
    parser.add_argument("--update-baseline", action="store_true", help="Update content/seo-drift-baseline.json on disk")
    args = parser.parse_args()

    if not args.offline:
        if requests is None:
            print("[ERROR] Live mode requires `requests` (run `pip install requests` or pass `--offline`).")
            return 1
        allowed, target_ctr = load_master_controls(DEPT_ID)
        if not allowed:
            return 0
    else:
        target_ctr = 0.015

    print("=== PursTech SEO/GEO Sentinel v3.1 — Deterministic + Persistent Live Audit ===")
    hygiene = audit_repo_seo_hygiene(ROOT)
    baseline = load_drift_baseline(offline=args.offline)
    static_drift = check_static_seo_drift(hygiene["drift_map"], baseline)
    sm_audit = hygiene.get("sitemap_audit") or {}

    print(
        f"[HYGIENE] Tools: {hygiene['tools_audited']} | Blogs: {hygiene['blogs_audited']} | "
        f"Metadata flags: {hygiene['metadata_issue_count']} (High: {len(hygiene['high_severity_metadata'])}) | "
        f"Fact contradictions: {len(hygiene['fact_contradictions'])} | "
        f"Deprecated schemas: {len(hygiene['schema_warnings'])} | "
        f"Sitemap issues: {len(sm_audit.get('issues', []))} | "
        f"Static drift changed: {len(static_drift['changed'])}"
    )

    if args.offline:
        live_drift: dict[str, Any] = {"skipped": True, "critical_count": 0, "warning_count": 0, "info_count": 0, "findings": []}
        transport: dict[str, Any] = {"skipped": True}
        cwv: dict[str, Any] = {"skipped": True}
    else:
        transport = check_transport_and_headers()
        print(
            f"[TRANSPORT] HTTPS 200: {transport.get('https_ok')} | "
            f"Apex 301/308->www: {transport.get('apex_redirect_ok')} | "
            f"Missing headers: {transport.get('missing_headers', [])}"
        )
        live_drift = run_live_drift_check(baseline.get("live_snapshots") or {})
        print(
            f"[LIVE DRIFT] Checked {live_drift['urls_checked']} live URLs "
            f"(prior baselines: {len(baseline.get('live_snapshots') or {})}) | "
            f"CRITICAL: {live_drift['critical_count']} | WARNING: {live_drift['warning_count']} | "
            f"INFO: {live_drift['info_count']}"
        )
        save_healthy_live_baselines(live_drift.get("healthy_snapshots") or {})
        blog_videos = check_blog_video_embeds()
        print(
            f"[BLOG-VIDEOS] Checked {blog_videos.get('checked', 0)} embedded YouTube videos | "
            f"Healthy: {blog_videos.get('healthy', 0)} | Broken: {len(blog_videos.get('broken', []))} | Errors: {len(blog_videos.get('errors', []))}"
        )
        for bv in blog_videos.get("broken", []):
            live_drift.setdefault("findings", []).append({
                "url": f"https://www.purstech.com/blog/{bv['slug']}",
                "rule": "broken_youtube_embed",
                "severity": "WARNING",
                "message": f"Embedded YouTube video {bv['videoId']} returned HTTP {bv['status_code']} ({bv['reason']})",
                "old": bv["ytUrl"],
                "new": None,
            })
            live_drift["warning_count"] = int(live_drift.get("warning_count", 0)) + 1
        if args.skip_cwv:
            cwv = {"skipped": True}
        else:
            cwv = check_psi_and_crux()
            print(
                f"[PSI/CrUX] Measured {cwv['urls_measured']} mobile URLs | "
                f"Avg Performance: {cwv.get('avg_performance_score')} | "
                f"Rate-limited: {cwv.get('rate_limited')} | Errors: {len(cwv.get('errors', []))}"
            )

    if args.update_baseline:
        baseline_path = os.path.join(ROOT, "content", "seo-drift-baseline.json")
        new_baseline = {
            "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "tools_count": hygiene["tools_audited"],
            "fingerprints": hygiene["drift_map"],
            "live_snapshots": live_drift.get("healthy_snapshots") or baseline.get("live_snapshots") or {},
        }
        os.makedirs(os.path.dirname(baseline_path), exist_ok=True)
        with open(baseline_path, "w", encoding="utf-8") as fh:
            json.dump(new_baseline, fh, indent=2)
        print(f"[BASELINE] Updated {baseline_path}")

    score_obj = compute_weighted_health_score(hygiene, live_drift, transport, cwv)
    print(f"[HEALTH SCORE] {score_obj['health_score']}/100 | Breakdown: {json.dumps(score_obj['breakdown'])}")

    inspected_ok = 0
    inspected_unindexed = 0
    sxo_count = 0
    gsc_api_calls = 0

    tok = None if args.offline else get_google_ops_token()
    if tok:
        queue_rows = sb_get("gsc_indexing_queue?select=id,url,status,title&limit=100") or []
        existing_map = {r["url"]: r for r in queue_rows if isinstance(r, dict) and r.get("url")}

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

        sxo_leaks = sync_sxo_strike_zone(tok, target_ctr)
        gsc_api_calls += 1
        sxo_count = len(sxo_leaks)
        print(f"[SXO] Synced {sxo_count} high-impression low-CTR (<{target_ctr*100:.1f}%) opportunities.")

        today_str = dt.datetime.now(dt.timezone.utc).date().isoformat()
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
        print("[INFO] GSC API skipped (offline mode or GOOGLE_OPS_REFRESH_TOKEN not set).")

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    summary = (
        f"SEO Sentinel v3.1 ({score_obj['health_score']}/100): "
        f"{hygiene['tools_audited']} tools, {len(hygiene['schema_warnings'])} deprecated schemas, "
        f"{len(hygiene['fact_contradictions'])} contradictions | "
        f"Live Drift: {live_drift.get('critical_count', 0)} crit/{live_drift.get('warning_count', 0)} warn | "
        f"GSC: {inspected_ok} ok/{inspected_unindexed} unindexed | SXO: {sxo_count}"
    )
    print(f"[SUMMARY] {summary}")

    if not args.offline:
        persist_health_snapshot(hygiene, score_obj, live_drift, transport, cwv)
        sb_patch(
            f"company_departments?id=eq.{DEPT_ID}",
            {
                "status": "idle",
                "last_run_at": now_iso,
                "last_result": summary[:300],
                "updated_at": now_iso,
            },
        )
        needs_review = bool(hygiene["fact_contradictions"] or live_drift.get("critical_count", 0) > 0)
        sb_post(
            "company_tasks",
            {
                "department_id": DEPT_ID,
                "sub_department": "SEO Sentinel v3.1 (Drift + CWV + GSC)",
                "task_type": "seo_sentinel_v3_audit",
                "title": summary[:140],
                "status": "ceo_review" if needs_review else "approved",
                "updated_at": now_iso,
            },
        )

    has_hard_fail = bool(hygiene["fact_contradictions"] or live_drift.get("critical_count", 0) > 0)
    return 1 if has_hard_fail else 0


if __name__ == "__main__":
    sys.exit(main())
