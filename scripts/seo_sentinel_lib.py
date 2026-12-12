#!/usr/bin/env python3
"""
PursTech OS — Zero-Cost Live SEO Sentinel Library (v1.1 Hardened)
Ports high-leverage deterministic engines from MIT-licensed claude-seo (AgriciDaniel)
to run cleanly on GitHub Actions ($0.00/mo, zero Playwright, zero paid APIs):

1. Live 17-Rule SEO Drift Engine (with 1x transient retry on 502/503/504/timeout):
   - Fetches live rendered HTML from production URLs on https://www.purstech.com
   - Extracts HTTP status, final URL, title, meta description, canonical, robots, H1/H2,
     JSON-LD @types + schema hash, OG title, and normalized HTML content hash
   - Diffs against stored baseline (Supabase `seo_drift_baselines` or JSON fallback)

2. Free Google PageSpeed Insights v5 + CrUX Field CWV Checker (with HTTP 429 short-circuit):
   - Queries Google's free PSI v5 API (optional PAGESPEED_API_KEY; works free without one too)
   - Short-circuits cleanly on HTTP 429 so shared CI runners never stall or distort health scores

3. Transport, Redirect & Security Header Auditor:
   - Verifies HTTPS 200 on https://www.purstech.com, apex 301/308 redirect (https://purstech.com -> www),
     and core security headers (HSTS, X-Content-Type-Options, X-Frame-Options/CSP)
"""

from __future__ import annotations

import hashlib
import html
import json
import os
import re
import time
from typing import Any
from urllib.parse import quote as url_quote, urlparse

try:
    import requests
except ImportError:
    requests = None  # type: ignore[assignment]

USER_AGENT = "PursTech-SEO-Sentinel/3.1 (+https://www.purstech.com)"

DEFAULT_LIVE_DRIFT_URLS = [
    "https://www.purstech.com/",
    "https://www.purstech.com/tools",
    "https://www.purstech.com/blog",
    "https://www.purstech.com/tools/word-counter",
    "https://www.purstech.com/tools/image-to-excel",
    "https://www.purstech.com/tools/pdf-merger",
    "https://www.purstech.com/tools/image-compressor",
    "https://www.purstech.com/tools/adsense-checker",
]

DEFAULT_CWV_URLS = [
    "https://www.purstech.com/",
    "https://www.purstech.com/tools",
    "https://www.purstech.com/tools/word-counter",
    "https://www.purstech.com/tools/image-to-excel",
    "https://www.purstech.com/tools/pdf-merger",
]

DEPRECATED_SCHEMA_TYPES = {
    "HowTo",
    "SpecialAnnouncement",
    "CourseInfo",
    "EstimatedSalary",
    "LearningVideo",
}


def _get_with_retry(url: str, timeout: int = 15, allow_redirects: bool = True) -> Any:
    if requests is None:
        raise RuntimeError("requests package not installed")
    """Fetches a URL with 1 automatic retry on transient network errors or 502/503/504."""
    last_exc: Exception | None = None
    for attempt in range(2):
        try:
            r = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=timeout, allow_redirects=allow_redirects)
            if r.status_code in (502, 503, 504) and attempt == 0:
                time.sleep(2.0)
                continue
            return r
        except requests.RequestException as e:
            last_exc = e
            if attempt == 0:
                time.sleep(2.0)
    assert last_exc is not None
    raise last_exc


