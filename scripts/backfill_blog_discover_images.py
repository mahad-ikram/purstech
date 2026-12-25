#!/usr/bin/env python3
"""
PursTech OS — Phase 2 In-House Discover Blog Media Backfill & Video Sync ($0.00/mo)
- Zero regex edits on app/blog/data.ts (zero merge conflicts, zero broken TS syntax)
- Writes strictly to atomic per-slug sidecars: content/blog-media/<slug>.json
  plus 1280x720 text-free WebP heroes (public/blog/<slug>.webp) and
  1280x720 workflow infographics (public/blog/<slug>-guide.webp)
- Leaves legacy public/blog-images/*.png untouched so external pins never 404
- Supports 3 modes via CLI flags or env vars (BACKFILL_MODE, BACKFILL_SLUG, BACKFILL_LIMIT):
    1. batch       — upgrades up to `limit` (1..10, default 5) legacy/pixabay blogs per PR
    2. single      — regenerates one validated blog slug on demand from /admin/blog
    3. sync_videos — matches published Supabase ugc_video_queue YouTube URLs to blogs,
                     verifies via free YouTube oEmbed, and updates sidecars without
                     overwriting existing in-house hero visuals
- Truthful updatedISO: only bumps updatedISO when a substantive visual or video upgrade occurs.
"""

from __future__ import annotations

import argparse
import datetime as dt
import glob
import json
import os
import re
import sys
from typing import Any

import requests
from urllib.parse import quote as url_quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from blog_creative_engine import (  # noqa: E402
    SAFE_SLUG_RE,
    YT_ID_RE,
    build_youtube_embed_payload,
    generate_blog_creative_bundle,
)

BLOG_DATA_PATH = os.path.join(ROOT, "app", "blog", "data.ts")
DRAFTS_DIR = os.path.join(ROOT, "content", "editorial-drafts")
MEDIA_DIR = os.path.join(ROOT, "content", "blog-media")

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

IN_HOUSE_SOURCES = {"in_house_custom", "in_house_ui", "in_house_runware", "in_house_vector"}

ACRONYM_MAP = {
    "pdf": "PDF", "seo": "SEO", "json": "JSON", "qr": "QR", "ai": "AI",
    "css": "CSS", "html": "HTML", "rgb": "RGB", "hsl": "HSL", "hex": "HEX",
    "svg": "SVG", "csv": "CSV", "url": "URL", "bmi": "BMI", "ip": "IP",
    "sql": "SQL", "xml": "XML", "c2pa": "C2PA", "synthid": "SynthID",
    "wifi": "WiFi", "utm": "UTM", "llms": "LLMs", "adsense": "AdSense",
    "webp": "WebP", "png": "PNG", "jpg": "JPG", "jpeg": "JPEG",
    "jwt": "JWT", "youtube": "YouTube", "serp": "SERP", "ctr": "CTR",
    "cmyk": "CMYK", "dpi": "DPI", "ppi": "PPI", "mcp": "MCP", "api": "API",
    "exif": "EXIF", "gps": "GPS", "yaml": "YAML", "fba": "FBA",
    "upc": "UPC", "ean": "EAN", "utc": "UTC",
}

GENERIC_TOOL_TOKENS = {
    "tool", "tools", "generator", "checker", "converter", "calculator",
    "maker", "editor", "viewer", "studio", "online", "free", "guide",
    "best", "how", "to", "fix", "for", "and", "the", "with", "without",
}

SEO_TOOL_PRIORITY = [
    "adsense-checker", "meta-tag-generator", "sitemap-generator",
    "llms-txt-generator", "robots-txt-generator", "keyword-density-checker",
]


MINOR_WORDS = {"to", "and", "of", "in", "for", "vs", "or", "with"}


