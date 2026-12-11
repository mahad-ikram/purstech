#!/usr/bin/env python3
"""
PursTech LinkedIn Publisher & Analytics Client (Hardened v3 — 2026 REST API v202611)
- Supports Company Page publishing (urn:li:organization:122374405):
    * 6-Slide PDF Carousels (Documents API + AVAILABLE readiness poll -> Posts API)
    * Single-Image 1080x1080 PNG Cards (Images API -> Posts API)
    * Direct-Pitch MP4 Videos (Videos API chunked upload + AVAILABLE poll -> Posts API)
    * Automated First-Comment CTA (Social Actions Comments API with post-publish delay & retry)
    * Share Statistics Analytics Sync (RestLi 2.0 List(...) array syntax)
    * Token Health Metadata (returns exact refresh_token_expires_in / refresh_token_expires_at)
- Google Drive helpers:
    * Archive ready-to-post packs to 5 TB Drive (PursTech_LinkedIn_Queue/)
    * Download queued MP4 videos from HTTPS staging URL (250 MB cap) or authenticated Drive URL
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import secrets
import time
import urllib.parse
from typing import Any

import requests

LINKEDIN_API_BASE = "https://api.linkedin.com"
LINKEDIN_VERSION = os.environ.get("LINKEDIN_API_VERSION", "202611")
DEFAULT_ORG_URN = os.environ.get("LINKEDIN_ORG_URN", "urn:li:organization:122374405")
MAX_VIDEO_BYTES = 250 * 1024 * 1024  # 250 MB safety cap


def _is_https_url(url: str) -> bool:
    try:
        p = urllib.parse.urlparse(str(url or ""))
        return p.scheme == "https" and bool(p.hostname) and "@" not in (p.netloc or "")
    except Exception:
        return False


def _is_linkedin_upload_url(url: str) -> bool:
    """Ensures LinkedIn Bearer token is only sent to official LinkedIn/AWS upload hosts over HTTPS."""
    if not _is_https_url(url):
        return False
    host = (urllib.parse.urlparse(url).hostname or "").lower()
    return (
        host == "linkedin.com"
        or host.endswith(".linkedin.com")
        or host.endswith(".licdn.com")
        or host.endswith(".amazonaws.com")
    )


def _is_allowed_staging_url(url: str) -> bool:
    """Restricts staging video downloads to HTTPS Supabase or Google Drive/Storage hosts."""
    if not _is_https_url(url):
        return False
    host = (urllib.parse.urlparse(url).hostname or "").lower()
    sb_host = (urllib.parse.urlparse(os.environ.get("SUPABASE_URL", "")).hostname or "").lower()
    return (
        (sb_host and host == sb_host)
        or host.endswith(".supabase.co")
        or host.endswith(".googleapis.com")
        or host == "drive.google.com"
    )


def has_linkedin_credentials() -> bool:
    return bool(
        os.environ.get("LINKEDIN_CLIENT_ID")
        and os.environ.get("LINKEDIN_CLIENT_SECRET")
        and os.environ.get("LINKEDIN_REFRESH_TOKEN")
    )


def get_linkedin_token_bundle() -> dict[str, Any] | None:
    """
    Exchanges the 365-day refresh token for a fresh 60-day access token and returns
    token expiry metadata so /admin/linkedin can display a live renewal countdown.
    """
    cid = os.environ.get("LINKEDIN_CLIENT_ID", "").strip()
    sec = os.environ.get("LINKEDIN_CLIENT_SECRET", "").strip()
    ref = os.environ.get("LINKEDIN_REFRESH_TOKEN", "").strip()
    if not (cid and sec and ref):
        return None
    r = requests.post(
        "https://www.linkedin.com/oauth/v2/accessToken",
        data={
            "grant_type": "refresh_token",
            "refresh_token": ref,
            "client_id": cid,
            "client_secret": sec,
        },
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        timeout=25,
    )
    if not r.ok:
        err_code = ""
        try:
            err_code = str(r.json().get("error") or "")
        except Exception:
            pass
        raise RuntimeError(f"LinkedIn token refresh failed HTTP {r.status_code} ({err_code or 'unauthorized'})")
    data = r.json()
    now = dt.datetime.now(dt.timezone.utc)
    access_ttl = int(data.get("expires_in") or 0)
    refresh_ttl = int(data.get("refresh_token_expires_in") or 0)
    refresh_exp_at = (now + dt.timedelta(seconds=refresh_ttl)).isoformat() if refresh_ttl > 0 else None
    refresh_days_left = max(0, int(refresh_ttl // 86400)) if refresh_ttl > 0 else None
    return {
        "access_token": data.get("access_token"),
        "expires_in": access_ttl,
        "refresh_token_expires_in": refresh_ttl,
        "refresh_token_expires_at": refresh_exp_at,
        "refresh_token_days_left": refresh_days_left,
        "checked_at": now.isoformat(),
    }


def get_linkedin_access_token() -> str | None:
    """Backwards-compatible helper returning only the fresh access_token string."""
    bundle = get_linkedin_token_bundle()
    return bundle.get("access_token") if bundle else None


def _li_headers(token: str, json_body: bool = True) -> dict[str, str]:
    h = {
        "Authorization": f"Bearer {token}",
        "Linkedin-Version": LINKEDIN_VERSION,
        "X-Restli-Protocol-Version": "2.0.0",
    }
    if json_body:
        h["Content-Type"] = "application/json"
    return h


def upload_document_pdf(token: str, org_urn: str, pdf_path: str) -> str:
    """Uploads PDF via LinkedIn Documents API, polls until AVAILABLE, returns urn:li:document:{id}."""
    init_res = requests.post(
        f"{LINKEDIN_API_BASE}/rest/documents?action=initializeUpload",
        headers=_li_headers(token),
        json={"initializeUploadRequest": {"owner": org_urn}},
        timeout=30,
    )
    if not init_res.ok:
        raise RuntimeError(f"Documents initializeUpload HTTP {init_res.status_code}: {init_res.text[:300]}")
    val = init_res.json().get("value", {})
    upload_url = str(val.get("uploadUrl") or "")
    doc_urn = str(val.get("document") or "")
    if not (_is_linkedin_upload_url(upload_url) and doc_urn):
        raise RuntimeError("Documents initializeUpload returned invalid uploadUrl or document URN.")

    with open(pdf_path, "rb") as f:
        put_res = requests.put(
            upload_url,
            data=f.read(),
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/pdf"},
            timeout=90,
            allow_redirects=False,
        )
    if put_res.status_code not in (200, 201):
        raise RuntimeError(f"Documents binary PUT failed HTTP {put_res.status_code}: {put_res.text[:200]}")

    enc_urn = urllib.parse.quote(doc_urn, safe="")
    for _ in range(6):
        st = requests.get(f"{LINKEDIN_API_BASE}/rest/documents/{enc_urn}", headers=_li_headers(token, False), timeout=15)
        if st.ok:
            status_val = st.json().get("status", "AVAILABLE")
            if status_val == "AVAILABLE":
                break
            if status_val == "PROCESSING_FAILED":
                raise RuntimeError(f"LinkedIn document processing failed for {doc_urn}")
        time.sleep(2)
    return doc_urn


def upload_image_png(token: str, org_urn: str, png_path: str) -> str:
    """Uploads PNG via LinkedIn Images API and returns urn:li:image:{id}."""
    init_res = requests.post(
        f"{LINKEDIN_API_BASE}/rest/images?action=initializeUpload",
        headers=_li_headers(token),
        json={"initializeUploadRequest": {"owner": org_urn}},
        timeout=30,
    )
    if not init_res.ok:
        raise RuntimeError(f"Images initializeUpload HTTP {init_res.status_code}: {init_res.text[:300]}")
    val = init_res.json().get("value", {})
    upload_url = str(val.get("uploadUrl") or "")
    img_urn = str(val.get("image") or "")
    if not (_is_linkedin_upload_url(upload_url) and img_urn):
        raise RuntimeError("Images initializeUpload returned invalid uploadUrl or image URN.")

    with open(png_path, "rb") as f:
        put_res = requests.put(
            upload_url,
            data=f.read(),
            headers={"Authorization": f"Bearer {token}", "Content-Type": "image/png"},
            timeout=60,
            allow_redirects=False,
        )
    if put_res.status_code not in (200, 201):
        raise RuntimeError(f"Images binary PUT failed HTTP {put_res.status_code}: {put_res.text[:200]}")
    return img_urn


def upload_video_mp4(token: str, org_urn: str, mp4_path: str) -> str:
    """Uploads MP4 via LinkedIn Videos API (chunked) and polls until AVAILABLE."""
    file_size = os.path.getsize(mp4_path)
    init_res = requests.post(
        f"{LINKEDIN_API_BASE}/rest/videos?action=initializeUpload",
        headers=_li_headers(token),
        json={
            "initializeUploadRequest": {
                "owner": org_urn,
                "fileSizeBytes": file_size,
                "uploadCaptions": False,
                "uploadThumbnail": False,
            }
        },
        timeout=30,
    )
    if not init_res.ok:
        raise RuntimeError(f"Videos initializeUpload HTTP {init_res.status_code}: {init_res.text[:300]}")
    val = init_res.json().get("value", {})
    video_urn = str(val.get("video") or "")
    upload_token = str(val.get("uploadToken") or "")
    instructions = val.get("uploadInstructions", [])
    if not (video_urn and instructions):
        raise RuntimeError("Videos initializeUpload returned missing video URN or uploadInstructions.")

    etags: list[str] = []
    with open(mp4_path, "rb") as f:
        for inst in instructions:
            chunk_url = str(inst.get("uploadUrl") or "")
            if not _is_linkedin_upload_url(chunk_url):
                raise RuntimeError("Invalid non-HTTPS video chunk uploadUrl.")
            first_b = int(inst["firstByte"])
            last_b = int(inst["lastByte"])
            f.seek(first_b)
            chunk = f.read(last_b - first_b + 1)
            up = requests.put(
                chunk_url,
                data=chunk,
                headers={"Content-Type": "application/octet-stream"},
                timeout=120,
                allow_redirects=False,
            )
            if up.status_code not in (200, 201):
                raise RuntimeError(f"Video chunk PUT failed HTTP {up.status_code}")
            etags.append(up.headers.get("ETag", "").strip('"'))

    fin_res = requests.post(
        f"{LINKEDIN_API_BASE}/rest/videos?action=finalizeUpload",
        headers=_li_headers(token),
        json={
            "finalizeUploadRequest": {
                "video": video_urn,
                "uploadToken": upload_token,
                "uploadedPartIds": etags,
            }
        },
        timeout=30,
    )
    if not fin_res.ok:
        raise RuntimeError(f"Videos finalizeUpload HTTP {fin_res.status_code}: {fin_res.text[:300]}")

    enc_urn = urllib.parse.quote(video_urn, safe="")
    for _ in range(18):
        st = requests.get(f"{LINKEDIN_API_BASE}/rest/videos/{enc_urn}", headers=_li_headers(token, False), timeout=20)
        if st.ok:
            s_val = st.json().get("status")
            if s_val == "AVAILABLE":
                break
            if s_val == "PROCESSING_FAILED":
                raise RuntimeError(f"LinkedIn video transcoding failed for {video_urn}")
        time.sleep(5)
    return video_urn


def create_company_post(
    token: str,
    org_urn: str,
    caption: str,
    media_urn: str,
    media_title: str = "",
    alt_text: str = "",
) -> str:
    """Publishes a Company Page post via POST /rest/posts and returns x-restli-id URN."""
    media_obj: dict[str, Any] = {"id": media_urn}
    if media_urn.startswith("urn:li:document:") or media_urn.startswith("urn:li:video:"):
        media_obj["title"] = (media_title or "PursTech Free Workflow Guide")[:58].strip()
    elif alt_text:
        media_obj["altText"] = alt_text[:280]

    payload = {
        "author": org_urn,
        "commentary": caption,
        "visibility": "PUBLIC",
        "distribution": {
            "feedDistribution": "MAIN_FEED",
            "targetEntities": [],
            "thirdPartyDistributionChannels": [],
        },
        "content": {"media": media_obj},
        "lifecycleState": "PUBLISHED",
        "isReshareDisabledByAuthor": False,
    }
    res = requests.post(
        f"{LINKEDIN_API_BASE}/rest/posts",
        headers=_li_headers(token),
        json=payload,
        timeout=30,
    )
    if res.status_code not in (200, 201):
        raise RuntimeError(f"Posts API failed HTTP {res.status_code}: {res.text[:350]}")
    post_urn = res.headers.get("x-restli-id") or res.headers.get("X-RestLi-Id") or ""
    if not post_urn:
        raise RuntimeError("Posts API succeeded but did not return x-restli-id header.")
    return post_urn


def add_first_comment(
    token: str,
    org_urn: str,
    post_urn: str,
    comment_text: str,
    initial_delay_sec: float = 5.0,
) -> str:
    """
    Posts automated First-Comment CTA link after a short indexing delay with retry/backoff.
    LinkedIn often takes 2-8s to materialize socialActions for a freshly published post,
    so retrying 400/404/429/5xx prevents silent first-comment drops.
    """
    clean_text = str(comment_text or "").strip()[:1250]
    if not (post_urn and clean_text):
        return ""

    if initial_delay_sec > 0:
        time.sleep(initial_delay_sec)

    enc_post = urllib.parse.quote(post_urn, safe="")
    url = f"{LINKEDIN_API_BASE}/rest/socialActions/{enc_post}/comments"
    payload = {
        "actor": org_urn,
        "object": post_urn,
        "message": {"text": clean_text},
    }

    backoffs = (6.0, 10.0, 14.0)
    for attempt in range(len(backoffs) + 1):
        try:
            res = requests.post(url, headers=_li_headers(token), json=payload, timeout=25)
            if res.status_code in (200, 201):
                comment_id = res.headers.get("x-restli-id") or res.headers.get("X-RestLi-Id") or ""
                if not comment_id:
                    try:
                        body = res.json()
                        comment_id = str(body.get("$URN") or body.get("id") or "posted")
                    except Exception:
                        comment_id = "posted"
                return comment_id

            print(f"[WARN] First comment attempt {attempt + 1} HTTP {res.status_code}: {res.text[:250]}")
            if res.status_code in (400, 404, 429, 500, 502, 503, 504) and attempt < len(backoffs):
                time.sleep(backoffs[attempt])
                continue
            return ""
        except Exception as e:
            print(f"[WARN] First comment attempt {attempt + 1} error: {e}")
            if attempt < len(backoffs):
                time.sleep(backoffs[attempt])
    return ""


def fetch_share_statistics(token: str, org_urn: str, post_urns: list[str]) -> dict[str, dict[str, int]]:
    """
    Fetches real impressions, clicks, reactions, comments, shares using RestLi 2.0 List(...)
    array syntax (required when X-Restli-Protocol-Version: 2.0.0 is active).
    """
    if not post_urns:
        return {}
    out: dict[str, dict[str, int]] = {}
    enc_org = urllib.parse.quote(org_urn, safe="")
    for urn in post_urns[:15]:
        param_name = "ugcPosts" if "ugcPost" in urn else "shares"
        enc_u = urllib.parse.quote(urn, safe="")
        url = (
            f"{LINKEDIN_API_BASE}/rest/organizationalEntityShareStatistics"
            f"?q=organizationalEntity&organizationalEntity={enc_org}&{param_name}=List({enc_u})"
        )
        try:
            r = requests.get(url, headers=_li_headers(token, False), timeout=20)
            if not r.ok:
                print(f"[WARN] Share stats HTTP {r.status_code} for {urn}: {r.text[:160]}")
                continue
            elems = r.json().get("elements", [])
            if not elems:
                continue
            stats = elems[0].get("totalShareStatistics", {})
            out[urn] = {
                "impressions": int(stats.get("impressionCount", 0)),
                "clicks": int(stats.get("clickCount", 0)),
                "reactions": int(stats.get("likeCount", 0)),
                "comments_count": int(stats.get("commentCount", 0)),
                "shares_count": int(stats.get("shareCount", 0)),
            }
        except Exception as e:
            print(f"[WARN] Share stats error for {urn}: {e}")
    return out


# ── Google Drive 5 TB Queue Archiver & Queued Video Downloader ───────────────

def _get_google_drive_token() -> str | None:
    cid = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
    sec = os.environ.get("GOOGLE_CLIENT_SECRET", "").strip()
    ref = os.environ.get("GOOGLE_OPS_REFRESH_TOKEN", "").strip()
    if not (cid and sec and ref):
        return None
    try:
        r = requests.post(
            "https://oauth2.googleapis.com/token",
            data={
                "client_id": cid,
                "client_secret": sec,
                "refresh_token": ref,
                "grant_type": "refresh_token",
            },
            timeout=20,
        )
        return r.json().get("access_token") if r.ok else None
    except Exception as e:
        print(f"[WARN] Drive OAuth refresh failed: {e}")
        return None


def download_video_from_queue(row: dict[str, Any], out_mp4_path: str) -> str | None:
    """Downloads an MP4 from ugc_video_queue via HTTPS staging URL (250 MB cap) or authenticated Drive URL."""
    os.makedirs(os.path.dirname(os.path.abspath(out_mp4_path)), exist_ok=True)
    staging_url = (row.get("supabase_staging_url") or "").strip()
    if _is_allowed_staging_url(staging_url):
        try:
            with requests.get(staging_url, stream=True, timeout=60) as r:
                if r.ok:
                    total = 0
                    with open(out_mp4_path, "wb") as f:
                        for chunk in r.iter_content(chunk_size=131072):
                            if chunk:
                                total += len(chunk)
                                if total > MAX_VIDEO_BYTES:
                                    raise RuntimeError("Staging video exceeded 250 MB safety cap.")
                                f.write(chunk)
                    if os.path.getsize(out_mp4_path) > 100_000:
                        return out_mp4_path
        except Exception as e:
            if os.path.exists(out_mp4_path):
                try:
                    os.remove(out_mp4_path)
                except OSError:
                    pass
            print(f"[WARN] Staging video download skipped: {e}")

    drive_url = (row.get("drive_url") or "").strip()
    m = re.search(r"/file/d/([a-zA-Z0-9_-]+)|[?&]id=([a-zA-Z0-9_-]+)", drive_url)
    file_id = (m.group(1) or m.group(2)) if m else ""
    token = _get_google_drive_token() if file_id else None
    if file_id and token:
        try:
            with requests.get(
                f"https://www.googleapis.com/drive/v3/files/{file_id}?alt=media",
                headers={"Authorization": f"Bearer {token}"},
                stream=True,
                timeout=90,
            ) as r:
                if r.ok:
                    total = 0
                    with open(out_mp4_path, "wb") as f:
                        for chunk in r.iter_content(chunk_size=131072):
                            if chunk:
                                total += len(chunk)
                                if total > MAX_VIDEO_BYTES:
                                    raise RuntimeError("Drive video exceeded 250 MB safety cap.")
                                f.write(chunk)
                    if os.path.getsize(out_mp4_path) > 100_000:
                        return out_mp4_path
        except Exception as e:
            if os.path.exists(out_mp4_path):
                try:
                    os.remove(out_mp4_path)
                except OSError:
                    pass
            print(f"[WARN] Drive video download skipped: {e}")
    return None


def _ensure_drive_folder(token: str, name: str, parent_id: str | None = None) -> str | None:
    safe_name = name.replace("\\", "\\\\").replace("'", "\\'")
    q = f"mimeType='application/vnd.google-apps.folder' and name='{safe_name}' and trashed=false"
    if parent_id:
        q += f" and '{parent_id}' in parents"
    r = requests.get(
        "https://www.googleapis.com/drive/v3/files",
        headers={"Authorization": f"Bearer {token}"},
        params={"q": q, "fields": "files(id,name)"},
        timeout=20,
    )
    if r.ok:
        files = r.json().get("files") or []
        if files:
            return files[0]["id"]
    meta: dict[str, Any] = {"name": name, "mimeType": "application/vnd.google-apps.folder"}
    if parent_id:
        meta["parents"] = [parent_id]
    cr = requests.post(
        "https://www.googleapis.com/drive/v3/files",
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        json=meta,
        timeout=20,
    )
    return cr.json().get("id") if cr.ok else None


def upload_pack_to_drive(folder_name: str, file_paths: list[str]) -> str | None:
    """Uploads the daily LinkedIn pack (PDF/PNG/MP4 + caption.txt + first_comment.txt) to Drive."""
    token = _get_google_drive_token()
    if not token:
        return None
    try:
        root_id = _ensure_drive_folder(token, "PursTech_LinkedIn_Queue")
        if not root_id:
            return None
        sub_id = _ensure_drive_folder(token, folder_name, parent_id=root_id)
        if not sub_id:
            return None
        for fp in file_paths:
            if not fp or not os.path.exists(fp):
                continue
            fname = os.path.basename(fp)
            mime = (
                "application/pdf" if fname.endswith(".pdf")
                else "image/png" if fname.endswith(".png")
                else "video/mp4" if fname.endswith(".mp4")
                else "application/json" if fname.endswith(".json")
                else "text/plain"
            )
            meta = json.dumps({"name": fname, "parents": [sub_id]}).encode("utf-8")
            with open(fp, "rb") as f:
                raw = f.read()
            boundary = f"purstech_li_{secrets.token_hex(12)}"
            body = (
                f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n".encode()
                + meta
                + f"\r\n--{boundary}\r\nContent-Type: {mime}\r\n\r\n".encode()
                + raw
                + f"\r\n--{boundary}--".encode()
            )
            requests.post(
                "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Content-Type": f"multipart/related; boundary={boundary}",
                },
                data=body,
                timeout=90,
            )
        return f"https://drive.google.com/drive/folders/{sub_id}"
    except Exception as e:
        print(f"[WARN] Drive archive skipped: {e}")
        return None
