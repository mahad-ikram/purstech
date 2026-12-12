#!/usr/bin/env python3
"""
PursTech OS — Post-Deploy Auto-Indexing & GSC Queue Populator (Hardened v2)
1. Detects newly added tool or blog slugs from git diff HEAD~1..HEAD.
2. Submits newly detected URLs directly to IndexNow (Bing/Copilot/Yandex).
3. Submits sitemap to Google Search Console API when GOOGLE_OPS_REFRESH_TOKEN is set.
4. Inserts every new canonical URL into Supabase gsc_indexing_queue for /admin/seo.
"""
import glob
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://www.purstech.com"

def post_supabase(table: str, payload: dict, on_conflict: str | None = None):
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not url or not key:
        return None
    endpoint = f"{url}/rest/v1/{table}"
    if on_conflict:
        endpoint += f"?on_conflict={on_conflict}"
    headers = {
        "apikey": key,
        "Content-Type": "application/json",
        "Prefer": "return=representation,resolution=merge-duplicates",
    }
    if not (key.startswith("sb_secret_") or key.startswith("sb_publishable_")):
        headers["Authorization"] = f"Bearer {key}"
    req = urllib.request.Request(endpoint, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except Exception as e:
        print(f"[WARN] Supabase write skipped: {e}")
        return None

def detect_new_urls() -> list[tuple[str, str, str]]:
    found = []
    try:
        diff_files = subprocess.check_output(
            ["git", "diff", "--name-status", "HEAD~1", "HEAD"], cwd=ROOT, text=True
        ).splitlines()
        for ln in diff_files:
            parts = ln.split("\t")
            if len(parts) >= 2 and parts[0].startswith("A"):
                m = re.match(r"^app/tools/([^/]+)/page\.tsx$", parts[1])
                if m:
                    slug = m.group(1)
                    found.append((f"{BASE}/tools/{slug}", "tool", slug.replace("-", " ").title()))

        blog_diff = subprocess.check_output(
            ["git", "diff", "HEAD~1", "HEAD", "--", "app/blog/data.ts"], cwd=ROOT, text=True
        )
        for m in re.finditer(r'^\+\s*"([a-z0-9-]+)":\s*\{', blog_diff, re.M):
            slug = m.group(1)
            found.append((f"{BASE}/blog/{slug}", "blog", slug.replace("-", " ").title()))

        # Also index newly merged editorial drafts & substantively upgraded blog-media sidecars
        for ln in diff_files:
            parts = ln.split("\t")
            if len(parts) >= 2 and parts[0][:1] in ("A", "M"):
                m_draft = re.match(r"^content/editorial-drafts/([a-z0-9-]+)\.json$", parts[1])
                m_media = re.match(r"^content/blog-media/([a-z0-9-]+)\.json$", parts[1])
                if m_draft:
                    slug = m_draft.group(1)
                    found.append((f"{BASE}/blog/{slug}", "blog", slug.replace("-", " ").title()))
                elif m_media:
                    slug = m_media.group(1)
                    found.append((f"{BASE}/blog/{slug}", "blog", slug.replace("-", " ").title()))

        # Deduplicate while preserving order
        seen_urls = set()
        deduped = []
        for item in found:
            if item[0] not in seen_urls:
                seen_urls.add(item[0])
                deduped.append(item)
        found = deduped
    except Exception as e:
        print(f"[INFO] Diff detection note: {e}")
    return found

def submit_indexnow(urls: list[str]) -> bool:
    if not urls:
        return False
    # Auto-discover existing 32-char hex IndexNow key file in public/
    key = None
    for p in glob.glob(os.path.join(ROOT, "public", "*.txt")):
        stem = os.path.splitext(os.path.basename(p))[0]
        if re.fullmatch(r"[a-f0-9]{16,64}", stem):
            key = stem
            break
    if not key:
        print("[WARN] No IndexNow key file found in public/; skipping IndexNow ping.")
        return False
    payload = {
        "host": "www.purstech.com",
        "key": key,
        "keyLocation": f"{BASE}/{key}.txt",
        "urlList": urls,
    }
    req = urllib.request.Request(
        "https://api.indexnow.org/indexnow",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            ok = resp.status in (200, 202)
            print(f"IndexNow submitted {len(urls)} URLs (HTTP {resp.status}).")
            return ok
    except Exception as e:
        print(f"[WARN] IndexNow submit failed: {e}")
        return False

def submit_gsc_sitemap() -> bool:
    cid = os.environ.get("GOOGLE_CLIENT_ID", "")
    sec = os.environ.get("GOOGLE_CLIENT_SECRET", "")
    ref = os.environ.get("GOOGLE_OPS_REFRESH_TOKEN", "")
    if not (cid and sec and ref):
        return False
    try:
        data = urllib.parse.urlencode({
            "client_id": cid, "client_secret": sec, "refresh_token": ref, "grant_type": "refresh_token",
        }).encode("utf-8")
        tok_req = urllib.request.Request("https://oauth2.googleapis.com/token", data=data, method="POST")
        with urllib.request.urlopen(tok_req, timeout=20) as resp:
            token = json.loads(resp.read().decode("utf-8"))["access_token"]
        site = urllib.parse.quote("sc-domain:purstech.com", safe="")
        feed = urllib.parse.quote(f"{BASE}/sitemap.xml", safe="")
        put_req = urllib.request.Request(
            f"https://www.googleapis.com/webmasters/v3/sites/{site}/sitemaps/{feed}",
            headers={"Authorization": f"Bearer {token}"},
            method="PUT",
        )
        with urllib.request.urlopen(put_req, timeout=20):
            print("Submitted sitemap.xml to Google Search Console API.")
            return True
    except Exception as e:
        print(f"[WARN] GSC sitemap submit skipped: {e}")
        return False

def main() -> int:
    new_urls = detect_new_urls()
    indexnow_ok = submit_indexnow([u[0] for u in new_urls])
    sitemap_ok = submit_gsc_sitemap()
    for url, ptype, title in new_urls:
        post_supabase("gsc_indexing_queue", {
            "url": url,
            "page_type": ptype,
            "title": title,
            "indexnow_submitted": indexnow_ok,
            "sitemap_submitted": sitemap_ok,
            "status": "pending_manual_request",
        }, on_conflict="url")
        print(f"Queued in /admin/seo: {url} (indexnow={indexnow_ok}, sitemap={sitemap_ok})")
    print(f"Post-deploy indexing complete. New URLs queued: {len(new_urls)}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
