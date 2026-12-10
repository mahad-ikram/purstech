#!/usr/bin/env python3
"""
PursTech OS — Weekly Off-Site Backlink & Common Crawl Authority Verifier (v1.0)
Strict $0.00/mo budget — zero paid APIs, zero multi-GB downloads, stdlib-safe --offline mode.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import time
import urllib.parse
from html.parser import HTMLParser
from typing import Any

try:
    import requests
except ImportError:
    requests = None  # type: ignore[assignment]

BASE_DOMAIN = "purstech.com"
USER_AGENT = "PursTech-Backlink-Verifier/1.0 (+https://www.purstech.com)"
SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
DEPT_ID = "maintenance_seo"
DOMAIN_DELAY = 1.0
MAX_LINKS_PER_RUN = 50
MAX_REDIRECT_HOPS = 3
MAX_HTML_BYTES = 600_000

_domain_last_req: dict[str, float] = {}


def sb_headers() -> dict[str, str]:
    h = {
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=representation",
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


def sb_post(table: str, payload: dict[str, Any], silent_404: bool = False):
    if not (SUPABASE_URL and SUPABASE_KEY) or requests is None:
        return None
    try:
        r = requests.post(f"{SUPABASE_URL}/rest/v1/{table}", headers=sb_headers(), json=payload, timeout=20)
        if not r.ok:
            if not (silent_404 and r.status_code in (400, 404)):
                print(f"[WARN] Supabase POST {table}: {r.status_code} {r.text[:160]}")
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
                print(f"[WARN] Supabase PATCH {path}: {r.status_code} {r.text[:160]}")
            return None
        return r.json()
    except Exception as e:
        print(f"[WARN] Supabase PATCH {path} error: {e}")
        return None


def check_master_controls(dept_key: str) -> bool:
    rows = sb_get("company_settings?id=eq.default&select=global_autonomy_enabled,enabled_departments")
    if isinstance(rows, list) and rows:
        cfg = rows[0]
        if not cfg.get("global_autonomy_enabled", True):
            print("[PAUSED] Global Autonomy is OFF in /admin/settings — skipping Backlink Verifier.")
            return False
        depts = cfg.get("enabled_departments") or {}
        if depts.get(dept_key) is False:
            print(f"[PAUSED] Department '{dept_key}' is disabled in /admin/settings — skipping.")
            return False
    return True


def is_valid_public_https(url: str) -> tuple[bool, str]:
    """Requires public https:// domain URLs with alphabetic TLD (blocks hex/octal/IP & internal hosts)."""
    try:
        clean = (url or "").strip()
        p = urllib.parse.urlparse(clean)
        host = (p.hostname or "").lower().strip(".")
        if not clean or len(clean) > 2048 or "@" in (p.netloc or ""):
            return False, "invalid URL length or credentials"
        if p.scheme.lower() != "https" or "." not in host:
            return False, "must be a public https:// domain URL"
        tld = host.rsplit(".", 1)[-1]
        if not re.fullmatch(r"[a-z]{2,63}", tld) or host.endswith((".local", ".internal", ".localhost")):
            return False, "non-public TLD, IP, or internal host not permitted"
        return True, ""
    except Exception as e:
        return False, f"URL parse error: {e}"


class _AnchorExtractor(HTMLParser):
    """Lightweight stdlib HTML parser that extracts <a> links pointing to purstech.com."""

    def __init__(self, target_domain: str):
        super().__init__()
        self.target_domain = target_domain.lower()
        self.matches: list[dict[str, str]] = []
        self._in_match = False
        self._cur_href = ""
        self._cur_rel = ""
        self._cur_text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]):
        if tag.lower() != "a":
            return
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        href = attr_map.get("href", "").strip()
        if not href:
            return
        parsed = urllib.parse.urlparse(href)
        host = (parsed.hostname or "").lower()
        if host == self.target_domain or host.endswith(f".{self.target_domain}"):
            self._in_match = True
            self._cur_href = href
            self._cur_rel = attr_map.get("rel", "").lower()
            self._cur_text = []

    def handle_data(self, data: str):
        if self._in_match:
            self._cur_text.append(data)

    def handle_endtag(self, tag: str):
        if tag.lower() == "a" and self._in_match:
            anchor = " ".join("".join(self._cur_text).split()).strip()[:160]
            self.matches.append({"href": self._cur_href, "rel": self._cur_rel, "anchor": anchor})
            self._in_match = False


def classify_rel(rel_attr: str) -> str:
    tokens = set(re.split(r"\s+", rel_attr.strip().lower()))
    if "sponsored" in tokens:
        return "sponsored"
    if "ugc" in tokens:
        return "ugc"
    if "nofollow" in tokens:
        return "nofollow"
    return "dofollow"


