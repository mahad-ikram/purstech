#!/usr/bin/env python3
"""
PursTech OS — Deterministic SEO, QRG Content Quality & Metadata Library (v2.1)
Adapted from MIT-licensed claude-seo (AgriciDaniel) deterministic audit patterns.
Zero external paid APIs, 100% Python stdlib, zero LLM hallucination.

Provides:
1. analyse_content_quality(text)        — Google QRG (Sept 2025 §4.6.5/§4.6.6) filler, AI-pattern,
                                          information density & repetition scorer (0-100).
2. analyse_metadata_pair(title, desc)   — Deterministic templated-metadata & truncation detector.
3. audit_sitemap_hygiene(repo_root)     — Detects dynamic lastModified anti-pattern & tool/blog parity.
4. audit_repo_seo_hygiene(repo_root)    — Cross-page fact consistency (incl. public/llms.txt),
                                          metadata scan across all tool pages, canonical & 2026 Schema check.
5. compute_weighted_health_score(...)   — 0-100 weighted SEO Health Score (claude-seo rubric).
"""

from __future__ import annotations

import hashlib
import os
import re
from collections import Counter
from typing import Any

# ── 1. QRG Filler & AI-Pattern Lexicons (English) ─────────────────────────────
FILLER_PHRASES = [
    "in today's fast-paced digital world",
    "in today's digital landscape",
    "in today's world",
    "in the ever-evolving",
    "it is important to note that",
    "it's worth noting that",
    "needless to say",
    "at the end of the day",
    "when it comes to",
    "in order to",
    "without further ado",
    "in conclusion,",
    "to sum up,",
    "all in all,",
    "as we all know",
    "first and foremost",
    "last but not least",
    "whether you are a beginner or",
    "whether you're a seasoned",
    "plays a crucial role",
    "plays a vital role",
    "is a key factor in",
    "cannot be overstated",
]

AI_PATTERN_PHRASES = [
    "delve into",
    "delving into",
    "game-changer",
    "game changer",
    "unlock the power",
    "harness the power",
    "unleash the power",
    "revolutionize",
    "tapestry",
    "navigate the complexities",
    "elevate your",
    "seamless experience",
    "comprehensive guide",
    "robust solution",
    "cutting-edge",
    "paradigm shift",
    "foster a sense of",
    "testament to",
    "embark on a journey",
    "realm of",
    "spearhead",
    "synergy",
    "holistic approach",
    "dive deep into",
    "let's dive in",
]

STOCK_CTAS = [
    "try it free now",
    "try it now for free",
    "try it free today",
    "try for free now",
    "start free now",
    "start free today",
    "get started free",
    "get started for free",
    "learn more now",
    "learn more today",
    "click here to",
    "use it free now",
    "free online tool.",
]

DEPRECATED_SCHEMA_TYPES = {
    "HowTo",
    "SpecialAnnouncement",
    "CourseInfo",
    "EstimatedSalary",
    "LearningVideo",
}


def _tokenise(text: str) -> list[str]:
    return re.findall(r"[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*", text)


def _count_phrase_hits(text_lower: str, phrases: list[str]) -> list[str]:
    return [p for p in phrases if p in text_lower]


def _repetition_score(tokens: list[str]) -> float:
    """Measures 3-gram repetition ratio scaled 0..100."""
    if len(tokens) < 30:
        return 0.0
    low = [t.lower() for t in tokens]
    trigrams = [tuple(low[i : i + 3]) for i in range(len(low) - 2)]
    counts = Counter(trigrams)
    repeated = sum(c - 1 for c in counts.values() if c > 1)
    ratio = repeated / max(1, len(trigrams))
    return round(min(100.0, ratio * 400.0), 1)


