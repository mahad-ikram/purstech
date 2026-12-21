#!/usr/bin/env python3
"""
PursTech OS — Department 3: Editorial & Content Engine (Phase 4E — Fully Hardened)
- Respects live Supabase company_settings Master Controls (global_autonomy_enabled & enabled_departments.editorial)
- Pulls live GSC Strike-Zone Queries (sc-domain:purstech.com, Pos 3.5-25, high impressions, low CTR)
- Deduplicates against local content/editorial-drafts/*.json, Supabase blog_posts, and gsc_opportunities
  using whole-word + token-overlap matching and normalized (query, page_url) keys; preserves done statuses
- 2-Pass Anti-Slop Humanizer Pipeline ($0.00/mo) with truncation protection, factual verification & honest Pass-2B scoring
- Self-hosts Pixabay 1280x720 (16:9 Discover) WebP thumbnail under public/blog/<slug>.webp
  with redirect-safe HTTPS host allowlist, Content-Type check, 15 MB cap, 40 MP guard & path containment
- Only writes draft JSON & WebP to disk when QA score >= 85; marks picked GSC query pr_opened
"""

from __future__ import annotations

import datetime as dt
import glob
import io
import json
import os
import re
import sys
from typing import Any
from urllib.parse import urljoin, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seo_qrg_lib import analyse_content_quality, analyse_metadata_pair

import requests
from urllib.parse import quote as url_quote
from PIL import Image
from blog_creative_engine import build_youtube_embed_payload, generate_blog_creative_bundle

Image.MAX_IMAGE_PIXELS = 40_000_000  # Block decompression bombs while allowing 4K photos

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
PIXABAY_API_KEY = os.environ.get("PIXABAY_API_KEY", "")

DRAFTS_DIR = "content/editorial-drafts"
BLOG_IMG_DIR = "public/blog"
DONE_STATUSES = {"pr_opened", "drafted", "published", "dismissed"}
MAX_IMAGE_BYTES = 15 * 1024 * 1024  # 15 MB cap for downloaded Pixabay media
MAX_REDIRECTS = 2

AI_SLOP_PHRASES = [
    "in today's fast-paced digital world",
    "in today's digital landscape",
    "delve into",
    "game-changer",
    "game changer",
    "unlock the power of",
    "revolutionize",
    "tapestry",
    "it is important to note that",
    "in conclusion,",
    "without further ado",
    "harness the power",
    "navigate the complexities",
    "elevate your",
    "seamless experience",
    "comprehensive guide",
]


def normalize_key(text: str) -> str:
    """Normalizes queries/titles/slugs to lowercase single-spaced alphanumerics for deduplication."""
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", str(text or "").lower())).strip()


def normalize_page_url(url: str) -> str:
    """Normalizes page URLs for consistent opportunity status lookup (case/www/trailing-slash agnostic)."""
    u = str(url or "").strip().lower().rstrip("/")
    u = re.sub(r"^https?://www\.", "https://", u)
    return u


def sb_headers() -> dict[str, str]:
    headers = {
        "apikey": SUPABASE_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    if SUPABASE_KEY and not (SUPABASE_KEY.startswith("sb_secret_") or SUPABASE_KEY.startswith("sb_publishable_")):
        headers["Authorization"] = f"Bearer {SUPABASE_KEY}"
    return headers


def sb_post(table: str, payload: dict[str, Any], on_conflict: str | None = None):
    if not (SUPABASE_URL and SUPABASE_KEY):
        return None
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    hdrs = sb_headers()
    if on_conflict:
        url += f"?on_conflict={on_conflict}"
        hdrs["Prefer"] = "resolution=merge-duplicates,return=representation"
    try:
        r = requests.post(url, headers=hdrs, json=payload, timeout=20)
        if not r.ok:
            print(f"[WARN] Supabase {table} HTTP {r.status_code}: {r.text[:220]}")
            return None
        return r.json()
    except Exception as e:
        print(f"[WARN] Supabase {table} request failed: {e}")
        return None


def check_master_controls(dept_id: str) -> bool:
    """Checks live Supabase company_settings Master Controls before running."""
    if not (SUPABASE_URL and SUPABASE_KEY):
        return True
    try:
        r = requests.get(f"{SUPABASE_URL}/rest/v1/company_settings?id=eq.default&select=*", headers=sb_headers(), timeout=12)
        if r.ok and isinstance(r.json(), list) and r.json():
            st = r.json()[0]
            if not st.get("global_autonomy_enabled", True):
                print("[PAUSED] Global Autonomous Operations is OFF in /admin/settings.")
                return False
            en = st.get("enabled_departments") or {}
            if en.get(dept_id) is False:
                print(f"[PAUSED] Department '{dept_id}' is disabled in /admin/settings.")
                return False
    except Exception as e:
        print(f"[WARN] Master controls check skipped: {e}")
    return True


def get_google_ops_token() -> str | None:
    cid = os.environ.get("GOOGLE_CLIENT_ID", "")
    sec = os.environ.get("GOOGLE_CLIENT_SECRET", "")
    ref = os.environ.get("GOOGLE_OPS_REFRESH_TOKEN", "")
    if not (cid and sec and ref):
        return None
    try:
        r = requests.post(
            "https://oauth2.googleapis.com/token",
            data={"client_id": cid, "client_secret": sec, "refresh_token": ref, "grant_type": "refresh_token"},
            timeout=20,
        )
        return r.json().get("access_token") if r.ok else None
    except Exception as e:
        print(f"[WARN] Google OAuth token refresh failed: {e}")
        return None


def fetch_gsc_strike_zone_queries(token: str | None) -> list[dict[str, Any]]:
    """Pulls live GSC strike-zone queries (Position 3.5-25, high impressions, low CTR) from sc-domain:purstech.com."""
    if not token:
        return []
    try:
        end_d = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1)).strftime("%Y-%m-%d")
        start_d = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=28)).strftime("%Y-%m-%d")
        sr = requests.get("https://www.googleapis.com/webmasters/v3/sites", headers={"Authorization": f"Bearer {token}"}, timeout=15)
        site_url = "sc-domain:purstech.com"
        if sr.ok:
            entries = [e["siteUrl"] for e in sr.json().get("siteEntry", [])]
            if "sc-domain:purstech.com" in entries:
                site_url = "sc-domain:purstech.com"
            else:
                site_url = next((u for u in entries if "purstech.com" in u), site_url)
        ep = f"https://www.googleapis.com/webmasters/v3/sites/{requests.utils.quote(site_url, safe='')}/searchAnalytics/query"
        r = requests.post(
            ep,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={
                "startDate": start_d,
                "endDate": end_d,
                "dimensions": ["query", "page"],
                "dimensionFilterGroups": [
                    {
                        "filters": [
                            {
                                "dimension": "query",
                                "operator": "includingRegex",
                                "expression": r"^(how|what|why|when|where|which|can|does|is|best|vs|compare)\b|(\S+\s+){4,}\S+",
                            }
                        ]
                    }
                ],
                "rowLimit": 150,
                "dataState": "all",
            },
            timeout=25,
        )
        if not r.ok or not r.json().get("rows"):
            r = requests.post(
                ep,
                headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
                json={"startDate": start_d, "endDate": end_d, "dimensions": ["query", "page"], "rowLimit": 150, "dataState": "all"},
                timeout=25,
            )
        if not r.ok:
            return []
        hits = []
        for rw in r.json().get("rows", []):
            impr = int(rw.get("impressions", 0))
            pos = float(rw.get("position", 99))
            ctr = float(rw.get("ctr", 0)) * 100.0
            if impr >= 25 and 3.5 <= pos <= 25.0 and ctr < 2.5:
                hits.append(
                    {
                        "query": rw["keys"][0],
                        "page": rw["keys"][1],
                        "impressions": impr,
                        "clicks": int(rw.get("clicks", 0)),
                        "ctr": round(ctr, 2),
                        "position": round(pos, 1),
                    }
                )
        hits.sort(key=lambda x: x["impressions"], reverse=True)
        return hits[:20]
    except Exception as e:
        print(f"[WARN] GSC strike-zone fetch failed: {e}")
        return []