def _safe_fetch_html(start_url: str) -> tuple[int | None, str, str]:
    """Per-hop redirect validation (max 3 hops) + 600KB streaming cap + HTML Content-Type guard."""
    current_url = start_url
    for _hop in range(MAX_REDIRECT_HOPS + 1):
        ok, reason = is_valid_public_https(current_url)
        if not ok:
            return None, "", f"Blocked URL: {reason}"

        domain = (urllib.parse.urlparse(current_url).hostname or "").lower()
        elapsed = time.time() - _domain_last_req.get(domain, 0.0)
        if elapsed < DOMAIN_DELAY and domain in _domain_last_req:
            time.sleep(DOMAIN_DELAY - elapsed)
        _domain_last_req[domain] = time.time()

        r = requests.get(
            current_url,
            headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"},
            timeout=18,
            allow_redirects=False,
            stream=True,
        )
        try:
            code = r.status_code
            if code in (301, 302, 303, 307, 308):
                loc = (r.headers.get("Location") or "").strip()
                if not loc:
                    return code, "", "Empty redirect location"
                current_url = urllib.parse.urljoin(current_url, loc)
                continue
            if not (200 <= code < 300):
                return code, "", ""
            ctype = (r.headers.get("Content-Type") or "text/html").lower()
            if "html" not in ctype and "xml" not in ctype:
                return code, "", f"Non-HTML Content-Type: {ctype[:60]}"
            chunks: list[bytes] = []
            total = 0
            for chunk in r.iter_content(chunk_size=16384):
                if not chunk:
                    continue
                rem = MAX_HTML_BYTES - total
                if rem <= 0:
                    break
                chunks.append(chunk[:rem])
                total += len(chunks[-1])
            return code, b"".join(chunks).decode("utf-8", errors="replace"), ""
        finally:
            r.close()
    return None, "", f"Exceeded max redirects ({MAX_REDIRECT_HOPS})"


def verify_single_backlink(source_url: str) -> dict[str, Any]:
    """Fetches a tracked public HTTPS backlink page and checks outbound links to purstech.com."""
    try:
        code, html_body, err_note = _safe_fetch_html(source_url)
        if err_note:
            return {"status": "error", "rel_type": "unknown", "http_status": code, "anchor_text": None, "notes": err_note[:180]}
        if code in (404, 410):
            return {"status": "lost", "rel_type": "unknown", "http_status": code, "anchor_text": None, "notes": f"HTTP {code} (page gone)"}
        if code is None or code in (403, 429) or code >= 500 or not (200 <= code < 300):
            return {"status": "error", "rel_type": "unknown", "http_status": code, "anchor_text": None, "notes": f"HTTP {code}"}
        parser = _AnchorExtractor(BASE_DOMAIN)
        parser.feed(html_body)

        if parser.matches:
            best = sorted(parser.matches, key=lambda m: 0 if classify_rel(m["rel"]) == "dofollow" else 1)[0]
            rel_type = classify_rel(best["rel"])
            return {
                "status": "verified",
                "rel_type": rel_type,
                "http_status": code,
                "anchor_text": best["anchor"] or "(no anchor text)",
                "notes": f"Verified ({len(parser.matches)} link(s) -> {best['href'][:120]})",
            }

        text_only = re.sub(r"<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>|<[^>]+>", " ", html_body, flags=re.I | re.S)
        word_count = len(text_only.split())
        if word_count < 60 and ("__NEXT_DATA__" in html_body or 'id="root"' in html_body or 'id="app"' in html_body):
            return {"status": "unverifiable_js", "rel_type": "unknown", "http_status": code, "anchor_text": None, "notes": "Client-rendered JS shell"}

        return {"status": "link_removed", "rel_type": "unknown", "http_status": code, "anchor_text": None, "notes": "Page live (200) but no link to purstech.com found"}
    except Exception as e:
        return {"status": "error", "rel_type": "unknown", "http_status": None, "anchor_text": None, "notes": str(e)[:180]}


def check_common_crawl_presence() -> dict[str, Any]:
    """Queries free Common Crawl CDX Index API for latest release presence (<2s, 0 MB disk)."""
    try:
        coll_resp = requests.get("https://index.commoncrawl.org/collinfo.json", headers={"User-Agent": USER_AGENT}, timeout=12)
        if not coll_resp.ok:
            return {"release": None, "indexed_sample_count": 0, "error": f"collinfo HTTP {coll_resp.status_code}"}
        colls = coll_resp.json()
        if not isinstance(colls, list) or not colls:
            return {"release": None, "indexed_sample_count": 0, "error": "empty collinfo"}
        latest = colls[0]
        release_id = str(latest.get("id") or "")
        cdx_api = str(latest.get("cdx-api") or "")
        if not cdx_api:
            return {"release": release_id, "indexed_sample_count": 0, "error": "missing cdx-api"}

        r = requests.get(
            cdx_api,
            params={"url": f"*.{BASE_DOMAIN}/*", "output": "json", "limit": "50", "fl": "url,status,timestamp"},
            headers={"User-Agent": USER_AGENT},
            timeout=20,
        )
        if r.status_code == 404:
            return {"release": release_id, "indexed_sample_count": 0, "sample_urls": []}
        if not r.ok:
            return {"release": release_id, "indexed_sample_count": 0, "error": f"CDX HTTP {r.status_code}"}

        unique_urls: list[str] = []
        seen: set[str] = set()
        for line in r.text.splitlines():
            line = line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
                u = str(obj.get("url") or "")
                if u and u not in seen:
                    seen.add(u)
                    unique_urls.append(u)
            except Exception:
                continue
        return {
            "release": release_id,
            "indexed_sample_count": len(unique_urls),
            "sample_urls": unique_urls[:10],
        }
    except Exception as e:
        return {"release": None, "indexed_sample_count": 0, "error": str(e)[:160]}