def analyse_content_quality(text: str) -> dict[str, Any]:
    """Deterministic QRG-aligned content quality audit (0-100 composite score)."""
    tokens = _tokenise(text)
    n_tokens = len(tokens)
    unique_tokens = len({t.lower() for t in tokens})
    text_lower = text.lower()

    filler_hits = _count_phrase_hits(text_lower, FILLER_PHRASES)
    ai_hits = _count_phrase_hits(text_lower, AI_PATTERN_PHRASES)

    numeric_tokens = len(re.findall(r"\b\d+(?:[.,]\d+)?%?\b", text))
    entity_tokens = len(re.findall(r"(?<![.!?]\s)\b[A-Z][a-zA-Z0-9]{2,}\b|\b[A-Z]{2,}\b", text))
    info_density = round(min(1.0, (numeric_tokens + entity_tokens) / max(1, n_tokens)), 4)

    filler_score = round(min(100.0, len(filler_hits) * 14.0), 1)
    ai_pattern_score = round(min(100.0, len(ai_hits) * 16.0), 1)
    repetition_score = _repetition_score(tokens)

    density_bonus = min(10.0, info_density * 100.0)
    thin_penalty = 20.0 if n_tokens < 300 else 0.0
    overall = max(
        0,
        min(
            100,
            round(
                100.0
                - (filler_score * 0.35)
                - (ai_pattern_score * 0.40)
                - (repetition_score * 0.15)
                - thin_penalty
                + (density_bonus * 0.25)
            ),
        ),
    )

    flags: list[str] = []
    if filler_hits:
        flags.append("filler")
    if ai_hits:
        flags.append("ai-patterns")
    if info_density < 0.03 and n_tokens >= 150:
        flags.append("low-density")
    if repetition_score >= 25.0:
        flags.append("repetitive")
    if n_tokens < 300:
        flags.append("thin-content")

    return {
        "overall_quality": overall,
        "filler_score": filler_score,
        "ai_pattern_score": ai_pattern_score,
        "information_density": info_density,
        "repetition_score": repetition_score,
        "tokens": n_tokens,
        "unique_tokens": unique_tokens,
        "flags": flags,
        "matches": {"filler": filler_hits, "ai_patterns": ai_hits},
    }


def _normalise(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]+", " ", text.lower())).strip()


def _title_core(title: str) -> str:
    core = re.split(r"\s*[|–—]\s*purstech\s*$", title, flags=re.IGNORECASE)[0]
    return _normalise(core)


def analyse_metadata_pair(title: str, description: str, url: str = "") -> dict[str, Any]:
    """Deterministic templated-metadata and SERP display length detector."""
    t_clean = (title or "").strip()
    d_clean = (description or "").strip()
    t_norm = _title_core(t_clean)
    d_norm = _normalise(d_clean)
    d_lower = d_clean.lower()

    flags: list[str] = []
    severity = "ok"

    if not t_clean:
        flags.append("missing_title")
        severity = "high"
    elif len(t_clean) > 65:
        flags.append("title_may_truncate")
        severity = "low" if severity == "ok" else severity

    if not d_clean:
        flags.append("missing_description")
        severity = "high"
    else:
        if len(d_clean) > 165:
            flags.append("description_may_truncate")
            severity = "low" if severity == "ok" else severity
        elif len(d_clean) < 70:
            flags.append("description_too_short")
            severity = "low" if severity == "ok" else severity

    matched_cta = next((c for c in STOCK_CTAS if c in d_lower), None)

    if t_norm and d_norm:
        if t_norm == d_norm:
            flags.append("description_duplicates_title")
            severity = "medium"
        elif len(t_norm) >= 24 and d_norm.startswith(t_norm):
            if matched_cta:
                flags.append("templated_metadata")
                severity = "high"
            else:
                flags.append("description_echoes_title")
                if severity in ("ok", "low"):
                    severity = "medium"

    if "| purstech" in d_lower:
        flags.append("brand_suffix_in_description")
        if severity == "ok":
            severity = "low"

    return {
        "url": url,
        "title": t_clean,
        "title_len": len(t_clean),
        "description": d_clean,
        "description_len": len(d_clean),
        "severity": severity,
        "templated": "templated_metadata" in flags,
        "cta_phrase": matched_cta,
        "flags": flags,
    }


def _extract_ts_string(text: str, field: str) -> str:
    """Extracts a top-level metadata string field (title/description) from a Next.js page.tsx."""
    m = re.search(
        rf'\b{field}\s*:\s*\n?\s*(?:"([^"\\]*(?:\\.[^"\\]*)*)"|\'([^\'\\]*(?:\\.[^\'\\]*)*)\')',
        text,
    )
    if not m:
        return ""
    return (m.group(1) or m.group(2) or "").strip()