def collect_existing_coverage() -> tuple[set[str], set[str], dict[tuple[str, str], str]]:
    """
    Gathers already-covered queries & slugs from:
      1. Local content/editorial-drafts/*.json
      2. Supabase gsc_opportunities where status != open (avoids pagination loss on large tables)
      3. Supabase blog_posts (published titles & slugs)
    Returns (covered_keys, covered_slugs, opp_status_map).
    """
    covered_keys: set[str] = set()
    covered_slugs: set[str] = set()
    opp_status_map: dict[tuple[str, str], str] = {}

    # 1. Local editorial drafts already committed to main
    for path in glob.glob(os.path.join(DRAFTS_DIR, "*.json")):
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            if not isinstance(data, dict):
                continue
            slug = str(data.get("slug") or os.path.splitext(os.path.basename(path))[0]).strip().lower()
            if slug:
                covered_slugs.add(slug)
                covered_keys.add(normalize_key(slug))
            for field in ("target_gsc_query", "title"):
                nk = normalize_key(data.get(field, ""))
                if nk:
                    covered_keys.add(nk)
        except Exception as e:
            print(f"[WARN] Could not parse existing draft {path}: {e}")

    # 1b. Static blogs in app/blog/data.ts (prevents colliding with or duplicating static posts)
    blog_data_path = os.path.join(ROOT, "app", "blog", "data.ts")
    if os.path.exists(blog_data_path):
        try:
            with open(blog_data_path, "r", encoding="utf-8") as bf:
                bd_txt = bf.read()
            for m in re.finditer(r'^\s*"([a-z0-9-]+)":\s*\{\s*\n\s*title:\s*"([^"]+)"', bd_txt, re.M):
                st_slug, st_title = m.group(1).strip().lower(), m.group(2).strip()
                if st_slug:
                    covered_slugs.add(st_slug)
                    covered_keys.add(normalize_key(st_slug))
                if st_title:
                    covered_keys.add(normalize_key(st_title))
        except Exception as e:
            print(f"[WARN] Could not parse app/blog/data.ts coverage: {e}")

    if not (SUPABASE_URL and SUPABASE_KEY):
        return covered_keys, covered_slugs, opp_status_map

    # 2. All non-open gsc_opportunities rows (never truncated by open rows)
    try:
        r = requests.get(
            f"{SUPABASE_URL}/rest/v1/gsc_opportunities?status=neq.open&select=query,page_url,status&limit=1000",
            headers=sb_headers(),
            timeout=15,
        )
        if r.ok and isinstance(r.json(), list):
            for row in r.json():
                nk_q = normalize_key(row.get("query") or "")
                np_url = normalize_page_url(row.get("page_url") or "")
                st = str(row.get("status") or "open").lower()
                if nk_q:
                    opp_status_map[(nk_q, np_url)] = st
                    if st in DONE_STATUSES:
                        covered_keys.add(nk_q)
    except Exception as e:
        print(f"[WARN] Could not fetch gsc_opportunities status map: {e}")

    # 3. Published blog_posts in Supabase
    try:
        r = requests.get(
            f"{SUPABASE_URL}/rest/v1/blog_posts?select=slug,title&limit=1000",
            headers=sb_headers(),
            timeout=15,
        )
        if r.ok and isinstance(r.json(), list):
            for row in r.json():
                sl = str(row.get("slug") or "").strip().lower()
                if sl:
                    covered_slugs.add(sl)
                    covered_keys.add(normalize_key(sl))
                nt = normalize_key(row.get("title") or "")
                if nt:
                    covered_keys.add(nt)
    except Exception as e:
        print(f"[WARN] Could not fetch blog_posts coverage: {e}")

    return covered_keys, covered_slugs, opp_status_map