def _format_tool_label(tool_slug: str | None) -> str:
    if not tool_slug:
        return "online"
    parts = []
    for idx, tok in enumerate(tool_slug.split("-")):
        low = tok.lower()
        if low in ACRONYM_MAP:
            parts.append(ACRONYM_MAP[low])
        elif idx > 0 and low in MINOR_WORDS:
            parts.append(low)
        else:
            parts.append(tok.capitalize())
    return " ".join(parts)


def _select_unique_tool_for_hero(
    rec: dict[str, Any],
    used_ui_tools: set[str],
) -> tuple[str | None, str | None]:
    """
    Returns (display_tool_slug, hero_capture_tool_slug).
    - Picks the most topically aligned tool for the blog.
    - Prevents both duplicate Playwright UI hero screenshots AND unrelated cross-tool mismatches:
      if the primary tool's UI screenshot is already claimed by another blog, only falls back
      to an unused tool explicitly linked in the article that shares at least one non-generic
      topical keyword with the article's slug/title; otherwise returns hero_capture_tool_slug=None
      (falling back cleanly to a unique Tier-2 Runware / Tier-3 studio visual).
    """
    slug = str(rec.get("slug") or "").lower()
    title = str(rec.get("title") or "").lower()
    slug_tokens = set(re.findall(r"[a-z0-9]+", f"{slug} {title}"))
    meaningful_slug_tokens = slug_tokens - GENERIC_TOOL_TOKENS
    explicit_candidates: list[str] = list(rec.get("tool_slugs") or [])
    candidates: list[str] = list(explicit_candidates)

    # Targeted topic hints without injecting unrelated SEO tools into AdSense-specific guides
    if "adsense" in slug_tokens:
        if "adsense-checker" not in candidates:
            candidates.insert(0, "adsense-checker")
    elif "seo" in slug_tokens and not candidates:
        for t in SEO_TOOL_PRIORITY:
            if t not in candidates:
                candidates.append(t)

    tools_dir = os.path.join(ROOT, "app", "tools")
    if os.path.isdir(tools_dir):
        candidates = [c for c in candidates if os.path.isdir(os.path.join(tools_dir, c))]
        explicit_set = {c for c in explicit_candidates if os.path.isdir(os.path.join(tools_dir, c))}
    else:
        explicit_set = set(explicit_candidates)

    if not candidates:
        return None, None

    def _meaningful_overlap(ts: str) -> int:
        t_tokens = set(re.findall(r"[a-z0-9]+", ts.lower())) - GENERIC_TOOL_TOKENS
        return len(meaningful_slug_tokens & t_tokens)

    def _relevance(ts: str) -> tuple[int, int, int]:
        overlap = _meaningful_overlap(ts)
        is_adsense_exact = 2 if ("adsense" in slug_tokens and ts == "adsense-checker") else 0
        is_seo_bonus = 1 if ("seo" in slug_tokens and "adsense" not in slug_tokens and ts in SEO_TOOL_PRIORITY) else 0
        return (overlap + is_adsense_exact + is_seo_bonus, 1 if ts in explicit_set else 0, -candidates.index(ts))

    ranked = sorted(candidates, key=_relevance, reverse=True)
    primary = ranked[0]

    # Strict 1:1 fidelity: capture ONLY the primary tool's live UI if unused.
    # Never substitute a different tool's UI (which shows the wrong H1 headline on the hero).
    # If primary is already claimed by another blog, fall back cleanly to a unique Tier-2/Tier-3 visual.
    if primary not in used_ui_tools:
        return primary, primary
    return primary, None



def _safe_sidecar_path(slug: str) -> str | None:
    if not SAFE_SLUG_RE.match(slug):
        return None
    os.makedirs(MEDIA_DIR, exist_ok=True)
    root_real = os.path.realpath(MEDIA_DIR)
    target = os.path.realpath(os.path.join(MEDIA_DIR, f"{slug}.json"))
    return target if target.startswith(root_real + os.sep) else None


