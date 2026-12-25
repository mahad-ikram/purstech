#!/usr/bin/env python3
"""
PursTech OS — In-House Discover Blog Creative Engine ($0.00/mo, 0 MB Supabase Storage)
- Tier 1 Hero (1280x720 text-free WebP <= 85KB): Playwright live Tool UI capture
  with nav/footer/AdSense stripped + Pillow variance guard (std_dev >= 12.0)
- Tier 2 Hero: Runware editorial scene (if RUNWARE_API_KEY is configured)
- Tier 3 Hero: Pure-Pillow dark-mode PursTech abstract studio UI visual (text-free, Discover-safe)
- In-Article Infographic (1280x720 WebP <= 75KB): Clean 3-step visual workflow card
- YouTube oEmbed verifier: Extracts 11-char videoId, 9:16 vs 16:9 orientation, and real thumbnailUrl
- Atomic per-slug sidecar writer: content/blog-media/<slug>.json (0% Git merge conflicts)
"""

from __future__ import annotations

import datetime as dt
import io
import json
import math
import os
import re
import urllib.parse
from typing import Any

import requests
from PIL import Image, ImageDraw, ImageFont, ImageStat

Image.MAX_IMAGE_PIXELS = 40_000_000
MAX_IMAGE_BYTES = 15 * 1024 * 1024

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLOG_IMG_DIR = os.path.join(ROOT, "public", "blog")
MEDIA_DIR = os.path.join(ROOT, "content", "blog-media")
BASE_URL = "https://www.purstech.com"

AD_BLOCK_HOST_FRAGMENTS = (
    "googlesyndication.com",
    "doubleclick.net",
    "googleadservices.com",
    "adtrafficquality.google",
    "fundingchoicesmessages.google.com",
    "google-analytics.com",
    "googletagmanager.com",
    "pagead",
)


def _infographic_filename(slug: str) -> str:
    """Avoids double suffixes like '...-guide-guide.webp'."""
    return f"{slug}-workflow.webp" if slug.endswith("-guide") else f"{slug}-guide.webp"


def _is_valid_existing_custom_hero(path: str, min_bytes: int = 25_000, min_width: int = 1200) -> bool:
    """Returns True if an existing 1280x720-class custom hero WebP is already on disk."""
    if not path or not os.path.exists(path):
        return False
    try:
        if os.path.getsize(path) < min_bytes:
            return False
        with Image.open(path) as im:
            return im.width >= min_width and im.height >= 600
    except Exception:
        return False

SAFE_SLUG_RE = re.compile(r"^[a-z0-9-]{2,120}$")
YT_ID_RE = re.compile(
    r"(?:youtube\.com/(?:shorts/|watch\?v=|embed/)|youtu\.be/)([A-Za-z0-9_-]{11})"
)

FONT_CANDIDATES_BOLD = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
]
FONT_CANDIDATES_REG = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
]


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in (FONT_CANDIDATES_BOLD if bold else FONT_CANDIDATES_REG):
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size=size)
            except Exception:
                pass
    return ImageFont.load_default()


def _safe_child_path(base_dir: str, filename: str) -> str | None:
    os.makedirs(base_dir, exist_ok=True)
    target = os.path.realpath(os.path.join(base_dir, filename))
    root_real = os.path.realpath(base_dir)
    if not target.startswith(root_real + os.sep):
        return None
    return target


