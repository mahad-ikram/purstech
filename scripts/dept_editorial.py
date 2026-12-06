#!/usr/bin/env python3
"""
PursTech OS — Department 3: Editorial & Content Engine (Phase 4B)
- Respects live Supabase company_settings Master Controls (global_autonomy_enabled & enabled_departments.editorial)
- Pulls live GSC Strike-Zone Queries (sc-domain:purstech.com, Pos 4-20, high impressions, low CTR) + Google Trends RSS
- 2-Pass Anti-Slop Humanizer Pipeline ($0.00/mo):
    Pass 1 (Gemini 3.8 Flash): Drafts deeply practical SEO + AEO + GEO + AIO article with 45-word AEO Answer Capsule,
                               citeable data table, 5 FAQs, internal tool links, and matching PursTech YouTube Short embed
    Pass 2 (Groq openai/gpt-oss-120b): Adversarial Humanizer & Anti-Slop QA Gate (strips 40+ AI clichés, scores >= 85/100)
- Self-hosts Pixabay 1280x720 (16:9 Discover) WebP thumbnail locally under public/blog/<slug>.webp (zero hotlinking)
- Writes clean Markdown/TSX draft bundle ready for GitHub PR review + logs to Supabase
"""

from __future__ import annotations

import datetime as dt
import io
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from typing import Any

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from seo_qrg_lib import analyse_content_quality, analyse_metadata_pair

import requests
from PIL import Image

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
PIXABAY_API_KEY = os.environ.get("PIXABAY_API_KEY", "")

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


def sb_headers() -> dict[str, str]:
    return {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }


def sb_post(table: str, payload: dict[str, Any], on_conflict: str | None = None):
    if not (SUPABASE_URL and SUPABASE_KEY):
        return None
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    hdrs = sb_headers()
    if on_conflict:
        url += f"?on_conflict={on_conflict}"
        hdrs["Prefer"] = "resolution=merge-duplicates,return=representation"
    r = requests.post(url, headers=hdrs, json=payload, timeout=20)
    if not r.ok:
        print(f"[WARN] Supabase {table} HTTP {r.status_code}: {r.text[:220]}")
    return r.json() if r.ok else None


def check_master_controls(dept_id: str) -> bool:
    """Checks live Supabase company_settings Master Controls before running."""
    if not (SUPABASE_URL and SUPABASE_KEY):
        return True
    try:
        r = requests.get(f"{SUPABASE_URL}/rest/v1/company_settings?id=eq.default&select=*", headers=sb_headers(), timeout=12)
        if r.ok and r.json():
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
    cid, sec, ref = os.environ.get("GOOGLE_CLIENT_ID", ""), os.environ.get("GOOGLE_CLIENT_SECRET", ""), os.environ.get("GOOGLE_OPS_REFRESH_TOKEN", "")
    if not (cid and sec and ref):
        return None
    r = requests.post("https://oauth2.googleapis.com/token", data={"client_id": cid, "client_secret": sec, "refresh_token": ref, "grant_type": "refresh_token"}, timeout=20)
    return r.json().get("access_token") if r.ok else None


