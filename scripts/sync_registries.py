#!/usr/bin/env python3
"""
PursTech OS — Atomic 8-Surface Registry & Schema Parity Auditor.
Verifies every tool on disk exists across Home, /tools, /categories, /sitemap.ts,
lib/distilled-vault.ts, and public/llms.txt, and every blog in app/blog/data.ts
matches app/sitemap.ts. Also logs real results to Supabase when env vars exist.
"""
import datetime as dt
import json
import os
import re
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(rel: str) -> str:
    return open(os.path.join(ROOT, rel), encoding="utf-8").read()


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
        print(f"[WARN] Supabase write to {table} skipped: {e}")
        return None


def check_master_controls(dept_id: str) -> bool:
    """Checks live Supabase company_settings Master Controls before running."""
    sb_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    sb_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not (sb_url and sb_key):
        return True
    try:
        headers = {"apikey": sb_key}
        if not (sb_key.startswith("sb_secret_") or sb_key.startswith("sb_publishable_")):
            headers["Authorization"] = f"Bearer {sb_key}"
        req = urllib.request.Request(
            f"{sb_url}/rest/v1/company_settings?id=eq.default&select=*",
            headers=headers,
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            rows = json.loads(resp.read().decode("utf-8"))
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
    if not check_master_controls("maintenance_seo"):
        return 0
    tools_dir = os.path.join(ROOT, "app/tools")
    disk_tools = sorted([d for d in os.listdir(tools_dir) if os.path.isdir(os.path.join(tools_dir, d))])

    registries = [
        "app/client.tsx",
        "app/tools/client.tsx",
        "app/categories/[slug]/page.tsx",
        "app/sitemap.ts",
        "lib/distilled-vault.ts",
        "public/llms.txt",
    ]
    issues = []
    for rel in registries:
        txt = read(rel)
        missing = [t for t in disk_tools if f'"{t}"' not in txt and f"'{t}'" not in txt and f"/tools/{t}" not in txt]
        if missing:
            issues.append({"surface": rel, "missing_tools": missing})

    bd = read("app/blog/data.ts")
    data_blogs = re.findall(r'^\s*"([a-z0-9-]+)":\s*\{\s*\n\s*title:', bd, re.M)
    # Include approved editorial drafts (qa_score >= 85) dynamically merged by lib/blog-registry.server.ts
    draft_blogs = []
    drafts_dir = os.path.join(ROOT, "content", "editorial-drafts")
    if os.path.isdir(drafts_dir):
        for fn in sorted(os.listdir(drafts_dir)):
            if not fn.endswith(".json"):
                continue
            try:
                d = json.loads(open(os.path.join(drafts_dir, fn), encoding="utf-8").read())
                sl = str(d.get("slug") or fn[:-5]).strip().lower()
                if (
                    re.fullmatch(r"[a-z0-9-]{2,120}", sl)
                    and float(d.get("qa_score") or 0) >= 85
                    and sl not in data_blogs
                    and sl not in draft_blogs
                ):
                    draft_blogs.append(sl)
            except Exception:
                pass

    sm = read("app/sitemap.ts")
    m = re.search(r"const BLOG_SLUGS = \[(.*?)\];", sm, re.S)
    sm_blogs = re.findall(r'"([^"]+)"', m.group(1)) if m else []
    dynamic_sm = "getAllBlogPosts" in sm
    missing_sm_blogs = [b for b in data_blogs if b not in sm_blogs]
    missing_data_blogs = [b for b in sm_blogs if b not in data_blogs]
    if missing_sm_blogs:
        issues.append({"surface": "app/sitemap.ts", "missing_blogs": missing_sm_blogs})
    if missing_data_blogs:
        issues.append({"surface": "app/blog/data.ts", "orphaned_sitemap_blogs": missing_data_blogs})

    total_blogs_live = len(data_blogs) + (len(draft_blogs) if dynamic_sm else 0)
    total_urls = 8 + len(disk_tools) + 8 + (len(set(sm_blogs + draft_blogs)) if dynamic_sm else len(sm_blogs))
    passed = len(issues) == 0
    summary = f"Audited {len(disk_tools)} tools, {total_blogs_live} blogs ({total_urls} canonical URLs). Issues: {len(issues)}."
    print(summary)
    if issues:
        print(json.dumps(issues, indent=2))

    # Write live telemetry to Supabase if configured
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    today = now_iso[:10]
    post_supabase("company_departments", {
        "id": "maintenance_seo",
        "name": "Maintenance & SEO/GEO",
        "sub_departments": "Technical Crawler, Registry Auditor, Indexer",
        "workflow_file": "dept-maintenance-audit.yml",
        "cron_utc": "Daily 01:00 UTC",
        "status": "idle" if passed else "error",
        "last_run_at": now_iso,
        "last_result": summary,
        "updated_at": now_iso,
    }, on_conflict="id")

    post_supabase("seo_health_snapshots", {
        "snapshot_date": today,
        "total_tools": len(disk_tools),
        "total_blogs": total_blogs_live,
        "sitemap_urls": total_urls,
        "issues": issues,
    }, on_conflict="snapshot_date")

    task_res = post_supabase("company_tasks", {
        "department_id": "maintenance_seo",
        "sub_department": "Registry Auditor",
        "task_type": "registry_parity_audit",
        "title": f"8-Surface Parity Audit ({len(disk_tools)} tools / {total_blogs_live} blogs)",
        "status": "approved" if passed else "rejected",
        "error_trace": None if passed else json.dumps(issues)[:1000],
        "updated_at": now_iso,
    })
    if isinstance(task_res, list) and task_res and "id" in task_res[0]:
        post_supabase("qa_verifications", {
            "task_id": task_res[0]["id"],
            "stage": "stage_a_ci",
            "auditor_model": "deterministic-python-auditor",
            "passed": passed,
            "checks": [{"check": "8-surface parity", "passed": passed, "issues_count": len(issues)}],
            "notes": summary,
        })

    return 0 if passed else 1


if __name__ == "__main__":
    sys.exit(main())