def _load_sidecar(slug: str) -> dict[str, Any] | None:
    p = _safe_sidecar_path(slug)
    if not p or not os.path.exists(p):
        return None
    try:
        with open(p, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _save_sidecar(slug: str, data: dict[str, Any]) -> None:
    p = _safe_sidecar_path(slug)
    if not p:
        raise ValueError(f"Unsafe sidecar slug rejected: {slug}")
    with open(p, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def mark_video_request_published(tool_slug: str | None, yt_url: str | None) -> None:
    """Closes the blog_video_requests queue loop when a verified YouTube video is linked."""
    if not (SUPABASE_URL and SUPABASE_KEY and tool_slug and yt_url and SAFE_SLUG_RE.match(tool_slug)):
        return
    try:
        hdrs = {"apikey": SUPABASE_KEY, "Content-Type": "application/json"}
        if not (SUPABASE_KEY.startswith("sb_secret_") or SUPABASE_KEY.startswith("sb_publishable_")):
            hdrs["Authorization"] = f"Bearer {SUPABASE_KEY}"
        pr = requests.patch(
            f"{SUPABASE_URL}/rest/v1/blog_video_requests?tool_slug=eq.{url_quote(tool_slug, safe='')}",
            headers=hdrs,
            json={
                "status": "published",
                "yt_url": yt_url,
                "updated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            },
            timeout=12,
        )
        if not pr.ok:
            print(f"[WARN] blog_video_requests PATCH HTTP {pr.status_code} for {tool_slug}: {pr.text[:160]}")
    except Exception as e:
        print(f"[WARN] Could not mark blog_video_requests published for {tool_slug}: {e}")


def load_all_blog_records() -> list[dict[str, Any]]:
    """Reads all static blogs from app/blog/data.ts and approved drafts (qa_score >= 85)."""
    records: list[dict[str, Any]] = []
    seen_slugs: set[str] = set()

    # 1. Parse static posts from app/blog/data.ts (read-only; never mutates data.ts)
    if os.path.exists(BLOG_DATA_PATH):
        with open(BLOG_DATA_PATH, "r", encoding="utf-8") as f:
            bd = f.read()
        matches = list(re.finditer(r'^\s*"([a-z0-9-]+)"\s*:\s*\{\s*\n\s*title\s*:', bd, flags=re.M))
        for idx, m in enumerate(matches):
            slug = m.group(1)
            if not SAFE_SLUG_RE.match(slug) or slug in seen_slugs:
                continue
            start = m.start()
            end = matches[idx + 1].start() if idx + 1 < len(matches) else len(bd)
            block = bd[start:end]

            tm = re.search(r'title\s*:\s*"([^"]+)"', block)
            title = tm.group(1).strip() if tm else slug.replace("-", " ").title()

            rt_block_m = re.search(r"relatedTools\s*:\s*\[(.*?)\]", block, flags=re.S)
            tool_slugs: list[str] = []
            if rt_block_m:
                tool_slugs = re.findall(r'slug\s*:\s*"([a-z0-9-]+)"', rt_block_m.group(1))
            if not tool_slugs:
                tool_slugs = list(dict.fromkeys(re.findall(r"/tools/([a-z0-9-]+)", block)))

            hm = re.search(r'heroImage\s*:\s*"([^"]+)"', block)
            hero_img = hm.group(1) if hm else None

            records.append(
                {
                    "slug": slug,
                    "title": title,
                    "tool_slugs": tool_slugs,
                    "primary_tool": tool_slugs[0] if tool_slugs else None,
                    "static_hero": hero_img,
                    "source": "static",
                }
            )
            seen_slugs.add(slug)

    # 2. Approved editorial drafts (qa_score >= 85)
    for path in sorted(glob.glob(os.path.join(DRAFTS_DIR, "*.json"))):
        try:
            with open(path, "r", encoding="utf-8") as f:
                draft = json.load(f)
            if not isinstance(draft, dict):
                continue
            slug = str(draft.get("slug") or os.path.splitext(os.path.basename(path))[0]).strip().lower()
            if not SAFE_SLUG_RE.match(slug) or slug in seen_slugs:
                continue
            if float(draft.get("qa_score") or 0) < 85:
                continue
            title = str(draft.get("title") or slug.replace("-", " ").title()).strip()
            body = str(draft.get("markdown_body") or "")
            tool_slugs = []
            if draft.get("related_tool_slug"):
                tool_slugs.append(str(draft["related_tool_slug"]).strip())
            for ts in re.findall(r"/tools/([a-z0-9-]+)", body):
                if ts not in tool_slugs:
                    tool_slugs.append(ts)
            records.append(
                {
                    "slug": slug,
                    "title": title,
                    "tool_slugs": tool_slugs,
                    "primary_tool": tool_slugs[0] if tool_slugs else None,
                    "static_hero": draft.get("cover_image"),
                    "source": "editorial_draft",
                }
            )
            seen_slugs.add(slug)
        except Exception as e:
            print(f"[WARN] Skipping unreadable draft {path}: {e}")

    return records


def fetch_published_youtube_map() -> dict[str, tuple[str, str | None]]:
    """
    Fetches published YouTube videos from Supabase ugc_video_queue keyed by tool_slug.
    Returns {tool_slug: (yt_url, created_at_iso)}.
    """
    if not (SUPABASE_URL and SUPABASE_KEY):
        return {}
    try:
        hdrs = {"apikey": SUPABASE_KEY}
        if not (SUPABASE_KEY.startswith("sb_secret_") or SUPABASE_KEY.startswith("sb_publishable_")):
            hdrs["Authorization"] = f"Bearer {SUPABASE_KEY}"
        r = requests.get(
            f"{SUPABASE_URL}/rest/v1/ugc_video_queue"
            "?yt_url=not.is.null&status=neq.failed&select=tool_slug,yt_url,created_at&order=created_at.desc&limit=250",
            headers=hdrs,
            timeout=15,
        )
        if not r.ok:
            return {}
        rows = r.json()
        if not isinstance(rows, list):
            return {}
        out: dict[str, tuple[str, str | None]] = {}
        for row in rows:
            ts = str(row.get("tool_slug") or "").strip().lower()
            yt = str(row.get("yt_url") or "").strip()
            if ts and yt and YT_ID_RE.search(yt) and ts not in out:
                out[ts] = (yt, row.get("created_at"))
        return out
    except Exception as e:
        print(f"[WARN] Could not fetch ugc_video_queue YouTube map: {e}")
        return {}


def match_video_for_record(
    rec: dict[str, Any],
    yt_map: dict[str, tuple[str, str | None]],
    primary_tool_override: str | None = None,
) -> tuple[str | None, dict[str, Any] | None]:
    """Matches ONLY the article's primary tool slug (never secondary footer cross-links)."""
    sidecar = _load_sidecar(str(rec.get("slug") or ""))
    tool_slugs = rec.get("tool_slugs") or []
    primary_tool = str(
        primary_tool_override
        or (sidecar or {}).get("relatedToolSlug")
        or (tool_slugs[0] if tool_slugs else "")
    ).strip()
    if not primary_tool or primary_tool not in yt_map:
        return None, None
    yt_url, created_iso = yt_map[primary_tool]
    payload = build_youtube_embed_payload(yt_url, upload_date_iso=created_iso)
    if payload:
        return primary_tool, payload
    return None, None


def _recompute_discover_score(sidecar: dict[str, Any]) -> int:
    score = 0
    hero = str(sidecar.get("heroImage") or "")
    src = str(sidecar.get("heroSource") or "")
    if hero:
        if src in ("in_house_custom", "in_house_ui", "in_house_runware"):
            score += 60
        elif src == "in_house_vector":
            score += 55
        elif hero.startswith("/blog/") and hero.endswith(".webp"):
            score += 45
        else:
            score += 20  # legacy /blog-images/*.png
    if sidecar.get("infographicImage"):
        score += 15
    if sidecar.get("relatedToolSlug"):
        score += 15
    ve = sidecar.get("videoEmbed")
    if isinstance(ve, dict) and ve.get("videoId"):
        score += 10
    return min(100, score)


def run_sync_videos(records: list[dict[str, Any]], yt_map: dict[str, tuple[str, str | None]], dry_run: bool) -> int:
    if not yt_map:
        print("[SYNC-VIDEOS] No published YouTube videos found in Supabase ugc_video_queue (or credentials unset).")
        return 0

    synced = 0
    for rec in records:
        slug = rec["slug"]
        sidecar = _load_sidecar(slug)
        existing_vid = (sidecar or {}).get("videoEmbed") or {}
        if isinstance(existing_vid, dict) and existing_vid.get("videoId"):
            continue

        matched_tool, matched = match_video_for_record(rec, yt_map)
        if not matched:
            continue

        if dry_run:
            print(f"  [DRY-RUN] Would attach {matched['orientation']} video {matched['videoId']} to /blog/{slug}")
            synced += 1
            continue

        if sidecar is None:
            static_hero = rec.get("static_hero")
            sidecar = {
                "slug": slug,
                "heroImage": static_hero or None,
                "heroAlt": f"{rec['title']} — PursTech visual guide",
                "heroSource": (
                    "legacy"
                    if (not static_hero or str(static_hero).startswith("/blog-images/"))
                    else "pixabay"
                ),
                "relatedToolSlug": matched_tool or rec.get("primary_tool"),
            }

        sidecar["videoEmbed"] = matched
        sidecar["discoverScore"] = _recompute_discover_score(sidecar)
        sidecar["updatedISO"] = dt.datetime.now(dt.timezone.utc).isoformat()
        _save_sidecar(slug, sidecar)
        mark_video_request_published(matched_tool, matched.get("ytUrl"))
        synced += 1
        print(f"  [SYNC-OK] {slug} <- {matched['ytUrl']} ({matched['orientation']}) | Discover={sidecar['discoverScore']}/100")

    print(f"[SYNC-VIDEOS] Attached verified YouTube embeds to {synced} blog sidecar(s).")
    return 0


def run_visual_backfill(
    records: list[dict[str, Any]],
    yt_map: dict[str, tuple[str, str | None]],
    mode: str,
    target_slug: str,
    limit: int,
    dry_run: bool,
) -> int:
    if mode == "single":
        if not SAFE_SLUG_RE.match(target_slug):
            print(f"[ERROR] Invalid slug for single mode: '{target_slug}'")
            return 1
        targets = [r for r in records if r["slug"] == target_slug]
        if not targets:
            print(f"[ERROR] Slug '{target_slug}' not found in app/blog/data.ts or approved editorial drafts.")
            return 1
    else:
        # Batch mode: prioritize legacy /blog-images/*.png first, then pixabay/no-sidecar posts
        pending: list[dict[str, Any]] = []
        for rec in records:
            sidecar = _load_sidecar(rec["slug"])
            if sidecar and sidecar.get("heroSource") in IN_HOUSE_SOURCES and sidecar.get("infographicImage"):
                continue
            pending.append(rec)

        pending.sort(key=lambda r: (0 if str(r.get("static_hero") or "").startswith("/blog-images/") else 1, r["slug"]))
        targets = pending[:limit]
        print(f"[BACKFILL] Total blogs: {len(records)} | Pending in-house upgrade: {len(pending)} | Processing batch: {len(targets)}")

    if not targets:
        print("[OK] All blogs are already upgraded with in-house Discover visuals + workflow infographics!")
        return 0

    # Track which tool UI screenshots are already claimed by other blogs to prevent duplicates
    used_ui_tools: set[str] = set()
    for p in glob.glob(os.path.join(MEDIA_DIR, "*.json")):
        try:
            with open(p, "r", encoding="utf-8") as f:
                sc = json.load(f)
            if isinstance(sc, dict) and sc.get("heroSource") == "in_house_ui":
                if sc.get("slug") not in {t["slug"] for t in targets}:
                    claimed = str(sc.get("capturedToolSlug") or sc.get("relatedToolSlug") or "").strip()
                    if claimed:
                        used_ui_tools.add(claimed)
        except Exception:
            pass

    upgraded = 0
    for rec in targets:
        slug = rec["slug"]
        title = rec["title"]
        tool_slug, hero_tool_slug = _select_unique_tool_for_hero(rec, used_ui_tools)
        existing = _load_sidecar(slug) or {}
        existing_video = existing.get("videoEmbed")
        if isinstance(existing_video, dict) and existing_video.get("videoId"):
            matched_tool, video_embed = tool_slug, existing_video
        else:
            matched_tool, video_embed = match_video_for_record(rec, yt_map, primary_tool_override=tool_slug)

        if dry_run:
            print(f"  [DRY-RUN] Would generate in-house bundle for /blog/{slug} (tool={tool_slug}, capture={hero_tool_slug or 'studio-fallback'}, video={'YES' if video_embed else 'NO'})")
            upgraded += 1
            continue

        steps = [
            f"Open PursTech's free {_format_tool_label(tool_slug)} tool directly in your browser.",
            "Load or paste your input locally — zero file uploads, zero watermarks, zero sign-up.",
            "Review the instant output and export your production-ready result in one click.",
        ]
        # Truthful updatedISO: only bump when upgrading from legacy/pixabay or attaching a new video
        was_in_house = existing.get("heroSource") in IN_HOUSE_SOURCES
        had_video = isinstance(existing_video, dict) and bool(existing_video.get("videoId"))
        should_bump_iso = (not was_in_house) or (bool(video_embed) and not had_video)

        sidecar_out = generate_blog_creative_bundle(
            slug=slug,
            title=title,
            topic_query=title,
            related_tool_slug=tool_slug,
            workflow_steps=steps,
            video_embed=video_embed,
            bump_updated_iso=should_bump_iso,
            capture_tool_slug=hero_tool_slug,
            skip_ui_capture=(hero_tool_slug is None),
        )
        if hero_tool_slug and sidecar_out.get("heroSource") == "in_house_ui":
            used_ui_tools.add(hero_tool_slug)
        # Preserve previous updatedISO monotonically so re-runs never move dateModified backwards
        if not should_bump_iso and existing.get("updatedISO") and not sidecar_out.get("updatedISO"):
            sidecar_out["updatedISO"] = existing["updatedISO"]
            _save_sidecar(slug, sidecar_out)
        if video_embed and video_embed.get("ytUrl"):
            mark_video_request_published(matched_tool, video_embed.get("ytUrl"))
        upgraded += 1

    print(f"[DONE] Upgraded {upgraded} blog(s) into atomic content/blog-media/<slug>.json sidecars.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="PursTech Discover Blog Media Backfill & Video Sync")
    parser.add_argument("--mode", default=os.environ.get("BACKFILL_MODE", "batch").strip() or "batch")
    parser.add_argument("--slug", default=os.environ.get("BACKFILL_SLUG", "").strip().lower())
    parser.add_argument("--limit", default=os.environ.get("BACKFILL_LIMIT", "5"))
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    mode = args.mode.strip().lower()
    if mode not in ("batch", "single", "sync_videos"):
        print(f"[ERROR] Unsupported mode '{mode}'. Use batch, single, or sync_videos.")
        return 1

    try:
        limit = max(1, min(10, int(str(args.limit or "5").strip())))
    except ValueError:
        limit = 5
    records = load_all_blog_records()
    yt_map = fetch_published_youtube_map()

    if mode == "sync_videos":
        return run_sync_videos(records, yt_map, dry_run=args.dry_run)

    return run_visual_backfill(
        records=records,
        yt_map=yt_map,
        mode=mode,
        target_slug=args.slug,
        limit=limit,
        dry_run=args.dry_run,
    )


if __name__ == "__main__":
    sys.exit(main())
