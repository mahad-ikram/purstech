#!/usr/bin/env python3
"""
PursTech 3-System Video Router v3 (Hardened)
Evaluates all 3 engines in priority order WITHOUT removing either existing engine:
  1. spotlight_v3 (Engine #3 — supports both 'short' 1x1 and 'long' 16x9 Drive bundles)
  2. cinema_v2    (Engine #2 — existing Cinema Director 1x1 renders)
  3. agency_v7    (Engine #1 — existing ugc_video_queue renders)
Enforces strict Drive folder ID validation and LinkedIn's 250 MB upload cap.
"""

from __future__ import annotations

import json
import os
import re
from typing import Any

import requests

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
LINKEDIN_MAX_VIDEO_BYTES = 250 * 1024 * 1024  # 250 MB official LinkedIn cap
_FOLDER_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{10,80}$")


def _sb_headers() -> dict[str, str]:
    return {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
        "Content-Type": "application/json",
    }


def extract_drive_folder_id(drive_url: str) -> str | None:
    m = re.search(r"/folders/([a-zA-Z0-9_-]{10,80})", drive_url or "")
    if not m:
        return None
    fid = m.group(1)
    return fid if _FOLDER_ID_RE.fullmatch(fid) else None


def find_mp4_in_drive_folder(
    access_token: str,
    folder_id: str,
    prefer_ratio: str = "1x1",
    max_bytes: int = LINKEDIN_MAX_VIDEO_BYTES,
) -> dict[str, Any] | None:
    """Finds the best MP4 inside a Spotlight v3 / Cinema v2 Drive folder under max_bytes."""
    if not _FOLDER_ID_RE.fullmatch(folder_id or ""):
        return None
    q = f"'{folder_id}' in parents and mimeType = 'video/mp4' and trashed = false"
    r = requests.get(
        "https://www.googleapis.com/drive/v3/files",
        headers={"Authorization": f"Bearer {access_token}"},
        params={
            "q": q,
            "fields": "files(id,name,size,webViewLink)",
            "pageSize": 20,
            "supportsAllDrives": "true",
            "includeItemsFromAllDrives": "true",
        },
        timeout=30,
    )
    if not r.ok:
        return None
    files = [
        f for f in (r.json().get("files") or [])
        if int(f.get("size") or 0) <= max_bytes
    ]
    if not files:
        return None

    for f in files:
        if prefer_ratio.lower() in (f.get("name") or "").lower():
            return f
    return files[0]


def resolve_next_linkedin_video(
    format_override: str = "",
    engine_override: str = "auto",
    posted_slugs: set[str] | None = None,
) -> dict[str, Any] | None:
    if not (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY):
        return None

    skip = posted_slugs or set()
    want_long = format_override == "long_video"
    order = (
        [engine_override]
        if engine_override in ("spotlight_v3", "cinema_v2", "agency_v7")
        else (["spotlight_v3"] if want_long else ["spotlight_v3", "cinema_v2", "agency_v7"])
    )

    for engine in order:
        if engine == "spotlight_v3":
            fmt_filter = "&video_format=eq.long" if want_long else ""
            url = (
                f"{SUPABASE_URL}/rest/v1/cinema_storyboards"
                f"?status=eq.rendered&linkedin_template=eq.spotlight_v3"
                f"&drive_url=not.is.null{fmt_filter}&order=created_at.desc&limit=15"
            )
            r = requests.get(url, headers=_sb_headers(), timeout=20)
            if r.ok and r.json():
                for row in r.json():
                    slug = row.get("tool_slug", "")
                    if not slug or slug in skip:
                        continue
                    vfmt = row.get("video_format") or "short"
                    copy_kit = {}
                    raw_ck = row.get("copy_kit_json")
                    if raw_ck:
                        try:
                            copy_kit = json.loads(raw_ck) if isinstance(raw_ck, str) else raw_ck
                        except Exception:
                            copy_kit = {}
                    return {
                        "engine": "spotlight_v3",
                        "video_format": vfmt,
                        "prefer_ratio": "16x9" if vfmt == "long" else "1x1",
                        "row": row,
                        "copy_kit": copy_kit,
                    }

        elif engine == "cinema_v2" and not want_long:
            url = (
                f"{SUPABASE_URL}/rest/v1/cinema_storyboards"
                f"?status=eq.rendered&linkedin_template=eq.cinema_v2"
                f"&drive_url=not.is.null&order=created_at.desc&limit=15"
            )
            r = requests.get(url, headers=_sb_headers(), timeout=20)
            if r.ok and r.json():
                for row in r.json():
                    slug = row.get("tool_slug", "")
                    if slug and slug not in skip:
                        return {
                            "engine": "cinema_v2",
                            "video_format": "short",
                            "prefer_ratio": "1x1",
                            "row": row,
                            "copy_kit": {},
                        }

        elif engine == "agency_v7" and not want_long:
            url = (
                f"{SUPABASE_URL}/rest/v1/ugc_video_queue"
                f"?status=in.(qa_passed,published)&order=created_at.desc&limit=15"
            )
            r = requests.get(url, headers=_sb_headers(), timeout=20)
            if r.ok and r.json():
                for row in r.json():
                    slug = row.get("tool_slug", "")
                    if slug and slug not in skip and (row.get("supabase_staging_url") or row.get("drive_url")):
                        return {
                            "engine": "agency_v7",
                            "video_format": "short",
                            "prefer_ratio": "9x16",
                            "row": row,
                            "copy_kit": {},
                        }

    return None