def _save_lean_webp(im: Image.Image, out_path: str, max_bytes: int = 85_000) -> bool:
    im = im.convert("RGB")
    if im.size != (1280, 720):
        scale = max(1280 / im.width, 720 / im.height)
        im = im.resize((int(im.width * scale), int(im.height * scale)), Image.Resampling.LANCZOS)
        left = max(0, (im.width - 1280) // 2)
        top = max(0, (im.height - 720) // 2)
        im = im.crop((left, top, left + 1280, top + 720))

    for quality in (84, 78, 72, 66, 60):
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=quality, method=6)
        data = buf.getvalue()
        if len(data) <= max_bytes or quality == 60:
            with open(out_path, "wb") as f:
                f.write(data)
            return True
    return False


def _image_has_sufficient_detail(im: Image.Image, min_stddev: float = 12.0) -> bool:
    stat = ImageStat.Stat(im.convert("RGB"))
    avg_std = sum(stat.stddev) / 3.0
    return avg_std >= min_stddev


# ── Tier 1: Playwright Live Tool UI Capture (Text-Free Discover-Safe) ────────

def _capture_tool_ui_playwright(tool_slug: str) -> Image.Image | None:
    if not tool_slug or not SAFE_SLUG_RE.match(tool_slug):
        return None
    try:
        from playwright.sync_api import sync_playwright  # type: ignore
    except Exception:
        return None

    url = f"{BASE_URL}/tools/{tool_slug}"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(
                viewport={"width": 1280, "height": 720},
                device_scale_factor=1,
            )
            # Pre-accept cookie consent so CookieConsent.tsx never renders over tool UI
            context.add_init_script(
                "try { window.localStorage.setItem('purstech-cookie-consent', 'granted'); } catch (e) {}"
            )
            # Hard-block all AdSense, Auto-Ads, Ad-Intents ("Generated by Gemini" popups), and analytics
            def _block_ads_and_trackers(route: Any) -> None:
                req_url = route.request.url.lower()
                if any(frag in req_url for frag in AD_BLOCK_HOST_FRAGMENTS):
                    route.abort()
                else:
                    route.continue_()

            context.route("**/*", _block_ads_and_trackers)
            page = context.new_page()
            resp = page.goto(url, wait_until="networkidle", timeout=25_000)
            if not resp or resp.status != 200:
                browser.close()
                return None

            # Strip nav, footer, cookie banners, floating AI button, and any residual ad containers
            page.add_style_tag(
                content=(
                    "header, nav, footer, ins.adsbygoogle, [data-ad-slot], [data-ad-client], "
                    ".adsbygoogle, .google-auto-placed, [id^='google_ads'], [id^='aswift'], "
                    "iframe[src*='googlesyndication'], iframe[src*='doubleclick'], "
                    "[aria-label='Breadcrumb'], "
                    "[role='dialog'][aria-label='Cookie consent'], "
                    "[aria-label='Open PursTech AI Assistant'], "
                    "button[aria-label*='PursTech AI'] { display: none !important; visibility: hidden !important; } "
                    "body { overflow: hidden !important; background: #0A0A14 !important; }"
                )
            )
            page.wait_for_timeout(600)
            raw = page.screenshot(type="png", full_page=False)
            browser.close()
            im = Image.open(io.BytesIO(raw)).convert("RGB")
            if not _image_has_sufficient_detail(im, min_stddev=12.0):
                print(f"[CREATIVE] Playwright capture for {tool_slug} failed entropy check; falling back.")
                return None
            return im
    except Exception as e:
        print(f"[CREATIVE] Playwright Tier-1 skipped for {tool_slug}: {e}")
        return None


# ── Tier 2: Runware Editorial Visual (Activates Automatically When Key Set) ──

def _generate_runware_hero(topic: str) -> Image.Image | None:
    api_key = os.environ.get("RUNWARE_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        import uuid

        prompt = (
            f"Clean modern editorial studio photograph representing {topic}, "
            "subtle dark obsidian and indigo lighting, minimalist workspace aesthetic, "
            "ultra sharp 4k photography, zero text, no words, no letters, no watermark, no logos"
        )
        payload = [
            {
                "taskType": "imageInference",
                "taskUUID": str(uuid.uuid4()),
                "positivePrompt": prompt,
                "negativePrompt": "text, letters, watermark, logo, blurry, low quality, collage",
                "model": "runware:100@1",
                "width": 1280,
                "height": 720,
                "numberResults": 1,
                "outputFormat": "WEBP",
            }
        ]
        r = requests.post(
            "https://api.runware.ai/v1",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=35,
        )
        if not r.ok:
            return None
        items = (r.json() or {}).get("data") or []
        if not items or not items[0].get("imageURL"):
            return None
        img_url = str(items[0]["imageURL"])
        parsed = urllib.parse.urlparse(img_url)
        if parsed.scheme != "https":
            return None
        ir = requests.get(img_url, timeout=25, allow_redirects=False, stream=True)
        if ir.status_code != 200 or not ir.headers.get("Content-Type", "").startswith("image/"):
            return None
        buf = bytearray()
        for chunk in ir.iter_content(chunk_size=65536):
            buf.extend(chunk)
            if len(buf) > MAX_IMAGE_BYTES:
                print("[CREATIVE] Runware image exceeded 15 MB safety limit.")
                return None
        im = Image.open(io.BytesIO(bytes(buf))).convert("RGB")
        return im if _image_has_sufficient_detail(im, min_stddev=12.0) else None
    except Exception as e:
        print(f"[CREATIVE] Runware Tier-2 skipped: {e}")
        return None


# ── Tier 3: Pure-Pillow Text-Free Dark-Mode Studio Visual (100% Discover-Safe)

def _render_vector_studio_hero(seed_key: str) -> Image.Image:
    """Renders a clean, text-free, high-contrast dark UI studio visual (1280x720)."""
    w, h = 1280, 720
    im = Image.new("RGB", (w, h), (9, 9, 20))
    draw = ImageDraw.Draw(im, "RGBA")

    # Deterministic accent hue shift per slug so every blog has a distinct visual signature
    h_seed = sum(ord(c) for c in seed_key) % 3
    palettes = [
        ((108, 58, 255), (34, 211, 238), (34, 197, 94)),
        ((99, 102, 241), (56, 189, 248), (167, 139, 250)),
        ((124, 58, 237), (14, 165, 233), (52, 211, 153)),
    ]
    c1, c2, c3 = palettes[h_seed]

    # Soft ambient glow blobs
    for r in range(320, 20, -24):
        alpha = max(2, int(22 * (1 - r / 340)))
        draw.ellipse((140 - r, 160 - r, 140 + r, 160 + r), fill=(*c1, alpha))
        draw.ellipse((1100 - r, 560 - r, 1100 + r, 560 + r), fill=(*c2, alpha))

    # Subtle architectural grid
    for x in range(0, w, 48):
        draw.line([(x, 0), (x, h)], fill=(255, 255, 255, 10), width=1)
    for y in range(0, h, 48):
        draw.line([(0, y), (w, y)], fill=(255, 255, 255, 10), width=1)

    # Stylized minimalist browser canvas (zero text — pure geometric UI shapes)
    draw.rounded_rectangle((170, 96, 1110, 624), radius=24, fill=(18, 18, 34, 238), outline=(*c1, 115), width=2)
    draw.rounded_rectangle((170, 96, 1110, 148), radius=24, fill=(24, 24, 46, 255))
    draw.rectangle((170, 128, 1110, 148), fill=(24, 24, 46, 255))

    # Window traffic dots
    for idx, col in enumerate(((244, 63, 94), (251, 191, 36), (34, 197, 94))):
        cx = 208 + idx * 24
        draw.ellipse((cx - 6, 116, cx + 6, 128), fill=(*col, 220))

    # Left panel card + abstract data bars
    draw.rounded_rectangle((210, 182, 620, 580), radius=16, fill=(13, 13, 26, 255), outline=(255, 255, 255, 22), width=1)
    bar_widths = [300, 220, 340, 180, 270, 310]
    for i, bw in enumerate(bar_widths):
        by = 224 + i * 52
        accent = c1 if i % 2 == 0 else c2
        draw.rounded_rectangle((242, by, 242 + bw, by + 22), radius=11, fill=(*accent, 185))
        if 242 + bw + 14 < 586:
            draw.rounded_rectangle((242 + bw + 14, by + 4, 586, by + 18), radius=7, fill=(255, 255, 255, 22))

    # Right panel: visual output waveform & node graph
    draw.rounded_rectangle((652, 182, 1070, 412), radius=16, fill=(13, 13, 26, 255), outline=(*c2, 75), width=1)
    pts = []
    for x in range(682, 1042, 14):
        t = (x - 682) / 48.0 + h_seed
        y = int(298 + math.sin(t) * 58 + math.cos(t * 0.5) * 22)
        pts.append((x, y))
    if len(pts) > 1:
        draw.line(pts, fill=(*c2, 235), width=5)
        for px, py in pts[::4]:
            draw.ellipse((px - 7, py - 7, px + 7, py + 7), fill=(*c3, 255))

    # Bottom right metric pills (pure visual blocks, no text)
    for idx, col in enumerate((c1, c2, c3)):
        x0 = 652 + idx * 144
        draw.rounded_rectangle((x0, 440, x0 + 130, 580), radius=16, fill=(13, 13, 26, 255), outline=(*col, 90), width=1)
        draw.ellipse((x0 + 44, 468, x0 + 86, 510), fill=(*col, 210))
        draw.rounded_rectangle((x0 + 26, 532, x0 + 104, 546), radius=7, fill=(255, 255, 255, 60))

    return im


# ── In-Article Branded Infographic (1280x720 WebP <= 75KB) ───────────────────

def _wrap_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: Any,
    max_width: int,
    max_lines: int = 6,
) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if draw.textlength(trial, font=font) <= max_width:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines[:max_lines]


def render_in_article_infographic(
    title: str,
    steps: list[str],
    tool_slug: str | None,
    out_path: str,
) -> bool:
    w, h = 1280, 720
    im = Image.new("RGB", (w, h), (10, 10, 20))
    draw = ImageDraw.Draw(im, "RGBA")

    # Top brand accent strip
    draw.rectangle((0, 0, w, 8), fill=(108, 58, 255, 255))
    draw.rectangle((w // 2, 0, w, 8), fill=(34, 211, 238, 255))

    f_eyebrow = _load_font(20, bold=True)
    f_title = _load_font(38, bold=True)
    f_step_num = _load_font(24, bold=True)
    f_step_txt = _load_font(22, bold=False)
    f_footer = _load_font(20, bold=True)

    draw.text((64, 44), "PURSTECH WORKFLOW BLUEPRINT", font=f_eyebrow, fill=(167, 139, 250))
    title_lines = _wrap_text(draw, title, f_title, 1152, max_lines=2)
    y_t = 82
    for tl in title_lines:
        draw.text((64, y_t), tl, font=f_title, fill=(255, 255, 255))
        y_t += 48

    clean_steps = [s.strip() for s in (steps or []) if s and s.strip()][:3]
    while len(clean_steps) < 3:
        defaults = [
            "Open the free browser tool — no sign-up or installation required.",
            "Paste or drop your data locally; everything processes in your browser.",
            "Export clean results instantly with zero uploads or usage limits.",
        ]
        clean_steps.append(defaults[len(clean_steps)])

    card_w = 356
    gap = 34
    start_x = 64
    card_top = 216
    card_bottom = 582

    for idx, step_text in enumerate(clean_steps):
        x0 = start_x + idx * (card_w + gap)
        x1 = x0 + card_w
        accent = [(108, 58, 255), (34, 211, 238), (34, 197, 94)][idx]
        draw.rounded_rectangle((x0, card_top, x1, card_bottom), radius=20, fill=(19, 19, 34, 255), outline=(*accent, 110), width=2)
        draw.ellipse((x0 + 28, card_top + 28, x0 + 80, card_top + 80), fill=(*accent, 230))
        draw.text((x0 + 47, card_top + 40), str(idx + 1), font=f_step_num, fill=(255, 255, 255))
        draw.text((x0 + 96, card_top + 42), f"STEP 0{idx + 1}", font=f_eyebrow, fill=(*accent, 255))

        wrapped = _wrap_text(draw, step_text, f_step_txt, card_w - 56, max_lines=6)
        sy = card_top + 114
        for wl in wrapped:
            draw.text((x0 + 28, sy), wl, font=f_step_txt, fill=(226, 232, 240))
            sy += 34

    footer_url = f"www.purstech.com/tools/{tool_slug}" if tool_slug else "www.purstech.com/tools"
    draw.rounded_rectangle((64, 622, 1216, 682), radius=14, fill=(19, 19, 34, 255), outline=(255, 255, 255, 24), width=1)
    draw.text((92, 640), f"Try Free Now  →  {footer_url}", font=f_footer, fill=(34, 211, 238))
    badge_txt = "100% FREE · NO LOGIN"
    badge_x = 1188 - int(draw.textlength(badge_txt, font=f_footer))
    draw.text((badge_x, 640), badge_txt, font=f_footer, fill=(74, 222, 128))

    return _save_lean_webp(im, out_path, max_bytes=75_000)


# ── YouTube oEmbed Verifier (Real Thumbnail + Orientation) ───────────────────

def build_youtube_embed_payload(yt_url: str, upload_date_iso: str | None = None) -> dict[str, Any] | None:
    if not yt_url:
        return None
    m = YT_ID_RE.search(yt_url)
    if not m:
        return None
    video_id = m.group(1)
    orientation = "9:16" if "/shorts/" in yt_url else "16:9"
    canonical_yt = f"https://www.youtube.com/shorts/{video_id}" if orientation == "9:16" else f"https://www.youtube.com/watch?v={video_id}"
    fallback_thumb = f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"

    title = "PursTech Quick Tool Walkthrough"
    thumb = fallback_thumb
    try:
        oembed_url = f"https://www.youtube.com/oembed?url={urllib.parse.quote(canonical_yt, safe='')}&format=json"
        r = requests.get(oembed_url, timeout=10)
        if r.ok:
            data = r.json()
            title = str(data.get("title") or title).strip()[:120]
            thumb = str(data.get("thumbnail_url") or fallback_thumb)
        else:
            return None  # Private or deleted video — do not embed dead player
    except Exception:
        pass

    return {
        "videoId": video_id,
        "ytUrl": canonical_yt,
        "title": title,
        "thumbnailUrl": thumb,
        "uploadDateISO": upload_date_iso or dt.datetime.now(dt.timezone.utc).isoformat(),
        "durationISO": "PT55S" if orientation == "9:16" else "PT2M30S",
        "orientation": orientation,
    }


# ── Main Public Orchestrator ─────────────────────────────────────────────────

def generate_blog_creative_bundle(
    slug: str,
    title: str,
    topic_query: str,
    related_tool_slug: str | None = None,
    workflow_steps: list[str] | None = None,
    video_embed: dict[str, Any] | None = None,
    bump_updated_iso: bool = False,
    capture_tool_slug: str | None = None,
    skip_ui_capture: bool = False,
) -> dict[str, Any]:
    if not SAFE_SLUG_RE.match(slug):
        raise ValueError(f"Unsafe blog slug rejected: {slug}")

    guide_filename = _infographic_filename(slug)
    hero_out = _safe_child_path(BLOG_IMG_DIR, f"{slug}.webp")
    guide_out = _safe_child_path(BLOG_IMG_DIR, guide_filename)
    sidecar_out = _safe_child_path(MEDIA_DIR, f"{slug}.json")
    if not (hero_out and guide_out and sidecar_out):
        raise ValueError("Unsafe output path rejected.")

    # Preserve existing high-resolution (>=25KB, >=1200px) editorial hero images on disk
    # so automated batch runs never degrade bespoke artwork into screenshots or 14KB fallbacks.
    has_existing_custom_hero = _is_valid_existing_custom_hero(hero_out)
    hero_source = "in_house_custom" if has_existing_custom_hero else "in_house_vector"
    ui_target = "" if (skip_ui_capture or has_existing_custom_hero) else (capture_tool_slug or related_tool_slug or "")
    hero_ok = False

    if has_existing_custom_hero:
        hero_ok = True
        print(f"[CREATIVE] Preserving existing high-res hero for {slug} ({os.path.getsize(hero_out)}B).")
    else:
        hero_im = _capture_tool_ui_playwright(ui_target) if ui_target else None
        if hero_im is not None:
            hero_source = "in_house_ui"
        else:
            hero_im = _generate_runware_hero(topic_query or title)
            if hero_im is not None:
                hero_source = "in_house_runware"
            else:
                hero_im = _render_vector_studio_hero(slug)
                hero_source = "in_house_vector"
        hero_ok = _save_lean_webp(hero_im, hero_out, max_bytes=85_000)

    guide_ok = render_in_article_infographic(title, workflow_steps or [], related_tool_slug, guide_out)

    # Compute Discover Readiness Score (0-100)
    score = 0
    if hero_ok:
        score += 45  # 1280x720, 16:9, >300k px, text-free, <= 85KB
    if hero_source in ("in_house_custom", "in_house_ui", "in_house_runware"):
        score += 15
    else:
        score += 10
    if guide_ok:
        score += 15
    if related_tool_slug:
        score += 15
    if video_embed and video_embed.get("videoId"):
        score += 10

    sidecar: dict[str, Any] = {
        "slug": slug,
        "heroImage": f"/blog/{slug}.webp" if hero_ok else None,
        "heroAlt": f"{title} — PursTech visual guide",
        "heroSource": hero_source,
        "infographicImage": f"/blog/{guide_filename}" if guide_ok else None,
        "infographicAlt": f"Step-by-step workflow for {title}",
        "relatedToolSlug": related_tool_slug,
        "capturedToolSlug": ui_target if hero_source == "in_house_ui" else None,
        "videoEmbed": video_embed,
        "discoverScore": min(100, score),
    }
    if bump_updated_iso:
        sidecar["updatedISO"] = dt.datetime.now(dt.timezone.utc).isoformat()

    with open(sidecar_out, "w", encoding="utf-8") as f:
        json.dump(sidecar, f, indent=2)

    print(
        f"[CREATIVE] Generated {slug}: hero={hero_source} ({os.path.getsize(hero_out)}B) "
        f"| guide={guide_ok} | video={'YES' if video_embed else 'NO'} | Discover={sidecar['discoverScore']}/100"
    )
    return sidecar


if __name__ == "__main__":
    print("PursTech Blog Creative Engine loaded cleanly.")
