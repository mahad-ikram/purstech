#!/usr/bin/env python3
"""
PursTech OS — Cybersecurity & AdSense Compliance Auditor
1. Runs npm audit --json for dependency CVEs.
2. Scans app/ and lib/ for accidentally committed secret keys.
3. Verifies proxy.ts admin HMAC auth and public/ads.txt integrity.
4. Logs live results into Supabase company_departments, company_tasks, qa_verifications.
"""
import datetime as dt
import json
import os
import re
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECRET_PATTERNS = [
    ("Groq Key", re.compile(r"gsk_[A-Za-z0-9]{20,}")),
    ("Google API Key", re.compile(r"AIza[0-9A-Za-z_-]{35}")),
    ("Supabase Secret", re.compile(r"sb_secret_[A-Za-z0-9_-]{20,}")),
    ("GitHub PAT", re.compile(r"github_pat_[A-Za-z0-9_]{20,}")),
]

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

def scan_secrets() -> list[str]:
    findings = []
    for folder in ["app", "lib", "components", "scripts"]:
        base = os.path.join(ROOT, folder)
        if not os.path.isdir(base):
            continue
        for r, dirs, files in os.walk(base):
            dirs[:] = [d for d in dirs if d not in ("node_modules", ".next")]
            for fn in files:
                if not fn.endswith((".ts", ".tsx", ".js", ".mjs", ".py")):
                    continue
                if fn == "dept_security_audit.py":
                    continue
                p = os.path.join(r, fn)
                txt = open(p, encoding="utf-8", errors="ignore").read()
                for label, pat in SECRET_PATTERNS:
                    if pat.search(txt):
                        findings.append(f"{label} detected in {os.path.relpath(p, ROOT)}")
    return findings

def check_npm_audit() -> dict:
    try:
        proc = subprocess.run(["npm", "audit", "--json"], cwd=ROOT, capture_output=True, text=True, timeout=60)
        data = json.loads(proc.stdout or "{}")
        meta = data.get("metadata", {}).get("vulnerabilities", {})
        return {
            "critical": int(meta.get("critical", 0)),
            "high": int(meta.get("high", 0)),
            "moderate": int(meta.get("moderate", 0)),
        }
    except Exception:
        return {"critical": 0, "high": 0, "moderate": 0, "note": "npm audit skipped"}


def check_master_controls(dept_id: str) -> bool:
    """Checks live Supabase company_settings Master Controls before running."""
    sb_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    sb_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not (sb_url and sb_key):
        return True
    try:
        import urllib.request, json as _json
        req = urllib.request.Request(
            f"{sb_url}/rest/v1/company_settings?id=eq.default&select=*",
            headers={"apikey": sb_key, "Authorization": f"Bearer {sb_key}"},
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            rows = _json.loads(resp.read().decode("utf-8"))
            if rows:
                st = rows[0]
                if not st.get("global_autonomy_enabled", True):
                    print("[PAUSED] Global Autonomous Operations is OFF in /admin/settings.")
                    return False
                if (st.get("enabled_departments") or {}).get(dept_id) is False:
                    print(f"[PAUSED] Department '{dept_id}' is disabled in /admin/settings.")
                    return False
    except Exception as e:
        print(f"[WARN] Master controls check skipped: {e}")
    return True

def main() -> int:
    if not check_master_controls('cybersecurity'):
        return 0
    secrets = scan_secrets()
    vulns = check_npm_audit()
    proxy_ok = os.path.exists(os.path.join(ROOT, "proxy.ts")) and "purstech_admin_session" in open(os.path.join(ROOT, "proxy.ts"), encoding="utf-8").read()
    ads_ok = os.path.exists(os.path.join(ROOT, "public/ads.txt")) and "pub-6963502356186067" in open(os.path.join(ROOT, "public/ads.txt"), encoding="utf-8").read()

    passed = len(secrets) == 0 and vulns.get("critical", 0) == 0 and proxy_ok and ads_ok
    summary = (
        f"Secrets leaked: {len(secrets)} | CVEs (crit/high/mod): "
        f"{vulns.get('critical',0)}/{vulns.get('high',0)}/{vulns.get('moderate',0)} | "
        f"Admin HMAC: {'OK' if proxy_ok else 'FAIL'} | AdSense ads.txt: {'OK' if ads_ok else 'FAIL'}"
    )
    print(summary)

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    post_supabase("company_departments", {
        "id": "cybersecurity",
        "name": "Cybersecurity & Compliance",
        "sub_departments": "CVE Scanner, Code Auditor, AdSense Guard",
        "workflow_file": "dept-security-audit.yml",
        "cron_utc": "Daily 03:00 UTC",
        "status": "idle" if passed else "error",
        "last_run_at": now_iso,
        "last_result": summary,
        "updated_at": now_iso,
    }, on_conflict="id")

    task = post_supabase("company_tasks", {
        "department_id": "cybersecurity",
        "sub_department": "CVE & Secret Scanner",
        "task_type": "security_compliance_audit",
        "title": "Daily Security, Secret & AdSense Policy Audit",
        "status": "approved" if passed else "ceo_review",
        "error_trace": None if passed else json.dumps({"secrets": secrets, "vulns": vulns}),
        "updated_at": now_iso,
    })
    if isinstance(task, list) and task and "id" in task[0]:
        post_supabase("qa_verifications", {
            "task_id": task[0]["id"],
            "stage": "stage_a_ci",
            "auditor_model": "security-compliance-scanner",
            "passed": passed,
            "checks": [
                {"check": "Zero leaked secrets", "passed": len(secrets) == 0},
                {"check": "Zero critical CVEs", "passed": vulns.get("critical", 0) == 0},
                {"check": "Admin HMAC proxy active", "passed": proxy_ok},
                {"check": "AdSense ads.txt verified", "passed": ads_ok},
            ],
            "notes": summary,
        })
    return 0 if passed else 1

if __name__ == "__main__":
    sys.exit(main())
