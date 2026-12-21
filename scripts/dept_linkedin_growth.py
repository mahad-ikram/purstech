#!/usr/bin/env python3
"""
PursTech OS — Department 7: Autonomous LinkedIn Growth Engine (Hardened v2)
- Daily peak-hour (13:00 UTC) Company Page content & publishing engine ($0.00/mo):
    * Mon/Wed/Fri: 6-Slide Indirect-Pitch PDF Carousel (1080x1350px)
    * Tue/Thu:     Direct-Pitch Short Video from ugc_video_queue (auto-falls back to Single Card if queue empty)
    * Sat/Sun:     Single-Image Card (1080x1080px PNG)
- Hardened v2 guarantees:
    * Same-day duplicate-post guard (prevents double publishing unless --force is passed)
    * Real high-intent topic signals from Supabase gsc_opportunities (not noisy generic RSS)
    * Strict JSON schema validation + slot character clamping before rendering
    * RestLi 2.0 share statistics sync feeding the 70/30 adaptive engagement learner
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import random
import re
import sys
import urllib.parse
import urllib.request
from typing import Any

import requests

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(SCRIPT_DIR)
sys.path.insert(0, SCRIPT_DIR)

from linkedin_templates import render_carousel_pdf, render_single_card_png
from linkedin_publisher import (
    DEFAULT_ORG_URN,
    add_first_comment,
    create_company_post,
    _get_google_drive_token,
    download_video_from_queue,
    fetch_share_statistics,
    get_linkedin_access_token,
    get_linkedin_token_bundle,
    has_linkedin_credentials,
    upload_document_pdf,
    upload_image_png,
    upload_pack_to_drive,
    upload_video_mp4,
)

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")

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
    "in conclusion",
    "without further ado",
    "harness the power",
    "navigate the complexities",
    "elevate your",
    "seamless experience",
    "comprehensive guide",
    "supercharge your",
    "skyrocket your",
    "tired of the",
    "say goodbye to",
    "ready to ditch",
    "are you struggling with",
    "swap that routine",
]

COMMUNITIES: dict[str, dict[str, Any]] = {
    "designers": {
        "badge": "DESIGN WORKFLOW",
        "audience": "UI/UX designers, graphic designers, and content creators",
        "manual_tools": "Photoshop, Illustrator, Figma plugins, or heavy desktop suites",
        "keywords": ["image", "background", "color", "css", "gradient", "thumbnail", "webp", "svg", "compress", "resize", "crop", "upscal", "palette", "favicon", "exif"],
        "hashtags": ["#DesignWorkflow", "#GraphicDesign", "#UIUX", "#CreativeTools"],
    },
    "developers": {
        "badge": "DEV WORKFLOW",
        "audience": "Software engineers, full-stack developers, and DevOps teams",
        "manual_tools": "ad-hoc terminal scripts, regex debuggers, or clunky desktop IDEs",
        "keywords": ["json", "yaml", "xml", "cron", "hex", "regex", "jwt", "base64", "hash", "diff", "sql", "markdown", "typing", "minify", "format", "uuid", "url", "dev"],
        "hashtags": ["#WebDev", "#DevOps", "#SoftwareEngineering", "#DeveloperTools"],
    },
    "finance_ops": {
        "badge": "FINANCE & OPS",
        "audience": "Founders, financial analysts, accountants, and operations leads",
        "manual_tools": "manual Excel formulas, retyping screenshot tables, or outdated rate sheets",
        "keywords": ["excel", "csv", "currency", "loan", "compound", "interest", "tax", "margin", "percentage", "roi", "invoice", "finance", "salary", "mortgage", "bmi"],
        "hashtags": ["#FinanceOps", "#ExcelTips", "#StartupOps", "#Productivity"],
    },
    "seo_marketers": {
        "badge": "SEO & GROWTH",
        "audience": "SEO specialists, digital marketers, and content strategists",
        "manual_tools": "spreadsheet audits, paid SaaS seat subscriptions, or manual SERP checks",
        "keywords": ["seo", "meta", "schema", "adsense", "word", "slug", "utm", "qr", "headline", "keyword", "robots", "sitemap", "og", "readability", "serp"],
        "hashtags": ["#SEO", "#DigitalMarketing", "#ContentStrategy", "#GrowthMarketing"],
    },
    "pdf_office": {
        "badge": "PDF & OFFICE",
        "audience": "Operations managers, HR teams, consultants, and researchers",
        "manual_tools": "paid Acrobat licenses, risky cloud upload sites, or manual copy-paste",
        "keywords": ["pdf", "merge", "split", "ocr", "excel", "doc", "text", "case", "counter", "time-zone", "age", "unit", "convert"],
        "hashtags": ["#Productivity", "#RemoteWork", "#OfficeWorkflow", "#DocumentManagement"],
    },
    "security_privacy": {
        "badge": "SECURITY & PRIVACY",
        "audience": "IT admins, security engineers, and privacy-conscious professionals",
        "manual_tools": "uploading sensitive client files to third-party servers or weak passwords",
        "keywords": ["password", "exif", "gps", "metadata", "hash", "encrypt", "wifi", "qr", "jwt", "uuid", "privacy", "security", "synthid", "c2pa"],
        "hashtags": ["#CyberSecurity", "#DataPrivacy", "#InfoSec", "#TechTips"],
    },
}

HOOK_STYLES = ["curiosity_gap", "contrarian", "time_saved", "mistake_fix", "checklist"]


# ── Supabase Helpers ──────────────────────────────────────────────────────────

def _sb_headers() -> dict[str, str]:
    h = {"apikey": SUPABASE_KEY, "Content-Type": "application/json", "Prefer": "return=representation"}
    if not (SUPABASE_KEY.startswith("sb_secret_") or SUPABASE_KEY.startswith("sb_publishable_")):
        h["Authorization"] = f"Bearer {SUPABASE_KEY}"
    return h


def sb_get(path: str) -> list[dict[str, Any]]:
    if not (SUPABASE_URL and SUPABASE_KEY):
        return []
    try:
        r = requests.get(f"{SUPABASE_URL}/rest/v1/{path}", headers=_sb_headers(), timeout=15)
        return r.json() if r.ok else []
    except Exception as e:
        print(f"[WARN] Supabase GET {path} skipped: {e}")
        return []


def sb_post(table: str, payload: dict[str, Any], on_conflict: str | None = None) -> Any:
    if not (SUPABASE_URL and SUPABASE_KEY):
        return None
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    h = _sb_headers()
    if on_conflict:
        url += f"?on_conflict={on_conflict}"
        h["Prefer"] = "resolution=merge-duplicates,return=representation"
    try:
        r = requests.post(url, headers=h, json=payload, timeout=20)
        if not r.ok:
            print(f"[WARN] Supabase POST {table} HTTP {r.status_code}: {r.text[:220]}")
        return r.json() if r.ok else None
    except Exception as e:
        print(f"[WARN] Supabase POST {table} error: {e}")
        return None


def sb_patch(path: str, payload: dict[str, Any]) -> None:
    if not (SUPABASE_URL and SUPABASE_KEY):
        return
    try:
        requests.patch(f"{SUPABASE_URL}/rest/v1/{path}", headers=_sb_headers(), json=payload, timeout=15)
    except Exception as e:
        print(f"[WARN] Supabase PATCH {path} skipped: {e}")


def check_master_controls() -> bool:
    rows = sb_get("company_settings?id=eq.default&select=*")
    if not rows:
        return True
    st = rows[0]
    if not st.get("global_autonomy_enabled", True):
        print("[PAUSED] Global Autonomous Operations is OFF in /admin/settings.")
        return False
    en = st.get("enabled_departments") or {}
    if en.get("linkedin_growth") is False:
        print("[PAUSED] Department 'linkedin_growth' is disabled in /admin/settings.")
        return False
    return True


def already_published_today(today_str: str) -> bool:
    rows = sb_get(f"linkedin_posts?post_date=eq.{today_str}&status=eq.published&select=id,post_urn")
    if rows:
        print(f"[SKIP] Already published to LinkedIn today ({today_str}, urn={rows[0].get('post_urn')}). Pass --force to override.")
        return True
    return False


def bump_quota(provider: str, reqs: int = 1) -> None:
    if not (SUPABASE_URL and SUPABASE_KEY):
        return
    today = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    existing = sb_get(f"api_quota_ledger?provider=eq.{provider}&metric_date=eq.{today}&select=requests_used")
    used = (existing[0].get("requests_used", 0) if existing else 0) + reqs
    sb_post(
        "api_quota_ledger",
        {"provider": provider, "metric_date": today, "requests_used": used, "updated_at": dt.datetime.now(dt.timezone.utc).isoformat()},
        on_conflict="provider,metric_date",
    )


# ── Dynamic Repo Catalog Loader & High-Intent Signals ────────────────────────

def load_live_tools() -> list[dict[str, str]]:
    vault_path = os.path.join(ROOT_DIR, "lib", "distilled-vault.ts")
    if not os.path.exists(vault_path):
        return [
            {"name": "Image to Excel OCR", "slug": "image-to-excel", "category": "pdf", "description": "Extract tables from screenshots and photos into editable Excel/CSV locally in your browser."},
            {"name": "Background Remover", "slug": "background-remover", "category": "image", "description": "Remove image backgrounds 100% locally in your browser with zero uploads."},
            {"name": "JSON to Excel Converter", "slug": "json-to-excel", "category": "dev", "description": "Flatten nested JSON arrays into clean formula-safe Excel spreadsheets."},
        ]
    raw = open(vault_path, encoding="utf-8").read()
    m = re.search(r"PURSTECH_TOOL_CATALOG[^=]*=\s*(\[[\s\S]*?\n\]);", raw)
    if m:
        try:
            return json.loads(m.group(1))
        except Exception:
            pass
    tools: list[dict[str, str]] = []
    for block in re.finditer(r'\{[^{}]*"slug"\s*:\s*"([^"]+)"[^{}]*\}', raw):
        b = block.group(0)
        name = re.search(r'"name"\s*:\s*"([^"]+)"', b)
        cat = re.search(r'"category"\s*:\s*"([^"]+)"', b)
        desc = re.search(r'"description"\s*:\s*"([^"]+)"', b)
        tools.append({
            "slug": block.group(1),
            "name": name.group(1) if name else block.group(1).replace("-", " ").title(),
            "category": cat.group(1) if cat else "utility",
            "description": desc.group(1) if desc else "",
        })
    return tools


def load_live_blogs() -> list[dict[str, Any]]:
    blog_path = os.path.join(ROOT_DIR, "app", "blog", "data.ts")
    if not os.path.exists(blog_path):
        return []
    raw = open(blog_path, encoding="utf-8").read()
    return [{"title": m.group(1), "slug": m.group(2)} for m in re.finditer(r'title:\s*"([^"]+)"[\s\S]{0,200}?slug:\s*"([^"]+)"', raw)]


GENERIC_TOOL_TOKENS = {
    "generator", "generators", "converter", "converters", "calculator", "calculators",
    "checker", "viewer", "builder", "maker", "editor", "tester", "formatter",
    "minifier", "tool", "tools", "free", "online", "studio", "pro", "app", "test",
}


def match_blog_for_tool(tool_slug: str, blogs: list[dict[str, Any]]) -> str | None:
    specific_tokens = [
        t for t in tool_slug.lower().split("-")
        if len(t) > 2 and t not in GENERIC_TOOL_TOKENS
    ]
    if not specific_tokens:
        return None
    best_slug, best_score = None, 0
    for b in blogs:
        slug_words = set(re.findall(r"[a-z0-9]+", b["slug"].lower()))
        title_words = set(re.findall(r"[a-z0-9]+", b["title"].lower()))
        score = 0
        for tok in specific_tokens:
            if tok in slug_words or (tok + "s") in slug_words:
                score += 2
            elif tok in title_words or (tok + "s") in title_words:
                score += 1
        if score > best_score:
            best_score = score
            best_slug = b["slug"]
    return f"https://www.purstech.com/blog/{best_slug}" if (best_slug and best_score >= 2) else None


def fetch_high_intent_signals() -> list[str]:
    """Pulls real high-impression search queries from Supabase gsc_opportunities."""
    rows = sb_get("gsc_opportunities?status=eq.open&order=impressions.desc&limit=12&select=query,impressions")
    return [r["query"] for r in rows if r.get("query")]


def find_unposted_queued_video(tools: list[dict[str, str]], want_long: bool = False) -> tuple[dict[str, Any], dict[str, str]] | None:
    """
    Finds an unposted MP4 for Tue/Thu LinkedIn video slots:
      1) Checks Gemini-directed `cinema_storyboards` (status=rendered, linkedin_template=cinema_v2) FIRST.
      2) Falls back to `ugc_video_queue` (Agency v7) if no fresh Cinema v2 LinkedIn video is waiting.
    """
    posted = sb_get("linkedin_posts?format=eq.video&status=in.(published,draft_ready)&select=tool_slug")
    posted_slugs = {r["tool_slug"] for r in posted if r.get("tool_slug")}
    tool_map = {t["slug"]: t for t in tools}

    # Respect admin panel default_linkedin_template ('auto', 'spotlight_v3', 'cinema_v2', 'agency_v7')
    pref_engine = "spotlight_v3" if want_long else "auto"
    if not want_long:
        cfg_rows = sb_get("cinema_director_settings?id=eq.default&select=default_linkedin_template&limit=1")
        if cfg_rows and cfg_rows[0].get("default_linkedin_template"):
            pref_engine = str(cfg_rows[0]["default_linkedin_template"]).strip()

    # 0) Spotlight v3 renders (supports both short 1x1 and long_video 16x9)
    if pref_engine in ("auto", "spotlight_v3"):
        sp_filter = "&video_format=eq.long" if want_long else ""
        sp_vids = sb_get(
            "cinema_storyboards?status=eq.rendered&linkedin_template=eq.spotlight_v3"
            f"&drive_url=not.is.null{sp_filter}&order=created_at.desc&limit=10&select=*"
        )
        for sv in (sp_vids or []):
            slug = sv.get("tool_slug", "")
            if slug and slug not in posted_slugs and sv.get("drive_url"):
                tool = tool_map.get(
                    slug,
                    {"slug": slug, "name": sv.get("tool_name") or slug.replace("-", " ").title(), "category": "utility", "description": ""},
                )
                print(f"[VIDEO ROTATION] Using Spotlight v3 ({'long' if want_long else 'short'}) -> tool={slug}")
                return sv, tool
        if want_long or pref_engine == "spotlight_v3":
            return None

    # 1) Priority: Cinema v2 1x1 renders from cinema_storyboards
    c_vids = [] if pref_engine == 'agency_v7' else sb_get(
        "cinema_storyboards?status=eq.rendered&linkedin_template=eq.cinema_v2"
        "&drive_url=not.is.null&order=created_at.desc&limit=10&select=*"
    )
    for cv in (c_vids or []):
        slug = cv.get("tool_slug", "")
        ratios_str = str(cv.get("ratios") or "")
        if slug and slug not in posted_slugs and cv.get("drive_url") and ("1x1" in ratios_str or not ratios_str):
            tool = tool_map.get(
                slug,
                {"slug": slug, "name": cv.get("tool_name") or slug.replace("-", " ").title(), "category": "utility", "description": ""},
            )
            print(f"[VIDEO ROTATION] Using Cinema v2 LinkedIn cut -> tool={slug}")
            return cv, tool

    # 2) Fallback: Agency v7 ugc_video_queue
    vids = sb_get("ugc_video_queue?status=in.(qa_passed,published)&order=created_at.desc&limit=15&select=*")
    if not vids:
        return None
    for v in vids:
        slug = v.get("tool_slug", "")
        if slug and slug not in posted_slugs and (v.get("supabase_staging_url") or v.get("drive_url")):
            tool = tool_map.get(slug, {"slug": slug, "name": v.get("title") or slug.replace("-", " ").title(), "category": "utility", "description": ""})
            return v, tool
    return None


def infer_community_for_tool(tool: dict[str, str]) -> str:
    hay = f"{tool['slug']} {tool['name']} {tool.get('category','')} {tool.get('description','')}".lower()
    best_c, best_sc = "developers", 0
    for c, cfg in COMMUNITIES.items():
        sc = sum(2 if kw in tool["slug"] else 1 for kw in cfg["keywords"] if kw in hay)
        if sc > best_sc:
            best_sc, best_c = sc, c
    return best_c


# ── 70/30 Adaptive Engagement Learner ─────────────────────────────────────────

def sync_recent_linkedin_analytics() -> None:
    if not has_linkedin_credentials():
        return
    rows = sb_get("linkedin_posts?status=eq.published&post_urn=not.is.null&order=post_date.desc&limit=14&select=id,post_urn")
    urns = [r["post_urn"] for r in rows if r.get("post_urn")]
    if not urns:
        return
    try:
        token = get_linkedin_access_token()
        if not token:
            return
        stats_map = fetch_share_statistics(token, DEFAULT_ORG_URN, urns)
        bump_quota("linkedin", len(urns))
        now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
        for r in rows:
            st = stats_map.get(r["post_urn"])
            if not st:
                continue
            imp = max(st["impressions"], 1)
            eng_rate = round(
                (st["reactions"] + st["comments_count"] * 3 + st["shares_count"] * 4 + st["clicks"] * 2) / imp,
                4,
            )
            sb_patch(
                f"linkedin_posts?id=eq.{r['id']}",
                {**st, "engagement_rate": eng_rate, "last_metrics_sync_at": now_iso, "updated_at": now_iso},
            )
        print(f"[ANALYTICS] Synced engagement metrics for {len(stats_map)} published posts.")
    except Exception as e:
        print(f"[WARN] Analytics sync skipped: {e}")


def choose_daily_plan(
    tools: list[dict[str, str]],
    format_override: str = "auto",
    community_override: str = "auto",
) -> tuple[str, str, str, dict[str, str], dict[str, Any] | None]:
    """Returns (format, community, hook_style, tool_dict, queued_video_row_or_None)."""
    weekday = dt.datetime.now(dt.timezone.utc).weekday()  # 0=Mon .. 6=Sun

    want_long = format_override == "long_video"
    want_video = want_long or format_override == "video" or (format_override == "auto" and weekday in (1, 3))
    if want_video:
        vid_match = find_unposted_queued_video(tools, want_long=want_long)
        if vid_match:
            vid_row, vid_tool = vid_match
            comm = community_override if (community_override != "auto" and community_override in COMMUNITIES) else infer_community_for_tool(vid_tool)
            src_table = "cinema_storyboards" if "arc_id" in vid_row else "ugc_video_queue"
            print(f"[VIDEO ROTATION] Found unposted MP4 in {src_table} -> tool={vid_tool['slug']}")
            return "video", comm, "time_saved", vid_tool, vid_row
        print("[VIDEO ROTATION] No unposted MP4 in ugc_video_queue -> falling back to single_card")
        fmt = "single_card"
    elif format_override != "auto":
        fmt = format_override
    elif weekday in (0, 2, 4):
        fmt = "carousel_pdf"
    else:
        fmt = "single_card"

    history = sb_get("linkedin_posts?order=post_date.desc&limit=60&select=community,hook_style,tool_slug,engagement_rate,post_date")
    last_comm = history[0]["community"] if history else None
    recent_tools = {h["tool_slug"] for h in history[:21] if h.get("tool_slug")}

    comm_scores: dict[str, list[float]] = {c: [] for c in COMMUNITIES}
    hook_scores: dict[str, list[float]] = {h: [] for h in HOOK_STYLES}
    for row in history:
        c, hs, er = row.get("community"), row.get("hook_style"), float(row.get("engagement_rate") or 0.0)
        if c in comm_scores and er > 0:
            comm_scores[c].append(er)
        if hs in hook_scores and er > 0:
            hook_scores[hs].append(er)

    if community_override != "auto" and community_override in COMMUNITIES:
        community = community_override
    else:
        eligible = [c for c in COMMUNITIES if c != last_comm]
        has_signal = any(comm_scores[c] for c in eligible)
        if has_signal and random.random() < 0.70:
            weights = [max(0.01, (sum(comm_scores[c]) / len(comm_scores[c])) if comm_scores[c] else 0.015) for c in eligible]
            community = random.choices(eligible, weights=weights, k=1)[0]
            print(f"[70/30 LEARNER] Exploit mode -> selected '{community}'")
        else:
            counts = {c: sum(1 for h in history if h.get("community") == c) for c in eligible}
            min_cnt = min(counts.values())
            least_used = [c for c in eligible if counts[c] <= min_cnt + 1]
            community = random.choice(least_used)
            print(f"[70/30 LEARNER] Explore mode -> selected '{community}'")

    if any(hook_scores.values()) and random.random() < 0.70:
        h_weights = [max(0.01, (sum(hook_scores[h]) / len(hook_scores[h])) if hook_scores[h] else 0.015) for h in HOOK_STYLES]
        hook_style = random.choices(HOOK_STYLES, weights=h_weights, k=1)[0]
    else:
        hook_style = random.choice(HOOK_STYLES)

    kws = COMMUNITIES[community]["keywords"]
    scored_tools: list[tuple[int, dict[str, str]]] = []
    for t in tools:
        if t["slug"] in recent_tools:
            continue
        hay = f"{t['slug']} {t['name']} {t.get('category','')} {t.get('description','')}".lower()
        sc = sum(2 if kw in t["slug"] else 1 for kw in kws if kw in hay)
        if sc > 0:
            scored_tools.append((sc, t))
    if not scored_tools:
        scored_tools = [(1, t) for t in tools if t["slug"] not in recent_tools] or [(1, tools[0])]
    scored_tools.sort(key=lambda x: x[0], reverse=True)
    chosen_tool = random.choice([t for _, t in scored_tools[:6]])
    return fmt, community, hook_style, chosen_tool, None


# ── 2-Pass Anti-Slop Humanizer Copywriter & Schema Validator ─────────────────

def _call_llm_json(prompt: str, prefer: str = "gemini") -> dict[str, Any] | None:
    order = ("gemini", "groq") if prefer == "gemini" else ("groq", "gemini")
    for prov in order:
        try:
            if prov == "groq" and GROQ_API_KEY:
                r = requests.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"},
                    json={
                        "model": "openai/gpt-oss-120b",
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.55,
                        "response_format": {"type": "json_object"},
                    },
                    timeout=45,
                )
                if r.ok:
                    bump_quota("groq", 1)
                    return json.loads(r.json()["choices"][0]["message"]["content"])
            elif prov == "gemini" and GEMINI_API_KEY:
                for gm in ("gemini-3.8-flash", "gemini-3.6-flash", "gemini-2.5-flash"):
                    r = requests.post(
                        f"https://generativelanguage.googleapis.com/v1beta/models/{gm}:generateContent",
                        headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
                        json={"contents": [{"parts": [{"text": prompt}]}]},
                        timeout=45,
                    )
                    if r.ok:
                        bump_quota("gemini", 1)
                        txt = r.json()["candidates"][0]["content"]["parts"][0]["text"]
                        m = re.search(r"\{[\s\S]*\}", txt)
                        if m:
                            return json.loads(m.group(0))
        except Exception as e:
            print(f"[WARN] LLM provider {prov} failed: {e}")
    return None


def _clamp_doc_title(val: Any, fallback: str = "PursTech Workflow Guide") -> str:
    raw = " ".join(str(val or fallback).strip().split())
    if len(raw) > 58:
        cut = raw[:58].rsplit(" ", 1)[0]
        raw = cut if len(cut) >= 20 else raw[:58]
    return raw.rstrip(".,;:-—–| ") or fallback[:58]


def _format_linkedin_caption(raw: str, default_hashtags: list[str]) -> str:
    txt = _strip_urls(raw).replace(" | ", ", ").replace("|", ",")
    # If LLM wrote a single dense wall of text (> 220 chars with no blank lines), split cleanly on sentences
    if "\n\n" not in txt and len(txt) > 180:
        sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", txt) if s.strip()]
        if len(sents) >= 3:
            chunks = [sents[0], " ".join(sents[1:-1]), sents[-1]]
            txt = "\n\n".join(chunks)
    # Separate inline trailing hashtags onto their own blank line for crisp LinkedIn mobile formatting
    tag_match = re.search(r"(\s+)(#[A-Za-z0-9_]+(?:\s+#[A-Za-z0-9_]+)*)\s*$", txt)
    if tag_match:
        body_part = txt[: tag_match.start()].rstrip()
        tags_part = tag_match.group(2).strip()
        txt = body_part + "\n\n" + tags_part
    elif "#" not in txt:
        txt = txt.rstrip() + "\n\n" + " ".join(default_hashtags[:4])
    return txt.strip()


def _ensure_friendly_first_comment(raw: str, fmt: str, tool_name: str, tool_url: str, blog_url: str | None) -> str:
    cleaned = str(raw or "").strip()
    non_url_prose = re.sub(r"https?://\S+", "", cleaned).strip()
    # If LLM returned bare URLs or a dry <50-char stub, use one of 4 varied warm human templates
    if len(non_url_prose) < 50:
        ref = "from Slide 5 " if fmt == "carousel_pdf" else ""
        templates = [
            f"If you want to try the {tool_name} {ref}yourself, it's completely free and runs right in your browser (no login, nothing uploaded):\n👉 {tool_url}",
            f"Dropped the link to our free {tool_name} {ref}here so you don't have to hunt for it. Everything runs locally on your machine:\n👉 {tool_url}",
            f"Here's the {tool_name} {ref}if you want to bookmark it for next time—zero signup, zero paywalls:\n👉 {tool_url}",
            f"For anyone who wants to test the {tool_name} {ref}right away, here's the direct link (100% client-side in your browser):\n👉 {tool_url}",
        ]
        closers = [
            "Let us know if you hit any edge cases or want us to cover another workflow next!",
            "Curious—what's another repetitive task you'd love to see turned into a 10-second browser tool?",
            "Feel free to bookmark it for your next project, and drop a note if there's a workflow we should break down next.",
            "Hope this saves you a chunk of time this week—tell us what manual step slows your team down most.",
        ]
        idx = abs(hash(tool_url + dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"))) % len(templates)
        lines = [templates[idx]]
        if blog_url:
            lines.append(f"\nWe also wrote up a quick walkthrough with examples here:\n📖 {blog_url}")
        lines.append("\n" + closers[idx])
        return "\n".join(lines)
    out = cleaned
    # Guard against accidental first-person 'I / me' voice on PursTech Company Page comments
    out = re.sub(r"\bthe tool I mentioned\b", "the tool we showed", out, flags=re.I)
    out = re.sub(r"\blet me know\b", "let us know", out, flags=re.I)
    out = re.sub(r"\blike me to cover\b", "like us to cover", out, flags=re.I)
    if tool_url not in out:
        out = out.rstrip() + f"\n👉 {tool_url}"
    else:
        # Ensure tool URL sits cleanly on its own tappable line if glued inline
        out = re.sub(rf"([^\n])\s*{re.escape(tool_url)}", f"\\1\n👉 {tool_url}", out)
    if blog_url and blog_url not in out:
        out = out.rstrip() + f"\n\nWe also wrote a quick walkthrough here:\n📖 {blog_url}"
    return out


def _strip_urls(text: str) -> str:
    return re.sub(r"https?://\S+", "", text).strip()


def _validate_post_schema(fmt: str, data: Any) -> bool:
    if not isinstance(data, dict) or not data.get("caption_text") or not data.get("first_comment_text"):
        return False
    if fmt == "carousel_pdf":
        req = ("slide_1_cover", "slides_2_to_4_steps", "slide_5_shortcut", "slide_6_cta")
        return all(isinstance(data.get(k), (dict, list)) and len(data.get(k)) > 0 for k in req)
    if fmt == "single_card":
        return all(bool(data.get(k)) for k in ("title_line_1", "title_line_2", "left_box_main", "right_box_main"))
    return True  # video only needs caption_text + first_comment_text


def build_deterministic_sample(fmt: str, community: str, hook_style: str, tool: dict[str, str], blog_url: str | None) -> dict[str, Any]:
    cfg = COMMUNITIES[community]
    tool_url = f"https://www.purstech.com/tools/{tool['slug']}"
    first_comment = (
        f"Here is the free browser-only tool (no signup, files stay on your device):\n"
        f"→ {tool['name']}: {tool_url}"
    )
    if blog_url:
        first_comment += f"\n\nFull step-by-step guide:\n→ {blog_url}"

    if fmt == "video":
        return {
            "topic_title": _clamp_doc_title(f"{tool['name']} — 30-Second Demo", tool["name"]),
            "community_badge": cfg["badge"],
            "caption_text": (
                f"Watch {tool['name']} run in 15 seconds—100% inside your browser, zero login, and zero file uploads.\n\n"
                f"We built PursTech so {cfg['audience']} don't have to pay monthly subscriptions or upload private files just to finish a 10-second task.\n\n"
                f"Direct link is in the first comment below 👇\n\n"
                f"{' '.join(cfg['hashtags'])}"
            ),
            "first_comment_text": first_comment,
            "hashtags": cfg["hashtags"],
        }

    if fmt == "carousel_pdf":
        return {
            "topic_title": _clamp_doc_title(f"{tool['name']}: 10-Second Workflow", tool["name"]),
            "community_badge": cfg["badge"],
            "slide_1_cover": {
                "eyebrow": "PRACTICAL PLAYBOOK · 6 SLIDES",
                "headline": "Still Retyping Screenshot Tables Into Excel?",
                "highlight_phrase": "Into Excel?",
                "subheadline": "Here is the exact 3-step manual workflow finance & ops teams get stuck in—and the 10-second browser shortcut at the end.",
                "stat_value": "18 min → 10s",
                "stat_label": "Average time saved per PDF/screenshot table when you skip manual data entry.",
            },
            "slides_2_to_4_steps": [
                {
                    "step_num": "01",
                    "eyebrow": "MANUAL WORKFLOW · STEP 1 OF 3",
                    "title": "Capture, Crop & Clean the Source Image",
                    "highlight_phrase": "Clean the Source",
                    "points": [
                        "Screenshot the invoice, bank statement, or report table at high zoom so numbers stay legible.",
                        "Crop out headers, sidebars, and watermarks so desktop OCR doesn't scramble rows.",
                        "Save as PNG and hunt for a converter that won't lock exports behind a paywall.",
                    ],
                    "friction_note": "Already 5 minutes gone before a single cell is in Excel",
                },
                {
                    "step_num": "02",
                    "eyebrow": "MANUAL WORKFLOW · STEP 2 OF 3",
                    "title": "Upload to a Cloud Converter (and Risk Privacy)",
                    "highlight_phrase": "Risk Privacy",
                    "points": [
                        "Most free online converters upload your financial screenshots to third-party servers.",
                        "Merged columns collapse into a single messy text string with broken decimals.",
                        "Hit a '2 files per day' limit right when you need to finish month-end reporting.",
                    ],
                    "friction_note": "Never upload client invoices or payroll tables to random cloud servers",
                },
                {
                    "step_num": "03",
                    "eyebrow": "MANUAL WORKFLOW · STEP 3 OF 3",
                    "title": "Fix Broken Columns & Formula Formatting",
                    "highlight_phrase": "Broken Columns",
                    "points": [
                        "Run Text-to-Columns in Excel and manually split misaligned currency figures.",
                        "Double-check every subtotal because one missed decimal ruins the reconciliation.",
                        "Re-export clean CSV/XLS before pasting into your team's Google Sheet.",
                    ],
                    "friction_note": "15+ minutes of tedious cleanup per document",
                },
            ],
            "slide_5_shortcut": {
                "headline": "Or Extract Clean Tables Locally in 10 Seconds",
                "highlight_phrase": "Locally in 10 Seconds",
                "manual_way": [
                    "Uploading sensitive screenshots to cloud servers",
                    "Fixing smashed columns & broken decimals",
                    "Paywalls after 2 conversions",
                ],
                "purstech_way": [
                    "Ctrl+V paste screenshot directly in your browser",
                    "Live Column Split slider + inline editable grid",
                    "1-click .XLS, .CSV & Google Sheets TSV export",
                ],
                "tool_name": tool["name"],
                "tool_tagline": "Runs 100% locally via WASM OCR · Zero uploads · Zero signup",
            },
            "slide_6_cta": {
                "headline": "Save This Workflow Before Month-End Hits",
                "highlight_phrase": "Month-End Hits",
                "cta_headline": "Direct link to the free Image-to-Excel OCR tool is in the first comment 👇",
                "cta_subtext": "Follow PursTech for daily practical workflows built for real teams—not subscription bloat.",
                "trust_chips": ["74+ Free Browser Tools", "Zero Login", "100% Private WASM", "Formula-Safe Export"],
            },
            "caption_text": (
                "Most ops and finance teams still burn 15–20 minutes retyping numbers from a screenshot or PDF into Excel.\n\n"
                "And the 'free' cloud converters? Half of them upload sensitive invoices to unknown servers, smash columns together, and hit you with a paywall on file #3.\n\n"
                "Swipe through the 3-step manual breakdown—and the 10-second browser-only shortcut on Slide 5 that runs 100% locally on your own machine (with Ctrl+V screenshot paste and formula-safe .XLS / Google Sheets export).\n\n"
                "Which repetitive spreadsheet task eats the most of your week?\n\n"
                f"{' '.join(cfg['hashtags'])}"
            ),
            "first_comment_text": first_comment,
            "hashtags": cfg["hashtags"],
        }

    return {
        "topic_title": _clamp_doc_title(f"{tool['name']} — Free Browser Utility", tool["name"]),
        "community_badge": cfg["badge"],
        "eyebrow": "FREE TOOL",
        "title_line_1": "Image to",
        "title_line_2": "Excel OCR",
        "left_box_main": "PNG / JPG",
        "left_box_sub": "Screenshot Table",
        "right_box_main": "XLS / CSV",
        "right_box_sub": "Editable Sheet",
        "feature_chips": ["CTRL+V PASTE", "13 LANGUAGES", "AUTO-SUM", "GOOGLE SHEETS", "NO LOGIN", "LOCAL WASM"],
        "status_line": "100% IN-BROWSER · ZERO FILE UPLOAD",
        "caption_text": (
            f"Quick win for {cfg['audience']}:\n\n"
            f"Stop uploading sensitive screenshots or files to random paywalled converters just to get a clean output.\n\n"
            f"We built {tool['name']} to run 100% locally inside your browser—zero logins, zero watermarks, and zero server uploads.\n\n"
            f"Direct link is in the first comment below 👇\n\n"
            f"{' '.join(cfg['hashtags'])}"
        ),
        "first_comment_text": first_comment,
        "hashtags": cfg["hashtags"],
    }


def generate_humanized_post(
    fmt: str,
    community: str,
    hook_style: str,
    tool: dict[str, str],
    blog_url: str | None,
    signals: list[str],
    force_sample: bool = False,
) -> dict[str, Any]:
    if force_sample or not (GEMINI_API_KEY or GROQ_API_KEY):
        return build_deterministic_sample(fmt, community, hook_style, tool, blog_url)

    cfg = COMMUNITIES[community]
    tool_url = f"https://www.purstech.com/tools/{tool['slug']}"
    signal_ctx = ", ".join(signals[:6]) if signals else "browser privacy, workflow speed, zero-login utilities"

    if fmt == "video":
        schema_spec = """Return ONLY valid JSON:
{
  "topic_title": "Short punchy video title (STRICT MAX 55 chars)",
  "community_badge": "UPPERCASE 2-3 WORD BADGE",
  "caption_text": "Direct-pitch LinkedIn video caption (70-120 words, punchy hook line 1, NO URLs in caption, ends with question + 4 hashtags)",
  "first_comment_text": "Direct tool URL (+ blog URL if provided)",
  "hashtags": ["#Tag1", "#Tag2", "#Tag3", "#Tag4"]
}"""
        pitch_rule = "DIRECT PITCH: This is a short product demo video, so pitch the tool directly in line 1 with concrete speed/privacy benefits."
    elif fmt == "carousel_pdf":
        schema_spec = """Return ONLY valid JSON with these exact keys:
{
  "topic_title": "LinkedIn PDF Document Title (STRICT MAX 55 chars)",
  "community_badge": "UPPERCASE 2-3 WORD BADGE",
  "slide_1_cover": {
    "eyebrow": "UPPERCASE SHORT EYEBROW (max 32 chars)",
    "headline": "Curiosity-hook headline (max 52 chars)",
    "highlight_phrase": "2-3 exact words from headline",
    "subheadline": "1 punchy sentence explaining the pain & promise (max 125 chars)",
    "stat_value": "short punchy metric e.g. '15 min → 10s'",
    "stat_label": "short explanation of metric (max 90 chars)"
  },
  "slides_2_to_4_steps": [
    {
      "step_num": "01",
      "eyebrow": "MANUAL WORKFLOW · STEP 1 OF 3",
      "title": "Actionable manual step title (max 44 chars)",
      "highlight_phrase": "2 words from title",
      "points": ["concise bullet 1 (max 95 chars)", "concise bullet 2 (max 95 chars)", "concise bullet 3 (max 95 chars)"],
      "friction_note": "real pain/bottleneck note (max 65 chars)"
    }
  ],
  "slide_5_shortcut": {
    "headline": "Indirect shortcut headline (max 48 chars)",
    "highlight_phrase": "2-3 words from headline",
    "manual_way": ["pain 1 (max 48 chars)", "pain 2", "pain 3"],
    "purstech_way": ["benefit 1 (max 48 chars)", "benefit 2", "benefit 3"],
    "tool_name": "exact tool name",
    "tool_tagline": "short browser-privacy tagline (max 68 chars)"
  },
  "slide_6_cta": {
    "headline": "Save/Follow closing headline (max 44 chars)",
    "highlight_phrase": "2 words from headline",
    "cta_headline": "Direct link in first comment CTA (max 82 chars)",
    "cta_subtext": "Follow PursTech value line (max 95 chars)",
    "trust_chips": ["74+ Free Browser Tools", "Zero Login", "100% Client-Side", "No Watermarks"]
  },
  "caption_text": "Human-written LinkedIn caption (90-150 words, short paragraphs, NO URLs anywhere in caption, ends with question + 4 hashtags)",
  "first_comment_text": "Natural first comment with exact tool URL (and blog URL if provided)",
  "hashtags": ["#Tag1", "#Tag2", "#Tag3", "#Tag4"]
}"""
        pitch_rule = "INDIRECT PITCH: Slides 1-4 MUST teach the real manual workflow/pain point with ZERO mention of PursTech; introduce PursTech only on Slide 5 as the 10-second browser shortcut."
    else:
        schema_spec = """Return ONLY valid JSON with these exact keys:
{
  "topic_title": "LinkedIn PDF Document Title (STRICT MAX 55 chars)",
  "community_badge": "UPPERCASE 2-3 WORD BADGE",
  "eyebrow": "FREE TOOL",
  "title_line_1": "Line 1 of tool title (max 14 chars)",
  "title_line_2": "Line 2 of tool title (max 14 chars)",
  "left_box_main": "Short input format (max 10 chars)",
  "left_box_sub": "Short input label (max 18 chars)",
  "right_box_main": "Short output format (max 10 chars)",
  "right_box_sub": "Short output label (max 18 chars)",
  "feature_chips": ["TAG 1", "TAG 2", "TAG 3", "TAG 4", "TAG 5", "TAG 6"],
  "status_line": "UPPERCASE STATUS LINE (max 38 chars)",
  "caption_text": "Human-written LinkedIn caption (80-130 words, NO URLs in caption, ends with question + 4 hashtags)",
  "first_comment_text": "Natural first comment with exact tool URL (and blog URL if provided)",
  "hashtags": ["#Tag1", "#Tag2", "#Tag3", "#Tag4"]
}"""
        pitch_rule = "VALUE-FIRST TIP: Lead with the community's pain point, then present the free browser-only tool cleanly."

    pass1_prompt = f"""You are PursTech's senior LinkedIn growth writer.
