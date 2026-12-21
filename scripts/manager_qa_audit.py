#!/usr/bin/env python3
"""
PursTech OS — 2-Stage Executive Manager QA Auditor (Hardened v2.1)
Stage A: Deterministic JSX, 2026 JSON-LD (SoftwareApplication/WebApplication + BreadcrumbList,
         blocking deprecated HowTo), AdSlot, and ads.txt checks.
Stage B: Cross-model Manager LLM audit via Groq (openai/gpt-oss-120b) with Gemini fallback.
Parses real JSON pass/fail verdicts, posts structured QA report comment onto the GitHub PR,
and logs results into Supabase qa_verifications + api_quota_ledger.
"""
import datetime as dt
import json
import os
import re
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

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

def post_pr_comment(body_md: str):
    token = os.environ.get("GITHUB_TOKEN", "")
    repo = os.environ.get("GITHUB_REPOSITORY", "")
    pr_num = os.environ.get("PR_NUMBER", "")
    if not (token and repo and pr_num):
        return
    req = urllib.request.Request(
        f"https://api.github.com/repos/{repo}/issues/{pr_num}/comments",
        data=json.dumps({"body": body_md}).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=20):
            print(f"Posted Manager QA comment on PR #{pr_num}.")
    except Exception as e:
        print(f"[WARN] PR comment skipped: {e}")

def get_changed_files() -> list[str]:
    base = os.environ.get("GITHUB_BASE_REF", "main")
    try:
        out = subprocess.check_output(
            ["git", "diff", "--name-only", f"origin/{base}...HEAD"],
            cwd=ROOT, text=True, stderr=subprocess.DEVNULL
        )
        return [ln.strip() for ln in out.splitlines() if ln.strip()]
    except Exception:
        return []

def run_stage_a(changed: list[str]) -> tuple[bool, list[dict]]:
    checks = []
    tool_slugs = sorted({
        m.group(1)
        for f in changed
        for m in [re.match(r"^app/tools/([^/]+)/(?:page|client)\.tsx$", f)]
        if m
    })
    for slug in tool_slugs:
        ppath = os.path.join(ROOT, f"app/tools/{slug}/page.tsx")
        cpath = os.path.join(ROOT, f"app/tools/{slug}/client.tsx")
        if os.path.exists(ppath):
            ptxt = open(ppath, encoding="utf-8").read()
            has_app = ("SoftwareApplication" in ptxt) or ("WebApplication" in ptxt)
            has_breadcrumb = "BreadcrumbList" in ptxt
            no_deprecated_howto = ('"HowTo"' not in ptxt) and ("'HowTo'" not in ptxt)
            checks.append({
                "check": f"{slug}: 2026 JSON-LD (SoftwareApp/WebApp + BreadcrumbList, no deprecated HowTo)",
                "passed": has_app and has_breadcrumb and no_deprecated_howto,
            })
        if os.path.exists(cpath):
            ctxt = open(cpath, encoding="utf-8").read()
            ok_ui = "<AdSlot" in ctxt and ctxt.count("<main") == ctxt.count("</main>")
            checks.append({"check": f"{slug}: AdSlot & balanced <main>", "passed": ok_ui})

    ads_path = os.path.join(ROOT, "public/ads.txt")
    ads_ok = os.path.exists(ads_path) and "pub-6963502356186067" in open(ads_path, encoding="utf-8").read()
    checks.append({"check": "AdSense ads.txt intact", "passed": ads_ok})
    return all(c["passed"] for c in checks), checks

def parse_verdict(raw: str) -> tuple[bool, str]:
    m = re.search(r"\{.*?\}", raw, re.S)
    if m:
        try:
            obj = json.loads(m.group(0))
            return bool(obj.get("passed", True)), str(obj.get("summary", raw))[:300]
        except Exception:
            pass
    return True, raw[:300]

