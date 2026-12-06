#!/usr/bin/env python3
"""
PursTech LinkedIn Phase 3 — One-Time OAuth Refresh Token Helper
Run locally ONCE after LinkedIn approves Community Management API (Development Tier):

  LINKEDIN_CLIENT_ID="7750ssdip28rg9" \
  LINKEDIN_CLIENT_SECRET="YOUR_PRIMARY_CLIENT_SECRET" \
  python3 scripts/linkedin_oauth_helper.py

Uses exact Authorized Redirect URL: http://localhost:8765/callback
Mints a 365-day LINKEDIN_REFRESH_TOKEN for GitHub Actions Secrets.
"""

from __future__ import annotations

import http.server
import os
import secrets
import urllib.parse
import webbrowser

import requests

REDIRECT_URI = "http://localhost:8765/callback"
SCOPES = "w_organization_social r_organization_social rw_organization_admin"


def main() -> None:
    client_id = os.environ.get("LINKEDIN_CLIENT_ID", "7750ssdip28rg9").strip()
    client_secret = os.environ.get("LINKEDIN_CLIENT_SECRET", "").strip()
    if not client_secret:
        raise SystemExit("Set LINKEDIN_CLIENT_SECRET env var before running this helper.")

    state = secrets.token_urlsafe(16)
    auth_url = (
        "https://www.linkedin.com/oauth/v2/authorization?"
        + urllib.parse.urlencode(
            {
                "response_type": "code",
                "client_id": client_id,
                "redirect_uri": REDIRECT_URI,
                "state": state,
                "scope": SCOPES,
            }
        )
    )

    captured: dict[str, str] = {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            parsed = urllib.parse.urlparse(self.path)
            qs = urllib.parse.parse_qs(parsed.query)
            captured["code"] = (qs.get("code") or [""])[0]
            captured["state"] = (qs.get("state") or [""])[0]
            captured["error"] = (qs.get("error_description") or qs.get("error") or [""])[0]
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(b"<h2>PursTech LinkedIn OAuth received. You can close this tab.</h2>")

        def log_message(self, format, *args):
            pass

    print("\n1. Open this URL in your browser and approve PursTech OS Publisher:\n")
    print(auth_url)
    print("\nWaiting for callback on http://localhost:8765/callback ...")
    try:
        webbrowser.open(auth_url)
    except Exception:
        pass

    server = http.server.HTTPServer(("127.0.0.1", 8765), Handler)
    server.handle_request()

    if captured.get("error"):
        raise SystemExit(f"OAuth error: {captured['error']}")
    if captured.get("state") != state or not captured.get("code"):
        raise SystemExit("Invalid state or missing authorization code.")

    tok = requests.post(
        "https://www.linkedin.com/oauth/v2/accessToken",
        data={
            "grant_type": "authorization_code",
            "code": captured["code"],
            "redirect_uri": REDIRECT_URI,
            "client_id": client_id,
            "client_secret": client_secret,
        },
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        timeout=30,
    )
    if not tok.ok:
        raise SystemExit(f"Token exchange failed HTTP {tok.status_code}: {tok.text}")

    data = tok.json()
    print("\n=== SUCCESS! Add these 4 GitHub Secrets in mahad-ikram/purstech ===")
    print(f"LINKEDIN_CLIENT_ID     = {client_id}")
    print("LINKEDIN_CLIENT_SECRET = (your Primary Client Secret)")
    print("LINKEDIN_ORG_URN       = urn:li:organization:122374405")
    print(f"LINKEDIN_REFRESH_TOKEN = {data.get('refresh_token', '<not returned - check app tier>')}")
    print(f"(Access token expires in {data.get('expires_in', 0)}s; refresh token expires in {data.get('refresh_token_expires_in', 0)}s)")


if __name__ == "__main__":
    main()