Target community: {cfg['audience']} ({cfg['badge']}).
Hook style: {hook_style}.
{pitch_rule}
Manual friction context: {cfg['manual_tools']}.
Tool: {tool['name']} — {tool.get('description', '')}
Exact URL (ONLY in first_comment_text, NEVER in caption_text): {tool_url}
Companion Blog URL (ONLY in first_comment_text): {blog_url or 'None'}
High-intent search demand signals: {signal_ctx}

COMPANY PAGE DO / DON'T GUIDELINES (STRICT):
- DO write in PursTech's team voice ("We built...", "our free browser tool", "let us know").
- DON'T ever write as a fake customer ("I tried PursTech...", "the tool I mentioned", "let me know") — this posts from the official PursTech Company Page!
- DO describe ONLY real, accurate pain points for this exact tool (e.g., DST offsets for Time Zone Converter, NOT unrelated Excel/spreadsheet clichés).
- DO keep topic_title <= 55 chars with zero trailing punctuation.
- DO put 3-4 hashtags on their OWN blank line at the bottom of caption_text.
- DO put the URL on its own clean line (👉 URL) inside a warm, approachable first_comment_text.

CRITICAL RULES:
1. Write like a sharp, approachable founder/engineering team—concrete, zero corporate fluff.
2. NEVER use AI clichés: {', '.join(AI_SLOP_PHRASES[:10])}.
3. NEVER put any URL inside caption_text. Format caption_text as 3-4 short spaced paragraphs separated by blank lines (\n\n), ZERO pipe characters (|), ending with a question + 4 hashtags.
4. Make first_comment_text warm, friendly, and approachable (2-3 short conversational lines introducing the link + inviting bookmarks/replies — NEVER bare URLs alone).
4. Keep every slide field strictly within the max character lengths.