def audit_sitemap_hygiene(repo_root: str) -> dict[str, Any]:
    """Audits app/sitemap.ts for dynamic lastModified anti-patterns and disk parity."""
    sm_path = os.path.join(repo_root, "app", "sitemap.ts")
    tools_dir = os.path.join(repo_root, "app", "tools")
    blog_path = os.path.join(repo_root, "app", "blog", "data.ts")

    issues: list[str] = []
    if not os.path.exists(sm_path):
        return {"ok": False, "issues": ["app/sitemap.ts missing"], "total_tools": 0, "total_blogs": 0}

    sm_txt = open(sm_path, encoding="utf-8").read()
    # Flag dynamic lastModified: now or new Date() inside returned entries
    if re.search(r"lastModified\s*:\s*(?:now\b|new\s+Date\s*\(\s*\))", sm_txt):
        issues.append("app/sitemap.ts uses dynamic lastModified (now/new Date()) which wastes crawl budget.")

    disk_tools = sorted(d for d in os.listdir(tools_dir) if os.path.isdir(os.path.join(tools_dir, d))) if os.path.isdir(tools_dir) else []
    missing_tools = [t for t in disk_tools if f'"{t}"' not in sm_txt and f"'{t}'" not in sm_txt]
    if missing_tools:
        issues.append(f"app/sitemap.ts missing {len(missing_tools)} tool(s): {', '.join(missing_tools[:5])}")

    disk_blogs: list[str] = []
    if os.path.exists(blog_path):
        btxt = open(blog_path, encoding="utf-8").read()
        disk_blogs = sorted(set(re.findall(r'^\s*"([a-z0-9-]+)":\s*\{', btxt, re.M)))
        missing_blogs = [b for b in disk_blogs if f'"{b}"' not in sm_txt and f"'{b}'" not in sm_txt]
        if missing_blogs:
            issues.append(f"app/sitemap.ts missing {len(missing_blogs)} blog(s): {', '.join(missing_blogs[:5])}")

    return {
        "ok": len(issues) == 0,
        "issues": issues,
        "total_tools": len(disk_tools),
        "total_blogs": len(disk_blogs),
    }


def audit_repo_seo_hygiene(repo_root: str) -> dict[str, Any]:
    """
    Runs PursTech's deterministic SEO hygiene suite across the live codebase:
    - Templated metadata & truncation scan on all app/tools/*/page.tsx
    - Cross-page fact consistency (stale '50+' counts in TSX & public/llms.txt, false 'no ads' claims)
    - Non-www canonical/link check + deprecated 2026 Schema check
    - Sitemap hygiene check (no dynamic lastModified + full tool/blog parity)
    - Deterministic SEO drift fingerprint for every tool page
    """
    tools_dir = os.path.join(repo_root, "app", "tools")
    tool_slugs = sorted(
        d for d in os.listdir(tools_dir) if os.path.isdir(os.path.join(tools_dir, d))
    )
    blog_path = os.path.join(repo_root, "app", "blog", "data.ts")
    blog_slugs: list[str] = []
    if os.path.exists(blog_path):
        btxt = open(blog_path, encoding="utf-8").read()
        blog_slugs = sorted(set(re.findall(r'^\s*"([a-z0-9-]+)":\s*\{', btxt, re.M)))

    metadata_issues: list[dict[str, Any]] = []
    fact_contradictions: list[dict[str, str]] = []
    schema_warnings: list[dict[str, str]] = []
    drift_map: dict[str, str] = {}

    # 1. Check core site pages + public/llms.txt for cross-page fact contradictions
    for rel_f, check_no_ads in [
        ("app/layout.tsx", True),
        ("app/client.tsx", True),
        ("app/tools/page.tsx", True),
        ("app/pro/page.tsx", False),
        ("public/llms.txt", True),
    ]:
        fp_path = os.path.join(repo_root, rel_f)
        if not os.path.exists(fp_path):
            continue
        txt_f = open(fp_path, encoding="utf-8").read()
        if "50+" in txt_f and len(tool_slugs) >= 70:
            fact_contradictions.append({
                "file": rel_f,
                "issue": f"Stale '50+' tool count found while {len(tool_slugs)} tools exist on disk.",
            })
        if check_no_ads and re.search(r"\bno ads\b", txt_f, flags=re.IGNORECASE):
            fact_contradictions.append({
                "file": rel_f,
                "issue": "Contains 'no ads' claim on free-tier page while AdSenseScript is active.",
            })
        if rel_f == "public/llms.txt" and blog_slugs:
            m_blog_hdr = re.search(r"##\s+Blog Posts\s*\((\d+)\)", txt_f)
            if m_blog_hdr and int(m_blog_hdr.group(1)) != len(blog_slugs):
                fact_contradictions.append({
                    "file": rel_f,
                    "issue": f"llms.txt lists 'Blog Posts ({m_blog_hdr.group(1)})' while {len(blog_slugs)} blogs exist in app/blog/data.ts.",
                })

    # 2. Audit all tool pages
    for slug in tool_slugs:
        page_path = os.path.join(tools_dir, slug, "page.tsx")
        if not os.path.exists(page_path):
            continue
        txt = open(page_path, encoding="utf-8").read()
        url = f"https://www.purstech.com/tools/{slug}"

        meta_slice = txt.split("openGraph:")[0] if "openGraph:" in txt else txt[:1800]
        title = _extract_ts_string(meta_slice, "title")
        desc = _extract_ts_string(meta_slice, "description")
        canon = _extract_ts_string(txt, "canonical")

        res = analyse_metadata_pair(title, desc, url=url)
        if res["flags"]:
            metadata_issues.append(res)

        if canon.startswith("https://purstech.com") or canon.startswith("http://"):
            fact_contradictions.append({
                "file": f"app/tools/{slug}/page.tsx",
                "issue": f"Non-canonical host in canonical tag: {canon}",
            })

        for dep in DEPRECATED_SCHEMA_TYPES:
            if f'"{dep}"' in txt or f"'{dep}'" in txt:
                schema_warnings.append({
                    "file": f"app/tools/{slug}/page.tsx",
                    "type": dep,
                    "note": f"Deprecated Google rich result type: {dep}",
                })

        fp = hashlib.sha256(f"{title}||{desc}||{canon}".encode("utf-8")).hexdigest()[:16]
        drift_map[f"/tools/{slug}"] = fp

    sitemap_audit = audit_sitemap_hygiene(repo_root)

    return {
        "tools_audited": len(tool_slugs),
        "blogs_audited": len(blog_slugs),
        "metadata_issue_count": len(metadata_issues),
        "high_severity_metadata": [m for m in metadata_issues if m["severity"] == "high"],
        "medium_severity_metadata": [m for m in metadata_issues if m["severity"] == "medium"],
        "metadata_issues": metadata_issues,
        "fact_contradictions": fact_contradictions,
        "schema_warnings": schema_warnings,
        "sitemap_audit": sitemap_audit,
        "drift_map": drift_map,
    }