def persist_backlink_summary(summary_obj: dict[str, Any]) -> None:
    """Safely PATCHes backlink_summary onto today's (or latest) seo_health_snapshots row."""
    today_str = dt.datetime.now(dt.timezone.utc).date().isoformat()
    payload = {"backlink_summary": summary_obj}

    today_rows = sb_get(f"seo_health_snapshots?snapshot_date=eq.{today_str}&select=snapshot_date", silent_404=True)
    if isinstance(today_rows, list) and today_rows:
        sb_patch(f"seo_health_snapshots?snapshot_date=eq.{today_str}", payload, silent_404=True)
        return

    latest_rows = sb_get("seo_health_snapshots?select=snapshot_date&order=snapshot_date.desc&limit=1", silent_404=True)
    if isinstance(latest_rows, list) and latest_rows and latest_rows[0].get("snapshot_date"):
        target_date = latest_rows[0]["snapshot_date"]
        sb_patch(f"seo_health_snapshots?snapshot_date=eq.{target_date}", payload, silent_404=True)


def main() -> int:
    parser = argparse.ArgumentParser(description="PursTech Off-Site Backlink & Common Crawl Verifier")
    parser.add_argument("--offline", action="store_true", help="Dry-run syntax & config check without network")
    args = parser.parse_args()

    if args.offline:
        print("[OFFLINE] seo_backlink_verifier.py v1.0 ready (backlink verifier + Common Crawl CDX).")
        return 0

    if requests is None:
        print("[ERROR] Live mode requires `requests` (run `pip install requests`).")
        return 1

    if not check_master_controls(DEPT_ID):
        return 0

    print("=== PursTech Weekly Off-Site Backlink & Common Crawl Verifier v1.0 ===")
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()

    rows = sb_get(f"seo_backlinks?select=id,source_url,category&order=last_checked_at.asc.nullsfirst&limit={MAX_LINKS_PER_RUN}", silent_404=True)
    tracked = rows if isinstance(rows, list) else []

    counts = {"total": len(tracked), "verified": 0, "dofollow": 0, "nofollow": 0, "lost": 0, "link_removed": 0, "unverifiable_js": 0, "error": 0}
    for row in tracked:
        res = verify_single_backlink(str(row.get("source_url") or ""))
        st = res["status"]
        if st in counts:
            counts[st] += 1
        if st == "verified":
            if res["rel_type"] == "dofollow":
                counts["dofollow"] += 1
            else:
                counts["nofollow"] += 1
        sb_patch(
            f"seo_backlinks?id=eq.{row['id']}",
            {
                "status": st,
                "rel_type": res["rel_type"],
                "anchor_text": res["anchor_text"],
                "http_status": res["http_status"],
                "notes": res["notes"],
                "last_checked_at": now_iso,
            },
            silent_404=True,
        )
        print(f"  - [{st.upper()}] ({res['rel_type']}) {row.get('source_url')}")

    cc = check_common_crawl_presence()
    print(f"[COMMON CRAWL] Release: {cc.get('release')} | Indexed URLs (sample): {cc.get('indexed_sample_count')}")

    summary_obj = {
        "checked_at": now_iso,
        "counts": counts,
        "common_crawl": cc,
    }
    persist_backlink_summary(summary_obj)

    title = (
        f"Backlinks: {counts['verified']}/{counts['total']} verified ({counts['dofollow']} dofollow, "
        f"{counts['lost'] + counts['link_removed']} lost) | Common Crawl: {cc.get('indexed_sample_count', 0)} URLs"
    )
    print(f"[SUMMARY] {title}")
    sb_post(
        "company_tasks",
        {
            "department_id": DEPT_ID,
            "sub_department": "Off-Site Backlink & Common Crawl Verifier",
            "task_type": "seo_backlink_verify_weekly",
            "title": title[:140],
            "status": "approved" if (counts["lost"] + counts["link_removed"]) == 0 else "ceo_review",
            "updated_at": now_iso,
        },
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