{schema_spec}
"""
    draft = _call_llm_json(pass1_prompt, prefer="gemini")
    if not _validate_post_schema(fmt, draft):
        return build_deterministic_sample(fmt, community, hook_style, tool, blog_url)

    pass2_prompt = f"""You are a human LinkedIn ghostwriter & anti-AI-slop editor. Rewrite `topic_title`, `caption_text`, and `first_comment_text` in this JSON so they sound genuinely written by a sharp, approachable founder—NOT an AI marketer.

STRICT HUMANIZER RULES:
0. COMPANY PAGE VOICE (MANDATORY): This posts from the official PursTech Company Page. NEVER say "I tried PursTech", "the tool I mentioned", or "let me know" — ALWAYS use team voice ("We built...", "the tool we showed", "let us know"). Also strip any unrealistic pain point that doesn't fit this exact tool.
1. `topic_title` (STRICT MAX 55 chars): Make it sound like a real practitioner's title people want to click/save (e.g., "Stop Writing JSON-LD by Hand (6-Slide Guide)"). No corporate buzzwords.
2. `caption_text`:
   - Sound like a real person sharing a practical lesson over coffee: use natural contractions (don't, it's, you've, we're), vary sentence length, and stay concrete.
   - BANNED robotic openers/clichés: "Tired of...", "Ready to ditch...", "Say goodbye to...", "Are you struggling with...", "Swap that routine...", {', '.join(AI_SLOP_PHRASES[:8])}.
   - Format as 3–4 short paragraphs separated by blank lines (\n\n). ZERO pipe characters (|), ZERO URLs anywhere in caption_text.
   - End with one natural, genuine question + 3–4 relevant hashtags.