def compute_weighted_health_score(
    hygiene: dict[str, Any],
    live_drift: dict[str, Any] | None = None,
    transport: dict[str, Any] | None = None,
    cwv: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Computes claude-seo's 0-100 weighted SEO Health Score across measurable categories:
      Technical SEO (22%), Content/Fact Hygiene (23%), On-Page Metadata (20%),
      Schema (10%), Performance/CWV (10%), AI/Agentic Readiness (10%), Sitemap/Parity (5%).
    """
    # 1. Technical SEO (22%)
    tech = 100
    if transport and not transport.get("skipped"):
        if not transport.get("https_ok", True):
            tech -= 40
        if not transport.get("apex_redirect_ok", True):
            tech -= 15
        tech -= min(25, len(transport.get("missing_headers", [])) * 8)
    if live_drift and not live_drift.get("skipped"):
        tech -= min(40, live_drift.get("critical_count", 0) * 20)
        tech -= min(15, live_drift.get("warning_count", 0) * 5)
    tech = max(0, tech)

    # 2. Content / Fact Consistency (23%)
    content = max(0, 100 - len(hygiene.get("fact_contradictions", [])) * 15)

    # 3. On-Page Metadata (20%)
    onpage = max(
        0,
        100
        - len(hygiene.get("high_severity_metadata", [])) * 10
        - len(hygiene.get("medium_severity_metadata", [])) * 4,
    )

    # 4. Schema (10%)
    schema_warns = len(hygiene.get("schema_warnings", []))
    schema = max(0, 100 - min(100, schema_warns * 3))

    # 5. Performance / CWV (10%) — use measured PSI/CrUX if available, else neutral 80
    perf = 80
    if cwv and not cwv.get("skipped") and cwv.get("avg_performance_score") is not None:
        perf = int(round(cwv["avg_performance_score"]))

    # 6. AI Search / Agentic Readiness (10%)
    ai_ready = 100
    llms_contradictions = [
        c for c in hygiene.get("fact_contradictions", []) if c.get("file") == "public/llms.txt"
    ]
    if llms_contradictions:
        ai_ready -= 20
    if cwv and cwv.get("agentic_pass_ratio") is not None:
        ai_ready = int(round(ai_ready * 0.5 + (cwv["agentic_pass_ratio"] * 100.0) * 0.5))
    ai_ready = max(0, min(100, ai_ready))

    # 7. Sitemap & Parity (5%)
    sm_issues = len((hygiene.get("sitemap_audit") or {}).get("issues", []))
    sitemap_score = max(0, 100 - sm_issues * 25)

    weighted = round(
        tech * 0.22
        + content * 0.23
        + onpage * 0.20
        + schema * 0.10
        + perf * 0.10
        + ai_ready * 0.10
        + sitemap_score * 0.05
    )

    return {
        "health_score": max(0, min(100, int(weighted))),
        "breakdown": {
            "technical": tech,
            "content": content,
            "onpage": onpage,
            "schema": schema,
            "performance": perf,
            "ai_readiness": ai_ready,
            "sitemap": sitemap_score,
        },
    }


if __name__ == "__main__":
    import json
    import sys

    root = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    report = audit_repo_seo_hygiene(root)
    score = compute_weighted_health_score(report)
    out = {k: v for k, v in report.items() if k != "drift_map"}
    out["score"] = score
    print(json.dumps(out, indent=2))