def is_query_covered(query: str, covered_keys: set[str]) -> bool:
    """
    Checks whether a query is already covered using:
      1. Exact normalized match
      2. Whole-word containment when the contained phrase has >= 3 tokens
      3. Jaccard token similarity >= 0.75 (for >= 3 tokens)
    Avoids false positives from generic 2-word substrings while catching rephrased duplicates.
    """
    nq = normalize_key(query)
    if not nq:
        return True
    if nq in covered_keys:
        return True
    def _strip_doorway_variants(text: str) -> str:
        cleaned = re.sub(r"\b(\d{1,4}|am|pm|a\.m\.|p\.m\.|guide|conversion|convert|how|to)\b", " ", text)
        return re.sub(r"\s+", " ", cleaned).strip()

    q_tokens = set(nq.split())
    q_core = _strip_doorway_variants(nq)
    q_core_tokens = set(q_core.split())
    for existing in covered_keys:
        if not existing:
            continue
        e_tokens = set(existing.split())
        if len(q_tokens) >= 3 and re.search(rf"\b{re.escape(nq)}\b", existing):
            return True
        if len(e_tokens) >= 3 and re.search(rf"\b{re.escape(existing)}\b", nq):
            return True
        if len(q_tokens) >= 3 and len(e_tokens) >= 3:
            union = q_tokens | e_tokens
            if union and (len(q_tokens & e_tokens) / len(union)) >= 0.75:
                return True
        e_core = _strip_doorway_variants(existing)
        e_core_tokens = set(e_core.split())
        if len(q_core_tokens) >= 2 and q_core == e_core:
            return True
        if len(q_core_tokens) >= 2 and len(e_core_tokens) >= 2:
            c_union = q_core_tokens | e_core_tokens
            if c_union and (len(q_core_tokens & e_core_tokens) / len(c_union)) >= 0.75:
                return True
    return False


def fetch_top_genai_pages() -> list[dict[str, Any]]:
    """Reads top AI-cited pages uploaded via /admin/seo Generative AI CSV importer."""
    if not (SUPABASE_URL and SUPABASE_KEY):
        return []
    try:
        r = requests.get(
            f"{SUPABASE_URL}/rest/v1/gsc_opportunities?intent_bucket=eq.genai_page&select=page_url,impressions,clicks,ctr&order=impressions.desc&limit=8",
            headers=sb_headers(),
            timeout=12,
        )
        return r.json() if r.ok and isinstance(r.json(), list) else []
    except Exception:
        return []


def resolve_live_tool_slug(target_page: str, markdown_body: str = "") -> str | None:
    """Resolves a verified live tool slug from app/tools/ (never invents slugs)."""
    tools_dir = os.path.join(ROOT, "app", "tools")
    live_tools = (
        set(d for d in os.listdir(tools_dir) if os.path.isdir(os.path.join(tools_dir, d)))
        if os.path.isdir(tools_dir)
        else set()
    )
    m = re.search(r"/tools/([a-z0-9-]+)", target_page or "")
    if m and m.group(1) in live_tools:
        return m.group(1)
    for m2 in re.finditer(r"/tools/([a-z0-9-]+)", markdown_body or ""):
        if m2.group(1) in live_tools:
            return m2.group(1)
    return None


def fetch_matched_youtube_video(tool_slug: str | None) -> dict[str, Any] | None:
    """Matches a live YouTube video strictly by tool_slug and verifies via YouTube oEmbed."""
    if not (tool_slug and SUPABASE_URL and SUPABASE_KEY):
        return None
    try:
        r = requests.get(
            f"{SUPABASE_URL}/rest/v1/ugc_video_queue"
            f"?tool_slug=eq.{url_quote(tool_slug, safe='')}&yt_url=not.is.null&status=neq.failed"
            f"&select=yt_url,created_at&order=created_at.desc&limit=1",
            headers=sb_headers(),
            timeout=15,
        )
        rows = r.json() if r.ok else []
        if isinstance(rows, list) and rows and rows[0].get("yt_url"):
            return build_youtube_embed_payload(str(rows[0]["yt_url"]), rows[0].get("created_at"))
    except Exception as e:
        print(f"[WARN] Topic-matched YouTube lookup failed: {e}")
    return None