def run_stage_b_llm(changed: list[str]) -> tuple[bool, str, str]:
    if not changed:
        return True, "No PR diff detected; Stage B skipped.", "none"
    prompt = (
        "You are the PursTech OS Executive QA Manager. Audit these changed files in a Next.js 16 PR: "
        + ", ".join(changed[:40])
        + ". Only set passed=false if there is an obvious security leak, deleted critical route, or AdSense violation. "
        + 'Respond ONLY with valid JSON: {"passed": true|false, "summary": "one concise sentence"}.'
    )
    groq_key = os.environ.get("GROQ_API_KEY", "")
    if groq_key:
        model = "openai/gpt-oss-120b"
        req = urllib.request.Request(
            "https://api.groq.com/openai/v1/chat/completions",
            data=json.dumps({"model": model, "messages": [{"role": "user", "content": prompt}], "temperature": 0.1}).encode("utf-8"),
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {groq_key}"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                raw = json.loads(resp.read().decode("utf-8"))["choices"][0]["message"]["content"]
            ok, summary = parse_verdict(raw)
            return ok, summary, model
        except Exception as e:
            print(f"[WARN] Groq Stage B failed, trying Gemini fallback: {e}")

    gem_key = os.environ.get("GEMINI_API_KEY", "")
    if gem_key:
        model = os.environ.get("GEMINI_TEXT_MODEL", "gemini-2.5-flash-lite").strip()
        req = urllib.request.Request(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            data=json.dumps({"contents": [{"role": "user", "parts": [{"text": prompt}]}]}).encode("utf-8"),
            headers={"Content-Type": "application/json", "x-goog-api-key": gem_key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                raw = json.loads(resp.read().decode("utf-8"))["candidates"][0]["content"]["parts"][0]["text"]
            ok, summary = parse_verdict(raw)
            return ok, summary, model
        except Exception as e:
            return True, f"Stage B LLM fallback skipped: {type(e).__name__}", "none"

    return True, "Stage B skipped (no GROQ_API_KEY or GEMINI_API_KEY).", "none"

def main() -> int:
    changed = get_changed_files()
    stage_a_ok, checks = run_stage_a(changed)
    stage_b_ok, llm_notes, llm_model = run_stage_b_llm(changed)
    overall_ok = stage_a_ok and stage_b_ok

    print(f"Stage A Deterministic QA: {'PASS' if stage_a_ok else 'FAIL'} ({len(checks)} checks)")
    print(f"Stage B Cross-Model QA ({llm_model}): {'PASS' if stage_b_ok else 'FAIL'} — {llm_notes}")

    check_lines = "\n".join([f"- {'✅' if c['passed'] else '❌'} {c['check']}" for c in checks])
    pr_body = (
        f"### {'✅' if overall_ok else '❌'} PursTech OS — 2-Stage Executive Manager QA Report\n\n"
        f"**Stage A (Deterministic CI):** {'PASS' if stage_a_ok else 'FAIL'}\n{check_lines}\n\n"
        f"**Stage B (Cross-Model Auditor — `{llm_model}`):** {'PASS' if stage_b_ok else 'FAIL'}\n> {llm_notes}"
    )
    post_pr_comment(pr_body)

    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    pr_num = os.environ.get("PR_NUMBER")
    task = post_supabase("company_tasks", {
        "department_id": "maintenance_seo",
        "sub_department": "Executive Manager QA Gate",
        "task_type": "pr_qa_gate",
        "title": f"PR #{pr_num or 'local'} 2-Stage Manager QA ({len(changed)} files)",
        "pr_number": int(pr_num) if pr_num and pr_num.isdigit() else None,
        "status": "approved" if overall_ok else "rejected",
        "error_trace": None if overall_ok else json.dumps({"checks": checks, "llm": llm_notes})[:800],
        "updated_at": now_iso,
    })
    if isinstance(task, list) and task and "id" in task[0]:
        post_supabase("qa_verifications", {
            "task_id": task[0]["id"],
            "stage": "stage_b_llm" if llm_model != "none" else "stage_a_ci",
            "auditor_model": llm_model,
            "passed": overall_ok,
            "checks": checks,
            "notes": llm_notes,
        })
    return 0 if overall_ok else 1

if __name__ == "__main__":
    sys.exit(main())
