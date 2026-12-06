#!/usr/bin/env python3
"""
PursTech OS — One-Click Google Discover 1280x720 (16:9) Hero Image Backfill
- Scans app/blog/data.ts for every blog post missing `heroImage`
- Fetches a unique, clean, native-HD (>=1280x720) Pixabay photo per post (zero text clutter, zero duplicate IDs)
- Center-crops and self-hosts as 1280x720 WebP under public/blog/<slug>.webp (zero hotlinking)
- Injects `heroImage` and `heroAlt` cleanly into app/blog/data.ts
- Zero paid APIs ($0.00/mo — uses existing PIXABAY_API_KEY secret).
"""

from __future__ import annotations

import io
import os
import re
import sys
import time
from typing import Any


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLOG_DATA_PATH = os.path.join(ROOT, "app", "blog", "data.ts")
PIXABAY_API_KEY = os.environ.get("PIXABAY_API_KEY", "").strip()

# Curated clean-visual Pixabay queries (zero text clutter, high-contrast photography)
CURATED_QUERIES: dict[str, list[str]] = {
    "best-free-css-gradient-and-glassmorphism-generators": ["abstract purple gradient", "colorful geometric glass"],
    "best-free-cron-expression-generators": ["server room technology", "digital clock workspace"],
    "best-free-json-csv-yaml-xml-converters": ["code monitor screen", "software developer desk"],
    "best-free-typing-speed-tests-for-developers": ["mechanical keyboard desk", "typing laptop hands"],
    "youtube-thumbnail-size-and-ctr-guide": ["video editing studio", "camera creator desk"],
    "how-to-check-and-remove-photo-exif-gps-data": ["dslr camera lens", "photographer camera closeup"],
    "best-free-freelance-invoice-generators": ["freelancer laptop coffee", "accounting finance desk"],
    "how-to-decode-and-verify-jwt-safely": ["cybersecurity lock screen", "digital security code"],
    "schema-markup-and-serp-ctr-guide": ["analytics dashboard laptop", "search marketing workspace"],
    "best-free-online-pdf-signers": ["signing contract pen", "business document desk"],
    "best-free-passport-photo-makers": ["passport travel document", "studio portrait camera"],
    "how-to-compress-image-to-exact-kb": ["photo editing monitor", "digital photography workspace"],
    "best-free-synthid-and-c2pa-removers": ["artificial intelligence digital art", "futuristic abstract technology"],
    "how-to-fix-google-adsense-low-value-content": ["blogger writing laptop", "website analytics screen"],
    "best-free-ai-image-upscalers": ["high resolution landscape mountain", "macro photography sharp detail"],
    "best-free-ai-photo-colorizers": ["vintage retro camera", "historic architecture photography"],
    "best-free-background-removers": ["studio photography backdrop", "product photography lighting"],
}