3. `first_comment_text`:
   - Rewrite into a warm, approachable, conversational 2–3 line comment introducing the link naturally (NEVER just bare URLs).
   - Must include exact URL: {tool_url}{' and companion guide: ' + blog_url if blog_url else ''}.
   - Invite the reader warmly to bookmark it or reply with another workflow they want covered.
4. Preserve EVERY other JSON key and slide field cleanly. Return ONLY valid JSON.

INPUT JSON:
{json.dumps(draft, ensure_ascii=False)}
"""
    refined = _call_llm_json(pass2_prompt, prefer="groq")
    final = refined if _validate_post_schema(fmt, refined) else draft

    final["caption_text"] = _format_linkedin_caption(final.get("caption_text", ""), cfg["hashtags"])
    final["first_comment_text"] = _ensure_friendly_first_comment(
        final.get("first_comment_text", ""), fmt, tool["name"], tool_url, blog_url
    )
    final["topic_title"] = _clamp_doc_title(final.get("topic_title"), tool["name"])
    return final


# ── Main Orchestrator ─────────────────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(description="PursTech Autonomous LinkedIn Growth Engine (Hardened v2)")
    parser.add_argument("--format", default="auto", choices=["auto", "carousel_pdf", "single_card", "video", "long_video"])
    parser.add_argument("--community", default="auto", choices=["auto", *COMMUNITIES.keys()])
    parser.add_argument("--dry-run", action="store_true", help="Generate & render locally without posting to LinkedIn or Supabase")
    parser.add_argument("--sample", action="store_true", help="Use deterministic sample content (no LLM API keys needed)")
    parser.add_argument("--force", action="store_true", help="Bypass same-day duplicate-post guard")
    parser.add_argument("--out-dir", default=os.path.join(ROOT_DIR, "content", "linkedin-queue"))
    args = parser.parse_args()

    today_str = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")

    if not args.dry_run:
        if not check_master_controls():
            return
        if not args.force and already_published_today(today_str):
            return
        sync_recent_linkedin_analytics()

    tools = load_live_tools()
    blogs = load_live_blogs()
    signals = [] if args.sample else fetch_high_intent_signals()
    fmt, community, hook_style, tool, video_row = choose_daily_plan(tools, args.format, args.community)
    blog_url = match_blog_for_tool(tool["slug"], blogs)
    tool_url = f"https://www.purstech.com/tools/{tool['slug']}"

    pack_name = f"{today_str}_{fmt}_{tool['slug']}"
    pack_dir = os.path.join(args.out_dir, pack_name)
    os.makedirs(pack_dir, exist_ok=True)

    # If video slot selected, verify MP4 download before generating video caption; fallback to single_card if download fails
    media_path = ""
    if fmt == "video" and video_row:
        # If Cinema v2 archived a multi-cut Drive folder (/drive/folders/<id>), resolve the 1x1 MP4 file ID automatically
        durl = str(video_row.get("drive_url") or "")
        fm = re.search(r"/drive/folders/([a-zA-Z0-9_-]+)", durl)
        if fm and not video_row.get("supabase_staging_url"):
            try:
                tok = _get_google_drive_token()
                if tok:
                    folder_id = fm.group(1)
                    q = urllib.parse.quote(f"'{folder_id}' in parents and mimeType='video/mp4' and trashed=false")
                    req = urllib.request.Request(
                        f"https://www.googleapis.com/drive/v3/files?q={q}&fields=files(id,name,size)&pageSize=15&supportsAllDrives=true&includeItemsFromAllDrives=true",
                        headers={"Authorization": f"Bearer {tok}"},
                    )
                    with urllib.request.urlopen(req, timeout=20) as resp:
                        all_files = json.loads(resp.read().decode("utf-8")).get("files", [])
                    files = [x for x in all_files if int(x.get("size") or 0) <= 250 * 1024 * 1024]
                    prefer_ratio = "16x9" if (args.format == "long_video" or video_row.get("video_format") == "long") else "1x1"
                    pick = next((x for x in files if prefer_ratio in x.get("name", "").lower()), files[0] if files else None)
                    if pick and pick.get("id"):
                        video_row = {**video_row, "drive_url": f"https://drive.google.com/file/d/{pick['id']}/view"}
                        print(f"[VIDEO ROTATION] Resolved 1x1 MP4 from Drive folder -> {pick.get('name')}")
            except Exception as exc:
                print(f"[WARN] Could not resolve Drive folder MP4: {exc}")

        mp4_target = os.path.join(pack_dir, f"{pack_name}.mp4")
        downloaded = download_video_from_queue(video_row, mp4_target)
        if downloaded:
            media_path = downloaded
        else:
            print("[VIDEO FALLBACK] Could not download queued MP4 -> switching to single_card.")
            fmt = "single_card"
            pack_name = f"{today_str}_{fmt}_{tool['slug']}"
            pack_dir = os.path.join(args.out_dir, pack_name)
            os.makedirs(pack_dir, exist_ok=True)

    print(f"[PLAN] format={fmt} | community={community} | hook={hook_style} | tool={tool['slug']} | blog={blog_url or 'none'}")
    if fmt == "video" and video_row and video_row.get("linkedin_caption"):
        cfg = COMMUNITIES[community]
        raw_cap = _strip_urls(str(video_row.get("linkedin_caption") or ""))
        raw_cmt = str(video_row.get("linkedin_first_comment") or "")
        post_data = {
            "topic_title": _clamp_doc_title(video_row.get("youtube_title") or f"{tool['name']} — Browser Demo", tool["name"]),
            "community_badge": cfg["badge"],
            "caption_text": _format_linkedin_caption(raw_cap, cfg["hashtags"]),
            "first_comment_text": _ensure_friendly_first_comment(raw_cmt, fmt, tool["name"], tool_url, blog_url),
            "hashtags": cfg["hashtags"],
        }
        print("[COPY] Reused pre-approved Cinema Director LinkedIn caption & first comment.")
    else:
        post_data = generate_humanized_post(fmt, community, hook_style, tool, blog_url, signals, force_sample=args.sample)

    if fmt == "carousel_pdf":
        media_path = os.path.join(pack_dir, f"{pack_name}.pdf")
        render_carousel_pdf(post_data, media_path)
    elif fmt == "single_card":
        media_path = os.path.join(pack_dir, f"{pack_name}.png")
        render_single_card_png(post_data, media_path)

    title_path = os.path.join(pack_dir, "document_title.txt")
    caption_path = os.path.join(pack_dir, "caption.txt")
    comment_path = os.path.join(pack_dir, "first_comment.txt")
    meta_path = os.path.join(pack_dir, "metadata.json")

    with open(title_path, "w", encoding="utf-8") as f:
        f.write(_clamp_doc_title(post_data.get("topic_title"), tool["name"]) + "\n")
    with open(caption_path, "w", encoding="utf-8") as f:
        f.write(post_data["caption_text"] + "\n")
    with open(comment_path, "w", encoding="utf-8") as f:
        f.write(post_data["first_comment_text"] + "\n")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "date": today_str,
                "format": fmt,
                "community": community,
                "hook_style": hook_style,
                "tool_slug": tool["slug"],
                "tool_url": tool_url,
                "blog_url": blog_url,
                "post_data": post_data,
            },
            f,
            indent=2,
            ensure_ascii=False,
        )

    print(f"[RENDERED] Media: {media_path} ({os.path.getsize(media_path):,} bytes)")

    if args.dry_run:
        print(f"[DRY-RUN COMPLETE] Pack saved to: {pack_dir}")
        return

    drive_url = upload_pack_to_drive(pack_name, [media_path, title_path, caption_path, comment_path, meta_path])
    if drive_url:
        print(f"[DRIVE] Archived ready-to-post pack: {drive_url}")

    post_urn, comment_urn, status = None, None, "draft_ready"
    token_health: dict[str, Any] | None = None
    token_expired_flag = False
    if has_linkedin_credentials():
        try:
            bundle = get_linkedin_token_bundle()
            token = bundle.get("access_token") if bundle else None
            if bundle:
                days_left = bundle.get("refresh_token_days_left")
                token_health = {
                    "status": "expiring_soon" if (days_left is not None and days_left <= 30) else "ok",
                    "refresh_token_expires_at": bundle.get("refresh_token_expires_at"),
                    "refresh_token_days_left": days_left,
                    "checked_at": bundle.get("checked_at"),
                    "error": None,
                }
            if token:
                if fmt == "carousel_pdf":
                    media_urn = upload_document_pdf(token, DEFAULT_ORG_URN, media_path)
                    post_urn = create_company_post(
                        token, DEFAULT_ORG_URN, post_data["caption_text"], media_urn,
                        media_title=post_data.get("topic_title", tool["name"]),
                    )
                elif fmt == "video":
                    media_urn = upload_video_mp4(token, DEFAULT_ORG_URN, media_path)
                    post_urn = create_company_post(
                        token, DEFAULT_ORG_URN, post_data["caption_text"], media_urn,
                        media_title=post_data.get("topic_title", tool["name"]),
                    )
                else:
                    media_urn = upload_image_png(token, DEFAULT_ORG_URN, media_path)
                    post_urn = create_company_post(
                        token, DEFAULT_ORG_URN, post_data["caption_text"], media_urn,
                        alt_text=f"{tool['name']} — free browser-only tool by PursTech",
                    )
                comment_urn = add_first_comment(token, DEFAULT_ORG_URN, post_urn, post_data["first_comment_text"]) or None
                bump_quota("linkedin", 5)
                status = "published"
                print(f"[LIVE] Published LinkedIn post={post_urn} | first_comment={comment_urn or 'FAILED'}")
        except Exception as e:
            status = "failed"
            err_str = str(e)
            if "token refresh failed" in err_str.lower():
                token_expired_flag = True
                token_health = {
                    "status": "expired",
                    "refresh_token_expires_at": dt.datetime.now(dt.timezone.utc).isoformat(),
                    "refresh_token_days_left": 0,
                    "checked_at": dt.datetime.now(dt.timezone.utc).isoformat(),
                    "error": err_str[:220],
                }
            print(f"[ERROR] LinkedIn live publish failed (pack still saved to Drive): {err_str}")
    else:
        print("[DRAFT-READY] LINKEDIN_REFRESH_TOKEN not set yet (awaiting Community Management API approval). Pack archived to Drive & GitHub Artifact.")

    sb_post(
        "linkedin_posts",
        {
            "post_date": today_str,
            "community": community,
            "format": fmt,
            "hook_style": hook_style,
            "topic_title": post_data.get("topic_title", tool["name"]),
            "tool_slug": tool["slug"],
            "tool_url": tool_url,
            "blog_url": blog_url,
            "caption_text": post_data["caption_text"],
            "first_comment_text": post_data["first_comment_text"],
            "hashtags": post_data.get("hashtags", []),
            "slides_json": {**post_data, **({"_token_health": token_health} if token_health else {})},
            "drive_file_url": drive_url,
            "post_urn": post_urn,
            "comment_urn": comment_urn,
            "status": status,
        },
    )
    sb_patch(
        "company_departments?id=eq.linkedin_growth",
        {
            "status": "ok" if status in ("published", "draft_ready") else "error",
            "last_run_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "last_result": (
                f"[TOKEN_EXPIRED] LinkedIn refresh token expired — renew in /admin/linkedin"
                if token_expired_flag
                else f"{status}: {fmt} ({community} -> {tool['slug']})"
                + (f" | comment={'OK' if comment_urn else 'MISSING'}" if status == "published" else "")
            ),
            "updated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        },
    )


if __name__ == "__main__":
    main()