def _strip_tags(raw: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", raw or "")
    return re.sub(r"\s+", " ", html.unescape(txt)).strip()


def _extract_meta(raw_html: str, name_or_prop: str, attr: str = "name") -> str:
    pattern = (
        rf'<meta\b[^>]*\b{attr}\s*=\s*["\']{re.escape(name_or_prop)}["\'][^>]*\bcontent\s*=\s*["\']([^"\']*)["\']'
        rf'|<meta\b[^>]*\bcontent\s*=\s*["\']([^"\']*)["\'][^>]*\b{attr}\s*=\s*["\']{re.escape(name_or_prop)}["\']'
    )
    m = re.search(pattern, raw_html, flags=re.IGNORECASE)
    if not m:
        return ""
    return html.unescape((m.group(1) or m.group(2) or "").strip())


def parse_live_html_snapshot(url: str, status_code: int, final_url: str, raw_html: str) -> dict[str, Any]:
    """Extracts SEO-critical elements from live rendered HTML for 17-rule drift comparison."""
    title_m = re.search(r"<title[^>]*>(.*?)</title>", raw_html, flags=re.IGNORECASE | re.DOTALL)
    title = _strip_tags(title_m.group(1)) if title_m else ""

    meta_desc = _extract_meta(raw_html, "description", "name")
    meta_robots = _extract_meta(raw_html, "robots", "name")
    og_title = _extract_meta(raw_html, "og:title", "property")

    canon_m = re.search(
        r'<link\b[^>]*\brel\s*=\s*["\']canonical["\'][^>]*\bhref\s*=\s*["\']([^"\']+)["\']'
        r'|<link\b[^>]*\bhref\s*=\s*["\']([^"\']+)["\'][^>]*\brel\s*=\s*["\']canonical["\']',
        raw_html,
        flags=re.IGNORECASE,
    )
    canonical = html.unescape((canon_m.group(1) or canon_m.group(2) or "").strip()) if canon_m else ""

    h1s = [_strip_tags(m) for m in re.findall(r"<h1\b[^>]*>(.*?)</h1>", raw_html, flags=re.IGNORECASE | re.DOTALL)]
    h1s = [h for h in h1s if h]
    h2_count = len(re.findall(r"<h2\b[^>]*>", raw_html, flags=re.IGNORECASE))

    ld_blocks = re.findall(
        r'<script\b[^>]*type\s*=\s*["\']application/ld\+json["\'][^>]*>(.*?)</script>',
        raw_html,
        flags=re.IGNORECASE | re.DOTALL,
    )
    schema_types: list[str] = []
    normalized_schemas: list[str] = []
    for blk in ld_blocks:
        blk_s = blk.strip()
        if not blk_s:
            continue
        try:
            parsed = json.loads(blk_s)
            normalized_schemas.append(json.dumps(parsed, sort_keys=True))
            nodes = parsed if isinstance(parsed, list) else [parsed]
            for node in nodes:
                if isinstance(node, dict):
                    if "@graph" in node and isinstance(node["@graph"], list):
                        for g in node["@graph"]:
                            if isinstance(g, dict) and g.get("@type"):
                                t = g["@type"]
                                schema_types.extend(t if isinstance(t, list) else [str(t)])
                    elif node.get("@type"):
                        t = node["@type"]
                        schema_types.extend(t if isinstance(t, list) else [str(t)])
        except Exception:
            schema_types.append("INVALID_JSON_LD")

    schema_hash = hashlib.sha256("||".join(sorted(normalized_schemas)).encode("utf-8")).hexdigest()[:16]

    body_m = re.search(r"<body\b[^>]*>(.*?)</body>", raw_html, flags=re.IGNORECASE | re.DOTALL)
    body_raw = body_m.group(1) if body_m else raw_html
    body_no_scripts = re.sub(r"<(script|style|noscript)\b[^>]*>.*?</\1>", " ", body_raw, flags=re.IGNORECASE | re.DOTALL)
    body_text = _strip_tags(body_no_scripts)
    html_hash = hashlib.sha256(body_text.encode("utf-8")).hexdigest()[:16]

    return {
        "url": url,
        "final_url": final_url,
        "status_code": status_code,
        "title": title,
        "meta_description": meta_desc,
        "canonical": canonical,
        "meta_robots": meta_robots,
        "og_title": og_title,
        "h1": h1s,
        "h2_count": h2_count,
        "schema_types": sorted(set(schema_types)),
        "schema_hash": schema_hash,
        "html_hash": html_hash,
        "word_count": len(body_text.split()),
    }


def compare_live_snapshots(old: dict[str, Any], cur: dict[str, Any]) -> list[dict[str, Any]]:
    """Applies claude-seo's deterministic SEO drift rules across CRITICAL / WARNING / INFO."""
    findings: list[dict[str, Any]] = []
    url = cur.get("url", "")

    def add(rule: str, severity: str, message: str, old_val: Any = None, new_val: Any = None):
        findings.append({
            "url": url,
            "rule": rule,
            "severity": severity,
            "message": message,
            "old": old_val,
            "new": new_val,
        })

    # CRITICAL rules
    if cur.get("status_code", 0) >= 400:
        add("http_status_error", "CRITICAL", f"Live page returned HTTP {cur.get('status_code')}", old.get("status_code"), cur.get("status_code"))
    if "noindex" in (cur.get("meta_robots") or "").lower() and "noindex" not in (old.get("meta_robots") or "").lower():
        add("noindex_added", "CRITICAL", "Accidental noindex directive added to meta robots", old.get("meta_robots"), cur.get("meta_robots"))
    if old.get("canonical") and not cur.get("canonical"):
        add("canonical_removed", "CRITICAL", "Canonical tag disappeared from live HTML", old.get("canonical"), "")
    elif old.get("canonical") and cur.get("canonical") and old["canonical"] != cur["canonical"]:
        add("canonical_changed", "CRITICAL", "Canonical URL changed", old["canonical"], cur["canonical"])
    if old.get("title") and not cur.get("title"):
        add("title_removed", "CRITICAL", "Page <title> tag is missing", old.get("title"), "")
    if old.get("h1") and not cur.get("h1"):
        add("h1_removed", "CRITICAL", "Primary <h1> disappeared from rendered HTML", old.get("h1"), [])
    if "INVALID_JSON_LD" in (cur.get("schema_types") or []):
        add("invalid_json_ld", "CRITICAL", "Malformed JSON-LD script block detected in live HTML")
    if old.get("schema_types") and not cur.get("schema_types"):
        add("schema_dropped", "CRITICAL", "All JSON-LD structured data dropped from live page", old.get("schema_types"), [])

    # WARNING rules
    if old.get("title") and cur.get("title") and old["title"] != cur["title"]:
        add("title_changed", "WARNING", "Page <title> changed", old["title"], cur["title"])
    if old.get("meta_description") and not cur.get("meta_description"):
        add("meta_description_removed", "WARNING", "Meta description removed", old.get("meta_description"), "")
    elif old.get("meta_description") and cur.get("meta_description") and old["meta_description"] != cur["meta_description"]:
        add("meta_description_changed", "WARNING", "Meta description changed", old["meta_description"][:90], cur["meta_description"][:90])
    if old.get("h1") and cur.get("h1") and old["h1"] != cur["h1"]:
        add("h1_changed", "WARNING", "Primary <h1> text changed", old["h1"], cur["h1"])
    dep_found = sorted(set(cur.get("schema_types") or []) & DEPRECATED_SCHEMA_TYPES)
    if dep_found:
        add("deprecated_schema_live", "WARNING", f"Deprecated Google rich result schema live: {', '.join(dep_found)}", None, dep_found)
    if old.get("word_count", 0) >= 200 and cur.get("word_count", 0) < int(old["word_count"] * 0.65):
        add("content_drop", "WARNING", f"Visible word count dropped >35% ({old['word_count']} -> {cur['word_count']})", old["word_count"], cur["word_count"])

    # INFO rules
    if old.get("schema_hash") and cur.get("schema_hash") and old["schema_hash"] != cur["schema_hash"] and not any(f["rule"] == "schema_dropped" for f in findings):
        add("schema_modified", "INFO", "JSON-LD structured data content changed", old.get("schema_types"), cur.get("schema_types"))
    if old.get("og_title") and cur.get("og_title") and old["og_title"] != cur["og_title"]:
        add("og_title_changed", "INFO", "Open Graph title changed", old["og_title"], cur["og_title"])

    return findings


def run_live_drift_check(
    baseline_live: dict[str, dict[str, Any]],
    urls: list[str] | None = None,
    timeout: int = 15,
) -> dict[str, Any]:
    """Fetches production URLs (with 1x transient retry) and diffs against stored live snapshots."""
    target_urls = urls or DEFAULT_LIVE_DRIFT_URLS
    current_snapshots: dict[str, dict[str, Any]] = {}
    healthy_snapshots: dict[str, dict[str, Any]] = {}
    all_findings: list[dict[str, Any]] = []
    fetch_errors: list[str] = []

    for u in target_urls:
        try:
            r = _get_with_retry(u, timeout=timeout, allow_redirects=True)
            snap = parse_live_html_snapshot(u, r.status_code, r.url, r.text)
            current_snapshots[u] = snap
            url_findings: list[dict[str, Any]] = []
            if u in baseline_live:
                url_findings = compare_live_snapshots(baseline_live[u], snap)
            else:
                if snap["status_code"] >= 400:
                    url_findings.append({"url": u, "rule": "http_status_error", "severity": "CRITICAL", "message": f"HTTP {snap['status_code']}"})
                if "noindex" in snap["meta_robots"].lower():
                    url_findings.append({"url": u, "rule": "noindex_present", "severity": "CRITICAL", "message": "Live page has noindex"})
                if "INVALID_JSON_LD" in snap["schema_types"]:
                    url_findings.append({"url": u, "rule": "invalid_json_ld", "severity": "CRITICAL", "message": "Malformed JSON-LD"})
            all_findings.extend(url_findings)
            # Only promote to known-good baseline if this URL had zero CRITICAL findings
            if not any(f["severity"] == "CRITICAL" for f in url_findings) and snap["status_code"] == 200:
                healthy_snapshots[u] = snap
        except Exception as e:
            fetch_errors.append(f"{u}: {e}")
        time.sleep(0.2)

    crit = [f for f in all_findings if f["severity"] == "CRITICAL"]
    warn = [f for f in all_findings if f["severity"] == "WARNING"]
    info = [f for f in all_findings if f["severity"] == "INFO"]

    return {
        "skipped": False,
        "urls_checked": len(current_snapshots),
        "fetch_errors": fetch_errors,
        "critical_count": len(crit),
        "warning_count": len(warn),
        "info_count": len(info),
        "findings": all_findings,
        "snapshots": current_snapshots,
        "healthy_snapshots": healthy_snapshots,
    }


def check_transport_and_headers(primary_url: str = "https://www.purstech.com/") -> dict[str, Any]:
    """Verifies HTTPS 200, apex->www 301/308 redirect, and key security headers."""
    parsed = urlparse(primary_url)
    apex_url = f"https://{parsed.netloc.removeprefix('www.')}/"
    result: dict[str, Any] = {
        "skipped": False,
        "https_ok": False,
        "status_code": 0,
        "apex_redirect_ok": False,
        "apex_status": 0,
        "missing_headers": [],
    }
    try:
        r = _get_with_retry(primary_url, timeout=15, allow_redirects=True)
        result["status_code"] = r.status_code
        result["https_ok"] = r.status_code == 200 and r.url.startswith("https://")
        hdrs = {k.lower(): v for k, v in r.headers.items()}
        for required in ["strict-transport-security", "x-content-type-options"]:
            if required not in hdrs:
                result["missing_headers"].append(required)
        if "x-frame-options" not in hdrs and "content-security-policy" not in hdrs:
            result["missing_headers"].append("x-frame-options|csp")
    except Exception as e:
        result["error"] = str(e)

    try:
        r_apex = _get_with_retry(apex_url, timeout=12, allow_redirects=False)
        result["apex_status"] = r_apex.status_code
        loc = r_apex.headers.get("Location", "")
        result["apex_redirect_ok"] = r_apex.status_code in (301, 308) and "www.purstech.com" in loc
    except Exception as e:
        result["apex_error"] = str(e)

    return result


def check_psi_and_crux(urls: list[str] | None = None, strategy: str = "mobile") -> dict[str, Any]:
    """
    Queries free Google PageSpeed Insights v5 API (with CrUX field data + Lighthouse scores).
    Uses PAGESPEED_API_KEY if set; short-circuits cleanly on HTTP 429 so CI never stalls.
    """
    api_key = os.environ.get("PAGESPEED_API_KEY", "").strip()
    target_urls = urls or DEFAULT_CWV_URLS
    results: list[dict[str, Any]] = []
    errors: list[str] = []
    rate_limited = False

    for u in target_urls:
        params: list[tuple[str, str]] = [
            ("url", u),
            ("strategy", strategy),
            ("category", "performance"),
            ("category", "seo"),
        ]
        if api_key:
            params.append(("key", api_key))
        try:
            r = requests.get(
                "https://www.googleapis.com/pagespeedonline/v5/runPagespeed",
                params=params,
                timeout=30,
            )
            if r.status_code == 429:
                rate_limited = True
                errors.append(f"{u}: HTTP 429 (anonymous PSI quota reached — add free PAGESPEED_API_KEY secret)")
                break
            if not r.ok:
                errors.append(f"{u}: HTTP {r.status_code}")
                continue
            data = r.json()
            lh = data.get("lighthouseResult", {})
            cats = lh.get("categories", {})
            audits = lh.get("audits", {})
            crux = (data.get("loadingExperience") or {}).get("metrics") or {}

            def _crux_p75(key: str) -> Any:
                m = crux.get(key)
                return m.get("percentile") if isinstance(m, dict) else None

            perf_score = cats.get("performance", {}).get("score")
            seo_score = cats.get("seo", {}).get("score")

            def _lab_num(key: str, ndigits: int | None = None) -> Any:
                val = (audits.get(key) or {}).get("numericValue")
                if not isinstance(val, (int, float)):
                    return None
                return round(val, ndigits) if ndigits is not None else round(val)

            results.append({
                "url": u,
                "strategy": strategy,
                "performance_score": round(perf_score * 100) if isinstance(perf_score, (int, float)) else None,
                "seo_score": round(seo_score * 100) if isinstance(seo_score, (int, float)) else None,
                "crux_lcp_ms": _crux_p75("LARGEST_CONTENTFUL_PAINT_MS"),
                "crux_inp_ms": _crux_p75("INTERACTION_TO_NEXT_PAINT"),
                "crux_cls_x100": _crux_p75("CUMULATIVE_LAYOUT_SHIFT_SCORE"),
                "crux_ttfb_ms": _crux_p75("EXPERIMENTAL_TIME_TO_FIRST_BYTE"),
                "lab_lcp_ms": _lab_num("largest-contentful-paint"),
                "lab_cls": _lab_num("cumulative-layout-shift", 3),
                "lab_tbt_ms": _lab_num("total-blocking-time"),
            })
        except Exception as e:
            errors.append(f"{u}: {e}")
        time.sleep(0.5)

    perf_scores = [x["performance_score"] for x in results if x.get("performance_score") is not None]
    avg_perf = round(sum(perf_scores) / len(perf_scores), 1) if perf_scores else None

    return {
        "skipped": False,
        "rate_limited": rate_limited,
        "strategy": strategy,
        "urls_measured": len(results),
        "avg_performance_score": avg_perf,
        "pages": results,
        "errors": errors,
    }
def check_blog_video_embeds(media_dir: str | None = None, timeout: int = 10) -> dict[str, Any]:
    """
    Verifies every YouTube video embedded in content/blog-media/*.json via free YouTube oEmbed.
    Distinguishes confirmed dead/private videos (HTTP 401/403/404) from transient network errors.
    """
    if requests is None:
        return {"skipped": True, "checked": 0, "healthy": 0, "broken": [], "errors": ["requests not installed"]}

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    target_dir = media_dir or os.path.join(root, "content", "blog-media")
    if not os.path.isdir(target_dir):
        return {"skipped": False, "checked": 0, "healthy": 0, "broken": [], "errors": []}

    checked = 0
    healthy = 0
    broken: list[dict[str, Any]] = []
    errors: list[str] = []

    for fname in sorted(os.listdir(target_dir)):
        if not fname.endswith(".json"):
            continue
        slug = fname[:-5]
        fpath = os.path.join(target_dir, fname)
        try:
            with open(fpath, "r", encoding="utf-8") as fh:
                data = json.load(fh)
        except Exception as e:
            errors.append(f"{slug}: invalid JSON ({e})")
            continue

        ve = data.get("videoEmbed") if isinstance(data, dict) else None
        if not isinstance(ve, dict) or not ve.get("videoId"):
            continue

        video_id = str(ve.get("videoId", "")).strip()
        if not re.match(r"^[A-Za-z0-9_-]{11}$", video_id):
            broken.append({
                "slug": slug,
                "videoId": video_id[:20],
                "ytUrl": "",
                "status_code": 400,
                "reason": "Malformed YouTube videoId in sidecar",
            })
            continue
        if checked >= 200:
            break
        orientation = str(ve.get("orientation") or "16:9")
        yt_url = (
            f"https://www.youtube.com/shorts/{video_id}"
            if orientation == "9:16"
            else f"https://www.youtube.com/watch?v={video_id}"
        )
        checked += 1
        try:
            oembed_url = f"https://www.youtube.com/oembed?url={url_quote(yt_url, safe='')}&format=json"
            r = _get_with_retry(oembed_url, timeout=timeout, allow_redirects=True)
            if r.status_code == 200:
                healthy += 1
            elif r.status_code in (401, 403, 404):
                broken.append({
                    "slug": slug,
                    "videoId": video_id,
                    "ytUrl": yt_url,
                    "status_code": r.status_code,
                    "reason": "Video deleted, private, or embedding disabled",
                })
            else:
                errors.append(f"{slug} ({video_id}): transient HTTP {r.status_code}")
        except Exception as e:
            errors.append(f"{slug} ({video_id}): {e}")
        time.sleep(0.15)

    return {
        "skipped": False,
        "checked": checked,
        "healthy": healthy,
        "broken": broken,
        "errors": errors,
    }