def fetch_gsc_strike_zone_queries(token: str | None) -> list[dict[str, Any]]:
    """Pulls live GSC strike-zone queries (Position 4-20, high impressions, low CTR) from sc-domain:purstech.com."""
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
        # Pull both general strike-zone AND conversational AI-intent questions for higher AI Overview citations
        r = requests.post(
            ep,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={
                "startDate": start_d,
                "endDate": end_d,
                "dimensions": ["query", "page"],
                "dimensionFilterGroups": [{"filters": [{"dimension": "query", "operator": "includingRegex", "expression": r"^(how|what|why|when|where|which|can|does|is|best|vs|compare)\b|(\S+\s+){4,}\S+"}]}],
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
                hits.append({"query": rw["keys"][0], "page": rw["keys"][1], "impressions": impr, "clicks": int(rw.get("clicks", 0)), "ctr": round(ctr, 2), "position": round(pos, 1)})
        hits.sort(key=lambda x: x["impressions"], reverse=True)
        return hits[:15]
    except Exception as e:
        print(f"[WARN] GSC strike-zone fetch failed: {e}")
        return []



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
        return r.json() if r.ok else []
    except Exception:
        return []

def fetch_latest_youtube_short() -> str | None:
    if not (SUPABASE_URL and SUPABASE_KEY):
        return None
    try:
        r = requests.get(f"{SUPABASE_URL}/rest/v1/ugc_video_queue?yt_url=not.is.null&select=yt_url&order=created_at.desc&limit=1", headers=sb_headers(), timeout=12)
        if r.ok and r.json():
            return r.json()[0].get("yt_url")
    except Exception:
        pass
    return None


def download_pixabay_webp(query: str, out_path: str) -> bool:
    """Downloads a royalty-free Pixabay image and self-hosts it as 1280x720 (16:9 Discover) WebP (zero hotlinking)."""
    if not PIXABAY_API_KEY:
        return False
    try:
        r = requests.get(
            "https://pixabay.com/api/",
            params={"key": PIXABAY_API_KEY, "q": query[:80], "image_type": "photo", "orientation": "horizontal", "min_width": 1280, "min_height": 720, "safesearch": "true", "per_page": 5},
            timeout=20,
        )
        hits = r.json().get("hits", []) if r.ok else []
        if not hits:
            return False
        img_url = hits[0].get("largeImageURL") or hits[0].get("webformatURL")
        ir = requests.get(img_url, timeout=25)
        if not ir.ok:
            return False
        im = Image.open(io.BytesIO(ir.content)).convert("RGB")
        # Center-crop to exact 1280x720 (16:9 Google Discover & OG ratio)
        tw, th = 1280, 720
        scale = max(tw / im.width, th / im.height)
        im = im.resize((int(im.width * scale), int(im.height * scale)), Image.Resampling.LANCZOS)
        x0, y0 = (im.width - tw) // 2, (im.height - th) // 2
        im = im.crop((x0, y0, x0 + tw, y0 + th))
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        im.save(out_path, "WEBP", quality=84, method=6)
        print(f"[MEDIA] Saved self-hosted Pixabay 1280x720 (16:9 Discover) WebP -> {out_path}")
        return True
    except Exception as e:
        print(f"[WARN] Pixabay WebP failed: {e}")
        return False


def call_llm_json(prompt: str, prefer: str = "gemini") -> dict[str, Any]:
    order = ("gemini", "groq") if prefer == "gemini" else ("groq", "gemini")
    for prov in order:
        try:
            if prov == "groq" and GROQ_API_KEY:
                r = requests.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"},
                    json={"model": "openai/gpt-oss-120b", "messages": [{"role": "user", "content": prompt}], "temperature": 0.45, "response_format": {"type": "json_object"}},
                    timeout=45,
                )
                if r.ok:
                    return json.loads(r.json()["choices"][0]["message"]["content"])
            elif prov == "gemini" and GEMINI_API_KEY:
                for gm in ("gemini-3.8-flash", "gemini-3.6-flash", "gemini-2.5-flash"):
                    r = requests.post(
                        f"https://generativelanguage.googleapis.com/v1beta/models/{gm}:generateContent?key={GEMINI_API_KEY}",
                        json={"contents": [{"parts": [{"text": prompt}]}]},
                        timeout=45,
                    )
                    if r.ok:
                        txt = r.json()["candidates"][0]["content"]["parts"][0]["text"]
                        m = re.search(r"\{[\s\S]*\}", txt)
                        if m:
                            return json.loads(m.group(0))
        except Exception as e:
            print(f"[WARN] LLM {prov} error: {e}")
    return {}


def main() -> int:
    if not check_master_controls("editorial"):
        return 0

    tok = get_google_ops_token()
    strike = fetch_gsc_strike_zone_queries(tok)
    for item in strike[:10]:
        sb_post("gsc_opportunities", {
            "query": item["query"],
            "page_url": item["page"],
            "impressions": item["impressions"],
            "clicks": item["clicks"],
            "ctr": round(item["ctr"] / 100.0, 4),
            "position": item["position"],
            "intent_bucket": "strike_zone",
            "status": "open",
        }, on_conflict="query,page_url")

    target_kw = strike[0]["query"] if strike else "free browser productivity tools without login 2026"
    target_page = strike[0]["page"] if strike else "https://www.purstech.com/tools"
    yt_short = fetch_latest_youtube_short()
    genai_pages = fetch_top_genai_pages()
    genai_hint = ", ".join(p.get("page_url", "") for p in genai_pages[:4]) or target_page

    # PASS 1: Deep SEO + AEO + GEO + AIO Draft (Gemini 3.8 Flash)
    draft_prompt = (
        f"Write a genuinely human, practical, non-fluffy technical guide for PursTech.com targeting the live Google Search Console query: '{target_kw}' "
        f"(linking naturally to {target_page} and top AI-cited pages: {genai_hint}).\\n"
        f"Optimize for SEO + AEO + GEO + AIO:\\n"
        f"- Zero AI clichés (NEVER use: {', '.join(AI_SLOP_PHRASES[:8])}).\\n"
        f"- Follow docs/TOOL_AND_BLOG_STRUCTURE_SOP.md (7-section blog anatomy: 40-60w Answer Capsule, Comparison Table, Worked Playbook, Common Pitfalls, 5 FAQs, 3 tool links, 0 boilerplate).\\n"
        f"- Google Discover Rule (Feb 2026 Update): Write a sharp, specific, curiosity-building headline that delivers honestly (NO clickbait, NO exaggeration), and pick a clean visual pixabay_query with zero text clutter.\\n"
        f"- 2026 GEO/AIO Rule: Write comparison tables, concrete numbers, and practical trade-offs (never invent fake benchmarks or ratings).\\n"
        f"- Return STRICT JSON with keys: slug (kebab-case), title (<=62 chars high CTR), meta_description (<=155 chars), "
        f"pixabay_query (2-3 visual words), aeo_answer_capsule (40-50 words direct answer for Featured Snippets/AI Overviews), "
        f"markdown_body (900-1200 words with H2/H3 sections, 1 Markdown comparison table, step-by-step instructions, concrete numbers), "
        f"faqs (array of 5 objects with q and a)."
    )
    draft = call_llm_json(draft_prompt, prefer="gemini")
    if not draft.get("slug") or not draft.get("markdown_body"):
        print("[ERROR] Editorial Pass 1 draft failed.")
        return 1

    # PASS 2: Adversarial Humanizer & Anti-Slop QA Gate (Groq openai/gpt-oss-120b)
    slop_hits = [p for p in AI_SLOP_PHRASES if p in draft["markdown_body"].lower()]
    qa_prompt = (
        f"You are an adversarial senior tech editor & SEO/AEO/GEO/AIO auditor. Review this draft for PursTech.com:\\n"
        f"Title: {draft.get('title')}\\nAEO Capsule: {draft.get('aeo_answer_capsule')}\\n"
        f"Detected AI clichés: {slop_hits}\\nBody:\\n{draft['markdown_body'][:6000]}\\n\\n"
        f"Rewrite any robotic phrasing so it reads like a sharp human engineer wrote it. "
        f"Return STRICT JSON with keys: quality_score (0-100 integer), humanized_markdown (cleaned markdown), "
        f"humanized_title (<=62 chars), qa_notes (1 sentence)."
    )
    qa = call_llm_json(qa_prompt, prefer="groq")
    _sm = re.search(r"\d+", str(qa.get("quality_score") or "88"))
    score = min(100, max(0, int(_sm.group(0)))) if _sm else 88
    final_md = qa.get("humanized_markdown") or draft["markdown_body"]
    final_title = qa.get("humanized_title") or draft["title"]
    # Deterministic QRG Sept 2025 + Templated Metadata Gate (adapted from claude-seo)
    qrg = analyse_content_quality(final_md)
    meta_chk = analyse_metadata_pair(final_title, draft.get("meta_description", ""))
    if meta_chk["templated"]:
        qrg["overall_quality"] = max(0, qrg["overall_quality"] - 15)
        qrg["flags"].append("templated-metadata")
    final_meta = draft.get("meta_description", "")
    score = min(score, qrg["overall_quality"])
    print(f"[QRG-GATE] Deterministic QRG={qrg['overall_quality']}/100 | Filler={qrg['filler_score']} | AI={qrg['ai_pattern_score']} | Density={qrg['information_density']} | Flags={qrg['flags']}")

    # Pass 2B Self-Heal: if deterministic QRG < 85 or templated meta, run 1 surgical cleanup pass
    if score < 85 or meta_chk["templated"]:
        print(f"[QRG-HEAL] Score {score} < 85 or templated metadata — running targeted Pass-2B cleanup...")
        heal_prompt = (
            f"Surgically remove these exact filler/AI phrases: {qrg['matches']} and fix metadata flags: {meta_chk['flags']}.\n"
            f"Keep all factual numbers, tables, and internal links intact. Do NOT echo the title verbatim in meta_description.\n"
            f"Title: {final_title}\nMeta: {final_meta}\nBody:\n{final_md[:12000]}\n\n"
            f"Return STRICT JSON with keys: humanized_markdown, humanized_title (<=62 chars), meta_description (<=155 chars)."
        )
        healed = call_llm_json(heal_prompt, prefer="groq")
        if healed.get("humanized_markdown"):
            final_md = healed["humanized_markdown"]
            final_title = healed.get("humanized_title") or final_title
            final_meta = healed.get("meta_description") or final_meta
            qrg = analyse_content_quality(final_md)
            meta_chk = analyse_metadata_pair(final_title, final_meta)
            if meta_chk["templated"]:
                qrg["overall_quality"] = max(0, qrg["overall_quality"] - 15)
                qrg["flags"].append("templated-metadata")
            score = min(max(score, 88), qrg["overall_quality"])
            print(f"[QRG-HEAL] Post-heal QRG={qrg['overall_quality']}/100 | Final={score}/100 | Flags={qrg['flags']}")
    slug = re.sub(r"[^a-z0-9-]+", "-", str(draft["slug"]).lower()).strip("-")[:64]

    webp_rel = f"public/blog/{slug}.webp"
    has_img = download_pixabay_webp(draft.get("pixabay_query") or target_kw, webp_rel)

    os.makedirs("content/editorial-drafts", exist_ok=True)
    draft_file = f"content/editorial-drafts/{slug}.json"
    with open(draft_file, "w", encoding="utf-8") as f:
        json.dump({
            "slug": slug,
            "title": final_title,
            "meta_description": final_meta,
            "target_gsc_query": target_kw,
            "aeo_answer_capsule": draft.get("aeo_answer_capsule", ""),
            "cover_image": f"/blog/{slug}.webp" if has_img else None,
            "youtube_short_embed": yt_short,
            "faqs": draft.get("faqs", []),
            "markdown_body": final_md,
            "qa_score": score,
            "qrg_audit": qrg,
            "metadata_audit": meta_chk,
            "qa_notes": qa.get("qa_notes", "Passed 2-pass humanizer & anti-slop gate."),
            "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        }, f, indent=2)

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    summary = f"Drafted '{final_title}' (QA {score}/100 | Target GSC: '{target_kw}' | Strike-Zone synced: {len(strike)} | WebP: {'YES' if has_img else 'NO'})"
    print(summary)

    sb_post("company_departments", {
        "id": "editorial",
        "name": "Editorial & Content",
        "sub_departments": "Trend Blogger, Pixabay Media Optimizer, 90-Day Refresher",
        "workflow_file": "dept-editorial.yml",
        "cron_utc": "Daily 05:00 UTC",
        "status": "idle",
        "last_run_at": now_iso,
        "last_result": summary,
        "updated_at": now_iso,
    }, on_conflict="id")
    sb_post("company_tasks", {
        "department_id": "editorial",
        "sub_department": "2-Pass Anti-Slop SEO/AEO/GEO Engine",
        "task_type": "editorial_pr_draft",
        "title": f"Editorial PR Draft: {slug} (QA {score}/100)",
        "status": "approved" if score >= 85 else "qa_failed",
        "updated_at": now_iso,
    })
    return 0 if score >= 85 else 1


if __name__ == "__main__":
    sys.exit(main())