def fetch_unique_pixabay_16x9(queries: list[str], used_ids: set[int], out_path: str) -> bool:
    """Downloads a unique native-HD Pixabay photo and saves center-cropped 1280x720 WebP."""
    import requests
    from PIL import Image
    if not PIXABAY_API_KEY:
        print("[ERROR] PIXABAY_API_KEY is not set.")
        return False

    for q in queries + ["modern technology workspace", "minimalist office desk"]:
        try:
            r = requests.get(
                "https://pixabay.com/api/",
                params={
                    "key": PIXABAY_API_KEY,
                    "q": q[:80],
                    "image_type": "photo",
                    "orientation": "horizontal",
                    "min_width": 1280,
                    "min_height": 720,
                    "safesearch": "true",
                    "per_page": 15,
                },
                timeout=20,
            )
            if not r.ok:
                print(f"[WARN] Pixabay HTTP {r.status_code} for '{q}'")
                continue
            hits: list[dict[str, Any]] = r.json().get("hits", [])
            for h in hits:
                pid = int(h.get("id", 0))
                if pid in used_ids:
                    continue
                img_url = h.get("largeImageURL") or h.get("webformatURL")
                if not img_url:
                    continue
                ir = requests.get(img_url, timeout=25)
                if not ir.ok:
                    continue
                im = Image.open(io.BytesIO(ir.content)).convert("RGB")
                if im.width < 800:
                    continue
                # Center-crop cleanly to exact 1280x720 (16:9 Google Discover spec)
                tw, th = 1280, 720
                scale = max(tw / im.width, th / im.height)
                im = im.resize((int(round(im.width * scale)), int(round(im.height * scale))), Image.Resampling.LANCZOS)
                x0 = max(0, (im.width - tw) // 2)
                y0 = max(0, (im.height - th) // 2)
                im = im.crop((x0, y0, x0 + tw, y0 + th))
                os.makedirs(os.path.dirname(out_path), exist_ok=True)
                im.save(out_path, "WEBP", quality=84, method=6)
                used_ids.add(pid)
                return True
        except Exception as e:
            print(f"[WARN] Pixabay fetch error for '{q}': {e}")
    return False


def _find_content_field(bd_text: str, start: int) -> int:
    """Finds the exact top-level `    content: `` property line (never matches 'content:' inside prose/FAQs)."""
    cm = re.search(r"^[ \t]+content\s*:\s*`", bd_text[start:], flags=re.M)
    return (start + cm.start()) if cm else -1


def inject_hero_into_blog_data(bd_text: str, slug: str, hero_path: str, hero_alt: str) -> str:
    """Safely injects heroImage and heroAlt right before the exact `content: `` property."""
    m = re.search(rf'"{re.escape(slug)}"\s*:\s*\{{', bd_text)
    if not m:
        return bd_text
    start = m.start()
    line_start = _find_content_field(bd_text, start)
    if line_start == -1:
        return bd_text
    header = bd_text[start:line_start]
    if "heroImage:" in header:
        return bd_text

    safe_alt = re.sub(r"[\r\n]+", " ", hero_alt).replace("\\", "\\\\").replace('"', '\\"').strip()
    insertion = f'    heroImage: "{hero_path}",\n    heroAlt: "{safe_alt}",\n'
    return bd_text[:line_start] + insertion + bd_text[line_start:]


def main() -> int:
    dry_run = "--dry-run" in sys.argv
    bd = open(BLOG_DATA_PATH, encoding="utf-8").read()
    slugs = re.findall(r'^\s*"([a-z0-9-]+)":\s*\{\s*\n\s*title:', bd, re.M)

    missing: list[tuple[str, str]] = []
    for slug in slugs:
        m = re.search(rf'"{re.escape(slug)}"\s*:\s*\{{', bd)
        if not m:
            continue
        c_pos = _find_content_field(bd, m.start())
        if c_pos == -1:
            continue
        hdr = bd[m.start():c_pos]
        if "heroImage:" not in hdr:
            tm = re.search(r'title\s*:\s*"([^"]+)"', hdr)
            title = tm.group(1) if tm else slug.replace("-", " ").title()
            missing.append((slug, title))

    print(f"[DISCOVER-BACKFILL] Total blogs: {len(slugs)} | Missing heroImage: {len(missing)}")
    if not missing:
        print("[OK] All blogs already have Discover heroImage!")
        return 0
    if not dry_run and not PIXABAY_API_KEY:
        print("[ERROR] PIXABAY_API_KEY secret is missing.")
        return 1

    used_ids: set[int] = set()
    updated_count = 0

    for slug, title in missing:
        rel_img = f"/blog/{slug}.webp"
        abs_img = os.path.join(ROOT, "public", "blog", f"{slug}.webp")
        queries = CURATED_QUERIES.get(slug, [" ".join(slug.replace("best-free-", "").split("-")[:3])])

        if dry_run:
            bd = inject_hero_into_blog_data(bd, slug, rel_img, title)
            updated_count += 1
            print(f"  [DRY-RUN] Would backfill {slug} -> {rel_img} (queries={queries})")
            continue

        if os.path.exists(abs_img):
            ok = True
        else:
            ok = fetch_unique_pixabay_16x9(queries, used_ids, abs_img)
            time.sleep(0.35)

        if ok:
            bd = inject_hero_into_blog_data(bd, slug, rel_img, title)
            updated_count += 1
            print(f"  [OK] {slug} -> {rel_img}")
        else:
            print(f"  [WARN] Could not fetch image for {slug}")

    if not dry_run and updated_count > 0:
        with open(BLOG_DATA_PATH, "w", encoding="utf-8") as f:
            f.write(bd)
        print(f"[DONE] Backfilled {updated_count}/{len(missing)} blogs with 1280x720 (16:9) Discover WebP hero images.")
    elif dry_run:
        assert bd.count("{") == bd.count("}"), "Unbalanced braces after dry-run injection!"
        print(f"[DRY-RUN PASS] Simulated {updated_count} injections cleanly with balanced braces.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