def queue_blog_video_request(tool_slug: str | None, blog_slug: str, impressions: int = 0) -> bool:
    """Upserts a missing tool video into RLS-locked blog_video_requests (capped at 3 active queued jobs, 0 MB storage)."""
    if not (tool_slug and SUPABASE_URL and SUPABASE_KEY):
        return False
    try:
        r = requests.get(
            f"{SUPABASE_URL}/rest/v1/blog_video_requests?select=tool_slug,status&limit=200",
            headers=sb_headers(),
            timeout=15,
        )
        rows = r.json() if r.ok and isinstance(r.json(), list) else []
        existing = next((row for row in rows if row.get("tool_slug") == tool_slug), None)
        if existing and str(existing.get("status") or "").lower() in ("rendering", "published", "skipped", "in_progress", "completed"):
            print(f"[VIDEO-QUEUE] Skipping {tool_slug}: already '{existing.get('status')}' in blog_video_requests.")
            return False
        queued = [row for row in rows if str(row.get("status") or "").lower() == "queued"]
        if len(queued) >= 3 and not any(q.get("tool_slug") == tool_slug for q in queued):
            print(f"[VIDEO-QUEUE] Cap (3/3) reached; skipping queue request for {tool_slug}.")
            return False
        safe_impressions = max(0, min(2_147_483_647, int(impressions or 0)))
        sb_post(
            "blog_video_requests",
            {
                "tool_slug": tool_slug,
                "blog_slug": blog_slug,
                "tool_name": tool_slug.replace("-", " ").title(),
                "impressions": safe_impressions,
                "status": "queued",
                "updated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            },
            on_conflict="tool_slug",
        )
        print(f"[VIDEO-QUEUE] Queued missing tutorial video for /tools/{tool_slug}")
        return True
    except Exception as e:
        print(f"[WARN] blog_video_requests queue skipped: {e}")
        return False


def _is_allowed_pixabay_url(url: str) -> bool:
    """Ensures downloaded image URL is HTTPS and hosted strictly on pixabay.com."""
    try:
        p = urlparse(url)
        if p.scheme != "https" or "@" in (p.netloc or ""):
            return False
        host = (p.hostname or "").lower()
        return host == "pixabay.com" or host.endswith(".pixabay.com")
    except Exception:
        return False


def _fetch_pixabay_image_bytes(img_url: str) -> bytes | None:
    """Downloads image bytes from Pixabay with manual redirect validation, Content-Type check, and 15 MB cap."""
    current_url = img_url
    for _ in range(MAX_REDIRECTS + 1):
        if not _is_allowed_pixabay_url(current_url):
            print(f"[WARN] Blocked non-Pixabay image URL: {current_url[:80]}")
            return None
        with requests.get(current_url, timeout=25, stream=True, allow_redirects=False) as ir:
            if ir.status_code in (301, 302, 303, 307, 308):
                loc = ir.headers.get("Location", "")
                if not loc:
                    return None
                current_url = urljoin(current_url, loc)
                continue
            if not ir.ok:
                return None
            ctype = (ir.headers.get("Content-Type") or "").lower()
            if not ctype.startswith("image/"):
                print(f"[WARN] Unexpected Pixabay Content-Type: {ctype[:60]}")
                return None
            buf = bytearray()
            for chunk in ir.iter_content(chunk_size=65536):
                buf.extend(chunk)
                if len(buf) > MAX_IMAGE_BYTES:
                    print("[WARN] Pixabay image exceeded 15 MB safety limit.")
                    return None
            return bytes(buf)
    print("[WARN] Too many redirects downloading Pixabay image.")
    return None


def download_pixabay_webp(query: str, out_path: str) -> bool:
    """Downloads a royalty-free Pixabay image and self-hosts it as 1280x720 (16:9 Discover) WebP (zero hotlinking)."""
    if not PIXABAY_API_KEY:
        return False
    os.makedirs(BLOG_IMG_DIR, exist_ok=True)
    if not os.path.realpath(out_path).startswith(os.path.realpath(BLOG_IMG_DIR) + os.sep):
        print("[WARN] Unsafe WebP output path rejected.")
        return False
    try:
        r = requests.get(
            "https://pixabay.com/api/",
            params={
                "key": PIXABAY_API_KEY,
                "q": query[:80],
                "image_type": "photo",
                "orientation": "horizontal",
                "min_width": 1280,
                "min_height": 720,
                "safesearch": "true",
                "per_page": 5,
            },
            timeout=20,
        )
        hits = r.json().get("hits", []) if r.ok else []
        if not hits:
            return False
        img_url = str(hits[0].get("largeImageURL") or hits[0].get("webformatURL") or "")
        raw_bytes = _fetch_pixabay_image_bytes(img_url)
        if not raw_bytes:
            return False
        im = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        tw, th = 1280, 720
        scale = max(tw / im.width, th / im.height)
        im = im.resize((int(im.width * scale), int(im.height * scale)), Image.Resampling.LANCZOS)
        x0, y0 = (im.width - tw) // 2, (im.height - th) // 2
        im = im.crop((x0, y0, x0 + tw, y0 + th))
        im.save(out_path, "WEBP", quality=84, method=6)
        print(f"[MEDIA] Saved self-hosted Pixabay 1280x720 (16:9 Discover) WebP -> {out_path}")
        return True
    except Exception as e:
        print(f"[WARN] Pixabay WebP failed: {e}")
        return False


def _parse_json_object(raw_text: str) -> dict[str, Any]:
    """Safely extracts a JSON object (dict) from raw or markdown-fenced LLM output."""
    cleaned = str(raw_text or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        pass
    m = re.search(r"\{[\s\S]*\}", cleaned)
    if m:
        try:
            parsed = json.loads(m.group(0))
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            pass
    return {}


def call_llm_json(prompt: str, prefer: str = "gemini") -> dict[str, Any]:
    order = ("gemini", "groq") if prefer == "gemini" else ("groq", "gemini")
    for prov in order:
        try:
            if prov == "groq" and GROQ_API_KEY:
                r = requests.post(
                    "[https://api.groq.com/openai/v1/chat/completions](https://api.groq.com/openai/v1/chat/completions)",
                    headers={"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"},
                    json={
                        "model": "openai/gpt-oss-120b",
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.45,
                        "response_format": {"type": "json_object"},
                    },
                    timeout=45,
                )
                if r.ok:
                    parsed = _parse_json_object(r.json()["choices"][0]["message"]["content"])
                    if parsed:
                        return parsed
            elif prov == "gemini" and GEMINI_API_KEY:
                for gm in ("gemini-2.5-flash", "gemini-2.5-flash-lite"):
                    r = requests.post(
                        f"[https://generativelanguage.googleapis.com/v1beta/models/](https://generativelanguage.googleapis.com/v1beta/models/){gm}:generateContent",
                        headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
                        json={"contents": [{"parts": [{"text": prompt}]}]},
                        timeout=45,
                    )
                    if r.ok:
                        txt = r.json()["candidates"][0]["content"]["parts"][0]["text"]
                        parsed = _parse_json_object(txt)
                        if parsed:
                            return parsed
        except Exception as e:
            print(f"[WARN] LLM {prov} error: {e}")
    return {}


def parse_score(raw: Any, default: int) -> int:
    m = re.search(r"\d+", str(raw if raw is not None else ""))
    return min(100, max(0, int(m.group(0)))) if m else default


def accept_rewritten_markdown(candidate: Any, original: str) -> str:
    """Rejects empty, non-string, or truncated LLM rewrites (< 60% of original length)."""
    if not isinstance(candidate, str):
        return original
    cand = candidate.strip()
    min_len = max(300, int(len(original.strip()) * 0.6))
    if len(cand) < min_len:
        print(f"[WARN] Rejected truncated rewrite ({len(cand)} chars vs {len(original)} original).")
        return original
    return cand


def sanitize_faqs(raw_faqs: Any) -> list[dict[str, str]]:
    if not isinstance(raw_faqs, list):
        return []
    clean: list[dict[str, str]] = []
    for item in raw_faqs[:8]:
        if isinstance(item, dict):
            q = str(item.get("q") or "").strip()
            a = str(item.get("a") or "").strip()
            if q and a:
                clean.append({"q": q, "a": a})
    return clean


def safe_slug(raw: str, fallback: str, covered_slugs: set[str]) -> str:
    """Produces a path-safe, unique kebab-case slug that never collides with existing drafts."""
    base = re.sub(r"[^a-z0-9-]+", "-", str(raw or "").lower()).strip("-")[:56]
    if not base:
        base = re.sub(r"[^a-z0-9-]+", "-", str(fallback or "editorial-guide").lower()).strip("-")[:56] or "editorial-guide"
    candidate = base
    n = 2
    while candidate in covered_slugs or os.path.exists(os.path.join(DRAFTS_DIR, f"{candidate}.json")):
        candidate = f"{base[:50]}-{n}"
        n += 1
    return candidate


def _load_live_slugs() -> tuple[set[str], set[str]]:
    """Returns (live_tool_slugs, live_blog_slugs) verified directly from disk."""
    tools_dir = os.path.join(ROOT, "app", "tools")
    tool_slugs = {
        d for d in os.listdir(tools_dir)
        if os.path.isdir(os.path.join(tools_dir, d))
    } if os.path.isdir(tools_dir) else set()

    blog_slugs: set[str] = set()
    blog_data_path = os.path.join(ROOT, "app", "blog", "data.ts")
    if os.path.exists(blog_data_path):
        with open(blog_data_path, encoding="utf-8") as bf:
            bd = bf.read()
        blog_slugs.update(re.findall(r'^\s*"([a-z0-9-]+)":\s*\{\s*\n\s*title:', bd, re.M))
    if os.path.isdir(DRAFTS_DIR):
        for fn in os.listdir(DRAFTS_DIR):
            if fn.endswith(".json"):
                blog_slugs.add(fn[:-5].lower())
    return tool_slugs, blog_slugs


_BRAND_RE = re.compile(r"(?<![A-Za-z0-9./@_-])purstech(?!\.(?:com|io|org|net))\b", re.I)
_AD_FREE_RE = re.compile(r"\b(ad[-\u2010\u2011\u2012\u2013\s]?free|no\s+ads|without\s+ads|zero\s+ads)\b", re.I)
_UNSAFE_HTML_RE = re.compile(r"<\s*(?:script|iframe|object|embed)\b|javascript\s*:|\bon(?:error|load|click)\s*=", re.I)
_PURSTECH_LINK_RE = re.compile(
    r"(?:https?://(?:www\.)?purstech\.com|(?<![A-Za-z0-9./:-]))/(tools|blog)/([a-z0-9-]+)(?![\w-]|\.(?:webp|png|jpe?g|gif|svg|pdf|json|xml|txt|css|js)\b)",
    re.I,
)
_CALENDAR_DATE_YEAR_RE = re.compile(
    r"\b(?:January|February|March|April|May|June|July|August|September|October|November|December|"
    r"Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s+(20\d{2})\b|"
    r"\b(?:in|for|updated|guide)\s+(20\d{2})\b",
    re.I,
)


def _fix_brand_casing(text: str) -> tuple[str, bool]:
    changed = False
    def _repl(m: re.Match[str]) -> str:
        nonlocal changed
        if m.group(0) != "PursTech":
            changed = True
        return "PursTech"
    return _BRAND_RE.sub(_repl, text), changed


def audit_editorial_sop(
    markdown_body: str,
    title: str,
    meta_description: str,
    aeo_capsule: str,
    faqs: list[dict[str, str]],
    qrg: dict[str, Any],
) -> tuple[str, str, str, str, list[dict[str, str]], list[str], list[str]]:
    """
    Deterministic Pre-PR Editorial SOP Auditor.
    Checks and auto-fixes ALL user-visible fields (body, title, meta, AEO capsule, FAQs).
    Returns (fixed_md, fixed_title, fixed_meta, fixed_aeo, fixed_faqs, hard_blockers, auto_fixes).
    """
    hard_blockers: list[str] = []
    auto_fixes: list[str] = []

    fixed_md, c1 = _fix_brand_casing(markdown_body)
    if c1:
        auto_fixes.append("brand-casing-body")
    fixed_title, c2 = _fix_brand_casing(title)
    if c2:
        auto_fixes.append("brand-casing-title")
    fixed_meta, c3 = _fix_brand_casing(meta_description)
    if c3:
        auto_fixes.append("brand-casing-meta")
    fixed_aeo, c4 = _fix_brand_casing(aeo_capsule)
    if c4:
        auto_fixes.append("brand-casing-aeo")

    fixed_faqs: list[dict[str, str]] = []
    faq_cased = False
    for item in faqs:
        fq, cq = _fix_brand_casing(item.get("q", ""))
        fa, ca = _fix_brand_casing(item.get("a", ""))
        if cq or ca:
            faq_cased = True
        fixed_faqs.append({"q": fq, "a": fa})
    if faq_cased:
        auto_fixes.append("brand-casing-faqs")

    # 2. Meta description length cap (<= 155 chars, clean word boundary)
    if len(fixed_meta) > 155:
        cut = fixed_meta[:152].rsplit(" ", 1)[0].rstrip(" ,;:-")
        fixed_meta = (cut + "...") if cut else fixed_meta[:155]
        auto_fixes.append("meta-trimmed-155")

    # 3. Hard blocker: false ad-free claims across ALL user-visible fields
    all_prose = "\n".join([
        fixed_title,
        fixed_meta,
        fixed_aeo,
        fixed_md,
        *[f"{x['q']} {x['a']}" for x in fixed_faqs],
    ])
    if _AD_FREE_RE.search(all_prose):
        hard_blockers.append("false-ad-free-claim")
    if _UNSAFE_HTML_RE.search(all_prose):
        hard_blockers.append("unsafe-html-or-script-markup")

    # 4. Hard blocker: broken internal PursTech /blog/<slug> or /tools/<slug> links (ignores external domains & image files)
    live_tools, live_blogs = _load_live_slugs()
    seen_broken: set[str] = set()
    for m in _PURSTECH_LINK_RE.finditer(all_prose):
        kind, slug_ref = m.group(1).lower(), m.group(2).lower()
        if kind == "tools" and live_tools and slug_ref not in live_tools:
            tag = f"broken-tool-link:/tools/{slug_ref}"
            if tag not in seen_broken:
                seen_broken.add(tag)
                hard_blockers.append(tag)
        elif kind == "blog" and live_blogs and slug_ref not in live_blogs:
            tag = f"broken-blog-link:/blog/{slug_ref}"
            if tag not in seen_broken:
                seen_broken.add(tag)
                hard_blockers.append(tag)

    # 5. Hard blocker: thin/repetitive body or missing AEO/FAQ structure
    word_count = len(re.findall(r"\b\w+\b", fixed_md))
    if word_count < 650:
        hard_blockers.append(f"thin-content:{word_count}w<650w")
    qrg_flags = qrg.get("flags") or []
    rep_score = float(qrg.get("repetition_score") or 0)
    if "repetitive" in qrg_flags or rep_score > 28.0:
        hard_blockers.append(f"repetitive-copy:{rep_score}")
    if len(fixed_faqs) < 3:
        hard_blockers.append(f"insufficient-faqs:{len(fixed_faqs)}<3")
    if len(re.findall(r"\b\w+\b", fixed_aeo)) < 20:
        hard_blockers.append("thin-aeo-capsule")

    # 6. Hard blocker: stale example/guide years (dynamic: <= current_year - 2 in date/guide context)
    current_year = dt.datetime.now(dt.timezone.utc).year
    stale_years: set[int] = set()
    for m in _CALENDAR_DATE_YEAR_RE.finditer(all_prose):
        yr_str = m.group(1) or m.group(2)
        if yr_str:
            yr = int(yr_str)
            if 2018 <= yr <= current_year - 2:
                stale_years.add(yr)
    if stale_years:
        hard_blockers.append(f"stale-example-years:{sorted(stale_years)}")

    return fixed_md, fixed_title, fixed_meta, fixed_aeo, fixed_faqs, hard_blockers, auto_fixes


def main() -> int:
    if not check_master_controls("editorial"):
        return 0

    tok = get_google_ops_token()
    strike = fetch_gsc_strike_zone_queries(tok)
    covered_keys, covered_slugs, opp_status_map = collect_existing_coverage()

    # Sync top 10 strike-zone metrics to Supabase WITHOUT overwriting pr_opened/published/dismissed statuses
    for item in strike[:10]:
        existing_status = opp_status_map.get((normalize_key(item["query"]), normalize_page_url(item["page"])))
        preserved_status = existing_status if existing_status in DONE_STATUSES else "open"
        sb_post(
            "gsc_opportunities",
            {
                "query": item["query"],
                "page_url": item["page"],
                "impressions": item["impressions"],
                "clicks": item["clicks"],
                "ctr": round(item["ctr"] / 100.0, 4),
                "position": item["position"],
                "intent_bucket": "strike_zone",
                "status": preserved_status,
            },
            on_conflict="query,page_url",
        )

    # Pick the highest-impression uncovered strike-zone query (prevents duplicate PRs)
    selected: dict[str, Any] | None = None
    for item in strike:
        if not is_query_covered(item["query"], covered_keys):
            selected = item
            break

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    if strike and selected is None:
        summary = f"Skipped duplicate draft: all {len(strike)} strike-zone queries already have active drafts or live posts."
        print(f"[DEDUP] {summary}")
        sb_post(
            "company_departments",
            {
                "id": "editorial",
                "name": "Editorial & Content",
                "sub_departments": "Trend Blogger, In-House Discover Media Engine, 90-Day Refresher",
                "workflow_file": "dept-editorial.yml",
                "cron_utc": "Daily 05:00 UTC",
                "status": "idle",
                "last_run_at": now_iso,
                "last_result": summary,
                "updated_at": now_iso,
            },
            on_conflict="id",
        )
        return 0

    if selected:
        target_kw = selected["query"]
        target_page = selected["page"]
    else:
        fallback_kw = "free browser productivity tools without login 2026"
        if is_query_covered(fallback_kw, covered_keys):
            print("[DEDUP] No uncovered GSC queries and fallback topic already drafted. Exiting cleanly.")
            return 0
        target_kw = fallback_kw
        target_page = "[https://www.purstech.com/tools](https://www.purstech.com/tools)"

    print(f"[TARGET] Selected uncovered query: '{target_kw}' -> {target_page}")
    genai_pages = fetch_top_genai_pages()
    genai_hint = ", ".join(p.get("page_url", "") for p in genai_pages[:4]) or target_page

    # PASS 1: Deep SEO + AEO + GEO + AIO Draft (Gemini 2.5 Flash)
    draft_prompt = (
        f"Write a genuinely human, practical, non-fluffy technical guide for PursTech.com targeting the live Google Search Console query: '{target_kw}' "
        f"(linking naturally to {target_page} and top AI-cited pages: {genai_hint}).\n"
        f"Optimize for SEO + AEO + GEO + AIO:\n"
        f"- Zero AI clichés (NEVER use: {', '.join(AI_SLOP_PHRASES[:8])}).\n"
        f"- Follow docs/TOOL_AND_BLOG_STRUCTURE_SOP.md (7-section blog anatomy: 40-60w Answer Capsule, Comparison Table, Worked Playbook, Common Pitfalls, 5 FAQs, 3 tool links, 0 boilerplate).\n"
        f"- Factual Verification Rule: Double-check every calculation, unit conversion, and time-zone/DST rule (for example, US Eastern and Pacific time remain 3 hours apart year-round because both switch DST on the same dates). Never invent fake benchmarks or ratings.\n"
        f"- Google Discover Rule (Feb 2026 Update): Write a sharp, specific, curiosity-building headline that delivers honestly (NO clickbait, NO exaggeration), and pick a clean visual pixabay_query with zero text clutter.\n"
        f"- 2026 GEO/AIO Rule: Write comparison tables, concrete numbers, and practical trade-offs.\n"
        f"- PursTech Truth & SOP Rules: NEVER claim tools are \"ad-free\" or have \"no ads\" (PursTech displays Google AdSense). Always spell the brand \"PursTech\" (capital T). Only link to real PursTech URLs given in this prompt (never invent /blog/ or /tools/ slugs). Use current 2026 examples/dates (never outdated 2023/2024 example dates).\n"
        f"- Return STRICT JSON with keys: slug (kebab-case), title (<=62 chars high CTR), meta_description (<=155 chars), "
        f"pixabay_query (2-3 visual words), aeo_answer_capsule (40-50 words direct answer for Featured Snippets/AI Overviews), "
        f"markdown_body (900-1200 words with H2/H3 sections, 1 Markdown comparison table, step-by-step instructions, concrete numbers), "
        f"faqs (array of 5 objects with q and a)."
    )
    draft = call_llm_json(draft_prompt, prefer="gemini")
    raw_body = draft.get("markdown_body")
    if not isinstance(raw_body, str) or len(raw_body.strip()) < 300 or not draft.get("slug"):
        print("[ERROR] Editorial Pass 1 draft failed or returned invalid body.")
        return 1

    # PASS 2: Adversarial Humanizer, Fact-Checker & Anti-Slop QA Gate (Groq openai/gpt-oss-120b)
    slop_hits = [p for p in AI_SLOP_PHRASES if p in raw_body.lower()]
    qa_prompt = (
        f"You are an adversarial senior tech editor, fact-checker & SEO/AEO/GEO/AIO auditor. Review this draft for PursTech.com:\n"
        f"Title: {draft.get('title')}\nAEO Capsule: {draft.get('aeo_answer_capsule')}\n"
        f"Detected AI clichés: {slop_hits}\nBody:\n{raw_body[:10000]}\n\n"
        f"1. Verify all math, conversions, and time-zone/DST facts; fix any factual error immediately.\n"
        f"2. Rewrite any robotic phrasing so it reads like a sharp human engineer wrote it without shortening the article.\n"
        f"Return STRICT JSON with keys: quality_score (0-100 integer), humanized_markdown (full cleaned markdown), "
        f"humanized_title (<=62 chars), qa_notes (1 sentence)."
    )
    qa = call_llm_json(qa_prompt, prefer="groq")
    llm_score = parse_score(qa.get("quality_score"), default=88)
    final_md = accept_rewritten_markdown(qa.get("humanized_markdown"), raw_body)
    final_title = str(qa.get("humanized_title") or draft.get("title") or target_kw).strip()[:120]
    final_meta = str(draft.get("meta_description") or "").strip()[:200]

    # Deterministic QRG Sept 2025 + Templated Metadata Gate
    qrg = analyse_content_quality(final_md)
    meta_chk = analyse_metadata_pair(final_title, final_meta)
    if meta_chk["templated"]:
        qrg["overall_quality"] = max(0, qrg["overall_quality"] - 15)
        qrg["flags"].append("templated-metadata")
    score = min(llm_score, qrg["overall_quality"])
    print(f"[QRG-GATE] LLM={llm_score}/100 | Deterministic QRG={qrg['overall_quality']}/100 | Filler={qrg['filler_score']} | AI={qrg['ai_pattern_score']} | Density={qrg['information_density']} | Flags={qrg['flags']}")

    final_aeo = str(draft.get("aeo_answer_capsule") or "").strip()
    final_faqs = sanitize_faqs(draft.get("faqs"))

    # Pre-Heal Editorial SOP Audit (allows Pass 2B to auto-fix SOP issues before hard rejection)
    final_md, final_title, final_meta, final_aeo, final_faqs, sop_blockers, sop_fixes = audit_editorial_sop(
        final_md, final_title, final_meta, final_aeo, final_faqs, qrg
    )
    if sop_fixes:
        print(f"[SOP-AUTOFIX] Applied: {sop_fixes}")

    # Pass 2B Self-Heal: runs if deterministic QRG < 85, templated meta, LLM < 85, or any SOP blocker was detected
    if score < 85 or meta_chk["templated"] or sop_blockers:
        print(f"[QRG-HEAL] Score={score} | MetaTemplated={meta_chk['templated']} | SOPBlockers={sop_blockers} — running targeted Pass-2B cleanup...")
        heal_prompt = (
            f"Surgically fix ALL of these issues without losing depth (keep >= 850 words):\n"
            f"- Filler/AI phrases: {qrg['matches']}\n"
            f"- Metadata flags: {meta_chk['flags']}\n"
            f"- Hard SOP blockers to eliminate completely: {sop_blockers}\n"
            f"Rules: NEVER claim tools are ad-free/no-ads (PursTech runs AdSense). Remove or replace any broken /blog/ or /tools/ links. "
            f"Replace stale 2020-2024 example dates with 2026 examples. Spell brand 'PursTech'. Do NOT echo the title verbatim in meta_description.\n"
            f"Title: {final_title}\nMeta: {final_meta}\nAEO Capsule: {final_aeo}\nBody:\n{final_md[:12000]}\n\n"
            f"Return STRICT JSON with keys: quality_score (0-100 integer), humanized_markdown, humanized_title (<=62 chars), "
            f"meta_description (<=155 chars), aeo_answer_capsule (40-50 words)."
        )
        healed = call_llm_json(heal_prompt, prefer="groq")
        if healed.get("humanized_markdown"):
            final_md = accept_rewritten_markdown(healed.get("humanized_markdown"), final_md)
            final_title = str(healed.get("humanized_title") or final_title).strip()[:120]
            final_meta = str(healed.get("meta_description") or final_meta).strip()[:200]
            if isinstance(healed.get("aeo_answer_capsule"), str) and len(healed["aeo_answer_capsule"].strip()) >= 40:
                final_aeo = healed["aeo_answer_capsule"].strip()
            qrg = analyse_content_quality(final_md)
            meta_chk = analyse_metadata_pair(final_title, final_meta)
            if meta_chk["templated"]:
                qrg["overall_quality"] = max(0, qrg["overall_quality"] - 15)
                qrg["flags"].append("templated-metadata")
            healed_llm_score = parse_score(healed.get("quality_score"), default=llm_score)
            score = min(healed_llm_score, qrg["overall_quality"])
            print(f"[QRG-HEAL] Post-heal LLM={healed_llm_score}/100 | QRG={qrg['overall_quality']}/100 | Final={score}/100 | Flags={qrg['flags']}")

    # Final Deterministic Pre-PR SOP Gate (hard blocker if any violation remains after Pass 2B)
    final_md, final_title, final_meta, final_aeo, final_faqs, sop_blockers, post_fixes = audit_editorial_sop(
        final_md, final_title, final_meta, final_aeo, final_faqs, qrg
    )
    if post_fixes:
        print(f"[SOP-AUTOFIX] Post-heal applied: {post_fixes}")
    if sop_blockers:
        print(f"[SOP-BLOCKED] Pre-PR Editorial SOP Auditor rejected draft: {sop_blockers}")
        qrg["flags"] = list(set((qrg.get("flags") or []) + sop_blockers))
        score = min(score, 60)

    slug = safe_slug(str(draft["slug"]), target_kw, covered_slugs)
    passed_qa = (score >= 85) and (len(sop_blockers) == 0)
    has_img = False
    hero_source = "none"
    discover_score = 0
    video_state = "None"

    # Only write draft JSON & WebP to disk if QA passes (never commit QA-failed drafts to repo)
    if passed_qa:
        related_tool_slug = resolve_live_tool_slug(target_page, final_md)
        matched_video = fetch_matched_youtube_video(related_tool_slug)
        if matched_video:
            video_state = "Linked"
        elif related_tool_slug:
            if queue_blog_video_request(
                related_tool_slug,
                slug,
                int(selected.get("impressions", 0)) if selected else 0,
            ):
                video_state = "Queued"

        h2_steps = [m.strip() for m in re.findall(r"^##\s+(.+)$", final_md, re.M)][:3]
        sidecar = generate_blog_creative_bundle(
            slug=slug,
            title=final_title,
            topic_query=str(draft.get("pixabay_query") or target_kw),
            related_tool_slug=related_tool_slug,
            workflow_steps=h2_steps,
            video_embed=matched_video,
            bump_updated_iso=False,
        )
        has_img = bool(sidecar.get("heroImage"))
        hero_source = str(sidecar.get("heroSource") or "none")
        discover_score = int(sidecar.get("discoverScore") or 0)

        os.makedirs(DRAFTS_DIR, exist_ok=True)
        draft_file = os.path.join(DRAFTS_DIR, f"{slug}.json")
        if not os.path.realpath(draft_file).startswith(os.path.realpath(DRAFTS_DIR) + os.sep):
            print("[ERROR] Unsafe draft path rejected.")
            return 1

        with open(draft_file, "w", encoding="utf-8") as f:
            json.dump(
                {
                    "slug": slug,
                    "title": final_title,
                    "meta_description": final_meta,
                    "target_gsc_query": target_kw,
                    "related_tool_slug": related_tool_slug,
                    "aeo_answer_capsule": final_aeo,
                    "cover_image": sidecar.get("heroImage"),
                    "youtube_short_embed": (matched_video or {}).get("ytUrl"),
                    "faqs": final_faqs,
                    "markdown_body": final_md,
                    "qa_score": score,
                    "discover_score": sidecar.get("discoverScore"),
                    "qrg_audit": qrg,
                    "metadata_audit": meta_chk,
                    "qa_notes": str(qa.get("qa_notes") or "Passed 2-pass humanizer & Discover Creative gate."),
                    "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
                },
                f,
                indent=2,
            )

        if selected:
            sb_post(
                "gsc_opportunities",
                {
                    "query": selected["query"],
                    "page_url": selected["page"],
                    "impressions": selected["impressions"],
                    "clicks": selected["clicks"],
                    "ctr": round(selected["ctr"] / 100.0, 4),
                    "position": selected["position"],
                    "intent_bucket": "strike_zone",
                    "status": "pr_opened",
                },
                on_conflict="query,page_url",
            )

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    verb = "Drafted" if passed_qa else "QA Failed (not saved)"
    summary = f"{verb} '{final_title}' (QA {score}/100 | Discover {discover_score}/100 | Hero: {hero_source} | Video: {video_state} | GSC: '{target_kw}')"
    print(summary)

    sb_post(
        "company_departments",
        {
            "id": "editorial",
            "name": "Editorial & Content",
            "sub_departments": "Trend Blogger, In-House Discover Media Engine, 90-Day Refresher",
            "workflow_file": "dept-editorial.yml",
            "cron_utc": "Daily 05:00 UTC",
            "status": "idle",
            "last_run_at": now_iso,
            "last_result": summary,
            "updated_at": now_iso,
        },
        on_conflict="id",
    )
    sb_post(
        "company_tasks",
        {
            "department_id": "editorial",
            "sub_department": "2-Pass Anti-Slop SEO/AEO/GEO Engine",
            "task_type": "editorial_pr_draft",
            "title": f"Editorial PR Draft: {slug} (QA {score}/100)",
            "status": "approved" if passed_qa else "qa_failed",
            "updated_at": now_iso,
        },
    )
    return 0 if passed_qa else 1


if __name__ == "__main__":
    sys.exit(main())
