#!/usr/bin/env python3
"""
PursTech LinkedIn Visual Template Renderer (Hardened v2)
- 6-Slide Portrait PDF Carousel (1080x1350px) matching PursTech's dark-neon brand
- Single-Image Square Card (1080x1080px) matching PursTech's Currency Converter card
- Hardened against LLM text overflow via deterministic slot clamping (_clamp)
- Loads Plus Jakarta Sans webfont in Playwright Chromium (GitHub Actions Ubuntu 24.04)
  with graceful offline/WeasyPrint fallback.
"""

from __future__ import annotations

import html
import os
import shutil
import subprocess
import tempfile
from typing import Any


def _clamp(val: Any, max_len: int) -> str:
    """Clamps text cleanly at word boundary so 1080x1350 / 1080x1080 cards never clip."""
    s = " ".join(str(val or "").strip().split())
    if len(s) <= max_len:
        return s
    cut = s[: max_len - 1].rsplit(" ", 1)[0]
    return (cut if len(cut) >= max_len // 2 else s[: max_len - 1]).rstrip(".,;:- ") + "…"


def _esc(val: Any, max_len: int | None = None) -> str:
    s = _clamp(val, max_len) if max_len else str(val or "").strip()
    return html.escape(s)


def _split_gradient_headline(text: str, highlight_phrase: str = "", max_len: int = 58) -> str:
    """Highlights the target phrase (or last 2 words) in PursTech pink->purple accent."""
    clean = _clamp(text, max_len)
    if not clean:
        return ""
    if highlight_phrase and highlight_phrase.strip().lower() in clean.lower():
        idx = clean.lower().index(highlight_phrase.strip().lower())
        end = idx + len(highlight_phrase.strip())
        before = html.escape(clean[:idx])
        mid = html.escape(clean[idx:end])
        after = html.escape(clean[end:])
        return f'{before}<span class="grad-text">{mid}</span>{after}'
    words = clean.split()
    if len(words) <= 2:
        return f'<span class="grad-text">{html.escape(clean)}</span>'
    split_at = max(1, len(words) - 2)
    return f'{html.escape(" ".join(words[:split_at]))} <span class="grad-text">{html.escape(" ".join(words[split_at:]))}</span>'


GOOGLE_FONTS_LINK = (
    '<link rel="preconnect" href="https://fonts.googleapis.com">'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
    '<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">'
)

CAROUSEL_CSS = """
@page {
  size: 1080px 1350px;
  margin: 0;
}
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
html, body {
  width: 1080px;
  background: #0A0A14;
  color: #FFFFFF;
  font-family: 'Plus Jakarta Sans', 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
.slide {
  position: relative;
  width: 1080px;
  height: 1350px;
  background-color: #0A0A14;
  background-image:
    radial-gradient(circle at 75% 22%, rgba(139, 92, 246, 0.22) 0%, rgba(10, 10, 20, 0) 48%),
    radial-gradient(circle at 22% 78%, rgba(236, 72, 153, 0.16) 0%, rgba(10, 10, 20, 0) 46%),
    radial-gradient(circle at 50% 50%, rgba(6, 182, 212, 0.06) 0%, rgba(10, 10, 20, 0) 60%),
    radial-gradient(rgba(255, 255, 255, 0.055) 1.2px, transparent 1.2px);
  background-size: 100% 100%, 100% 100%, 100% 100%, 34px 34px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 72px 76px 64px 76px;
  page-break-after: always;
  break-after: page;
}
.slide:last-child {
  page-break-after: auto;
  break-after: auto;
}
.top-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 9px;
  background: linear-gradient(90deg, #06B6D4 0%, #8B5CF6 52%, #EC4899 100%);
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 2;
}
.brand {
  font-size: 38px;
  font-weight: 800;
  letter-spacing: -0.03em;
  display: flex;
  align-items: center;
  gap: 2px;
}
.brand .purs { color: #FFFFFF; }
.brand .tech {
  background: linear-gradient(90deg, #8B5CF6 0%, #38BDF8 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.pill {
  padding: 13px 28px;
  border-radius: 999px;
  border: 2px solid rgba(236, 72, 153, 0.65);
  background: rgba(236, 72, 153, 0.10);
  color: #F472B6;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.10em;
  text-transform: uppercase;
}
.grad-text {
  background: linear-gradient(90deg, #EC4899 0%, #A855F7 55%, #8B5CF6 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}
.body {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 34px;
  z-index: 2;
  padding: 20px 0;
}
.eyebrow {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #38BDF8;
}
.cover-title {
  font-size: 76px;
  font-weight: 800;
  line-height: 1.09;
  letter-spacing: -0.035em;
  color: #FFFFFF;
}
.cover-sub {
  font-size: 32px;
  line-height: 1.45;
  color: #CBD5E1;
  max-width: 880px;
  font-weight: 400;
}
.stat-card {
  margin-top: 8px;
  background: rgba(18, 18, 36, 0.85);
  border: 1.5px solid rgba(139, 92, 246, 0.35);
  border-radius: 26px;
  padding: 32px 36px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
}
.stat-val {
  font-size: 52px;
  font-weight: 800;
  background: linear-gradient(90deg, #06B6D4 0%, #A855F7 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  white-space: nowrap;
}
.stat-desc {
  font-size: 24px;
  line-height: 1.4;
  color: #E2E8F0;
}
.step-row {
  display: flex;
  align-items: center;
  gap: 22px;
}
.step-num {
  width: 82px;
  height: 82px;
  border-radius: 22px;
  background: linear-gradient(135deg, rgba(236, 72, 153, 0.25), rgba(139, 92, 246, 0.28));
  border: 2px solid rgba(236, 72, 153, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 35px;
  font-weight: 800;
  color: #F472B6;
  flex-shrink: 0;
}
.slide-title {
  font-size: 56px;
  font-weight: 800;
  line-height: 1.14;
  letter-spacing: -0.03em;
}
.point-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.point-card {
  background: rgba(18, 18, 36, 0.86);
  border: 1.5px solid rgba(148, 163, 184, 0.16);
  border-left: 5px solid #8B5CF6;
  border-radius: 20px;
  padding: 26px 30px;
  font-size: 28px;
  line-height: 1.42;
  color: #E2E8F0;
}
.friction-pill {
  align-self: flex-start;
  padding: 14px 26px;
  border-radius: 14px;
  background: rgba(244, 63, 94, 0.14);
  border: 1.5px solid rgba(244, 63, 94, 0.45);
  color: #FDA4AF;
  font-size: 22px;
  font-weight: 700;
}
.compare-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 26px;
}
.cmp-box {
  border-radius: 26px;
  padding: 32px 28px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.cmp-old {
  background: rgba(24, 18, 34, 0.85);
  border: 1.5px solid rgba(244, 63, 94, 0.35);
}
.cmp-new {
  background: linear-gradient(160deg, rgba(16, 36, 44, 0.92), rgba(20, 20, 44, 0.95));
  border: 2px solid rgba(34, 197, 94, 0.65);
  box-shadow: 0 0 40px rgba(34, 197, 94, 0.15);
}
.cmp-label {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.cmp-old .cmp-label { color: #FB7185; }
.cmp-new .cmp-label { color: #4ADE80; }
.cmp-item {
  font-size: 25px;
  line-height: 1.38;
  color: #E2E8F0;
}
.tool-spotlight {
  background: rgba(18, 18, 36, 0.92);
  border: 1.5px solid rgba(6, 182, 212, 0.5);
  border-radius: 22px;
  padding: 26px 32px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}
.tool-name {
  font-size: 31px;
  font-weight: 800;
  color: #FFFFFF;
}
.tool-sub {
  font-size: 21px;
  color: #94A3B8;
  margin-top: 6px;
}
.free-badge {
  padding: 12px 24px;
  border-radius: 999px;
  background: rgba(34, 197, 94, 0.16);
  border: 1.5px solid rgba(34, 197, 94, 0.6);
  color: #4ADE80;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: 0.06em;
  white-space: nowrap;
}
.cta-box {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.22), rgba(236, 72, 153, 0.20));
  border: 2px solid rgba(168, 85, 247, 0.6);
  border-radius: 28px;
  padding: 40px 42px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.cta-main {
  font-size: 35px;
  font-weight: 800;
  color: #FFFFFF;
  line-height: 1.3;
}
.cta-sub {
  font-size: 24px;
  color: #CBD5E1;
  line-height: 1.45;
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
}
.chip {
  padding: 12px 22px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 21px;
  font-weight: 600;
  color: #E2E8F0;
}
.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 24px;
  border-top: 1px solid rgba(148, 163, 184, 0.16);
  z-index: 2;
}
.footer-url {
  font-size: 26px;
  font-weight: 700;
  color: #E2E8F0;
  letter-spacing: -0.01em;
}
.footer-url .arrow {
  color: #8B5CF6;
  margin-right: 8px;
}
.swipe {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.10em;
  color: #22D3EE;
  text-transform: uppercase;
}
.dots {
  display: flex;
  gap: 10px;
  align-items: center;
}
.dot {
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.30);
}
.dot.active {
  width: 34px;
  background: linear-gradient(90deg, #06B6D4, #EC4899);
}
"""

WEASYPRINT_COMPAT_CSS = """
.brand .tech { background: none !important; color: #8B5CF6 !important; }
.grad-text { background: none !important; color: #EC4899 !important; }
.stat-val { background: none !important; color: #22D3EE !important; }
.title-line-2 { background: none !important; color: #EC4899 !important; }
"""


def _dots_html(active_idx: int, total: int = 6) -> str:
    return "".join(
        f'<span class="dot{" active" if i == active_idx else ""}"></span>'
        for i in range(1, total + 1)
    )


def build_carousel_html(data: dict[str, Any], weasyprint_compat: bool = False) -> str:
    """Builds the 6-slide HTML document with hard character clamping on every slot."""
    badge = _esc(data.get("community_badge", "WORKFLOW GUIDE"), 24)
    cover = data.get("slide_1_cover", {})
    steps = data.get("slides_2_to_4_steps", [])[:3]
    while len(steps) < 3:
        steps.append({"step_num": f"0{len(steps)+1}", "title": "Manual Step", "points": ["Complete the standard workflow carefully."], "friction_note": "Takes extra manual effort"})
    shortcut = data.get("slide_5_shortcut", {})
    cta = data.get("slide_6_cta", {})

    def header_html() -> str:
        return (
            '<div class="header">'
            '  <div class="brand"><span class="purs">Purs</span><span class="tech">Tech</span></div>'
            f'  <div class="pill">{badge}</div>'
            '</div>'
        )

    def footer_html(slide_idx: int, right_label: str = "SWIPE →") -> str:
        return (
            '<div class="footer">'
            '  <div class="footer-url"><span class="arrow">→</span>purstech.com</div>'
            f'  <div class="dots">{_dots_html(slide_idx, 6)}</div>'
            f'  <div class="swipe">{_esc(right_label, 18)}</div>'
            '</div>'
        )

    slides_html: list[str] = []

    s1_title = _split_gradient_headline(
        cover.get("headline", "Stop Wasting Hours on Manual Work"),
        cover.get("highlight_phrase", ""),
        max_len=58,
    )
    slides_html.append(f"""
    <section class="slide">
      <div class="top-bar"></div>
      {header_html()}
      <div class="body">
        <div class="eyebrow">{_esc(cover.get("eyebrow", "PRACTICAL PLAYBOOK · 6 SLIDES"), 36)}</div>
        <h1 class="cover-title">{s1_title}</h1>
        <p class="cover-sub">{_esc(cover.get("subheadline", "Here is the exact manual workflow teams use—and the 10-second shortcut at the end."), 135)}</p>
        <div class="stat-card">
          <div class="stat-val">{_esc(cover.get("stat_value", "10×"), 16)}</div>
          <div class="stat-desc">{_esc(cover.get("stat_label", "Faster execution when you eliminate repetitive desktop round-trips."), 95)}</div>
        </div>
      </div>
      {footer_html(1, "SWIPE →")}
    </section>
    """)

    for idx, step in enumerate(steps, start=2):
        step_num = _esc(step.get("step_num", f"0{idx - 1}"), 4)
        st_title = _split_gradient_headline(step.get("title", f"Step {idx - 1}"), step.get("highlight_phrase", ""), max_len=48)
        pts = step.get("points", [])[:3]
        pts_html = "".join(f'<div class="point-card">{_esc(p, 108)}</div>' for p in pts)
        friction = _esc(step.get("friction_note", ""), 72)
        friction_html = f'<div class="friction-pill">⚠ {friction}</div>' if friction else ""
        slides_html.append(f"""
        <section class="slide">
          <div class="top-bar"></div>
          {header_html()}
          <div class="body">
            <div class="step-row">
              <div class="step-num">{step_num}</div>
              <div class="eyebrow">{_esc(step.get("eyebrow", f"MANUAL WORKFLOW · STEP {idx - 1} OF 3"), 38)}</div>
            </div>
            <h2 class="slide-title">{st_title}</h2>
            <div class="point-list">{pts_html}</div>
            {friction_html}
          </div>
          {footer_html(idx, "SWIPE →")}
        </section>
        """)

    s5_title = _split_gradient_headline(
        shortcut.get("headline", "Or Skip All 3 Steps in Your Browser"),
        shortcut.get("highlight_phrase", "In Your Browser"),
        max_len=52,
    )
    old_items = "".join(f'<div class="cmp-item">✕ {_esc(x, 58)}</div>' for x in shortcut.get("manual_way", [])[:3])
    new_items = "".join(f'<div class="cmp-item">✓ {_esc(x, 58)}</div>' for x in shortcut.get("purstech_way", [])[:3])
    slides_html.append(f"""
    <section class="slide">
      <div class="top-bar"></div>
      {header_html()}
      <div class="body">
        <div class="eyebrow">THE 10-SECOND SHORTCUT</div>
        <h2 class="slide-title">{s5_title}</h2>
        <div class="compare-grid">
          <div class="cmp-box cmp-old">
            <div class="cmp-label">MANUAL WORKFLOW</div>
            {old_items}
          </div>
          <div class="cmp-box cmp-new">
            <div class="cmp-label">PURSTECH SHORTCUT</div>
            {new_items}
          </div>
        </div>
        <div class="tool-spotlight">
          <div>
            <div class="tool-name">{_esc(shortcut.get("tool_name", "Free PursTech Utility"), 38)}</div>
            <div class="tool-sub">{_esc(shortcut.get("tool_tagline", "Runs 100% locally in your browser · No signup · No file uploads"), 74)}</div>
          </div>
          <div class="free-badge">100% FREE</div>
        </div>
      </div>
      {footer_html(5, "SWIPE →")}
    </section>
    """)

    s6_title = _split_gradient_headline(
        cta.get("headline", "Save This Workflow for Next Time"),
        cta.get("highlight_phrase", "Next Time"),
        max_len=48,
    )
    chips = "".join(
        f'<span class="chip">{_esc(c, 28)}</span>'
        for c in cta.get("trust_chips", ["74+ Free Browser Tools", "Zero Login", "100% Client-Side Privacy"])[:4]
    )
    slides_html.append(f"""
    <section class="slide">
      <div class="top-bar"></div>
      {header_html()}
      <div class="body">
        <div class="eyebrow">DIRECT LINK IN COMMENTS</div>
        <h2 class="cover-title">{s6_title}</h2>
        <div class="cta-box">
          <div class="cta-main">{_esc(cta.get("cta_headline", "Direct tool link + full guide are in the first comment below 👇"), 92)}</div>
          <div class="cta-sub">{_esc(cta.get("cta_subtext", "Follow PursTech for daily practical workflows that save hours without paid subscriptions."), 110)}</div>
        </div>
        <div class="chip-row">{chips}</div>
      </div>
      {footer_html(6, "SAVE & FOLLOW")}
    </section>
    """)

    fonts_tag = "" if weasyprint_compat else GOOGLE_FONTS_LINK
    extra = WEASYPRINT_COMPAT_CSS if weasyprint_compat else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
{fonts_tag}
<style>{CAROUSEL_CSS}{extra}</style>
</head>
<body>
{"".join(slides_html)}
</body>
</html>"""


SINGLE_CARD_CSS = """
@page {
  size: 1080px 1080px;
  margin: 0;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 1080px;
  height: 1080px;
  overflow: hidden;
  background: #0A0A14;
  color: #FFFFFF;
  font-family: 'Plus Jakarta Sans', 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
}
.card {
  position: relative;
  width: 1080px;
  height: 1080px;
  background-color: #0A0A14;
  background-image:
    radial-gradient(circle at 52% 40%, rgba(236, 72, 153, 0.16) 0%, rgba(10, 10, 20, 0) 48%),
    radial-gradient(circle at 78% 18%, rgba(139, 92, 246, 0.18) 0%, rgba(10, 10, 20, 0) 45%),
    radial-gradient(rgba(255, 255, 255, 0.05) 1.2px, transparent 1.2px);
  background-size: 100% 100%, 100% 100%, 34px 34px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 68px 80px 58px 80px;
}
.top-bar {
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 9px;
  background: linear-gradient(90deg, #06B6D4 0%, #8B5CF6 52%, #EC4899 100%);
}
.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}
.brand {
  font-size: 40px;
  font-weight: 800;
  letter-spacing: -0.03em;
}
.brand .purs { color: #FFFFFF; }
.brand .tech {
  background: linear-gradient(90deg, #8B5CF6 0%, #6366F1 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.eyebrow {
  margin-top: 12px;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #94A3B8;
  text-transform: uppercase;
}
.pill {
  padding: 15px 30px;
  border-radius: 999px;
  border: 2px solid rgba(236, 72, 153, 0.65);
  background: rgba(236, 72, 153, 0.08);
  color: #F472B6;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 0.10em;
  text-transform: uppercase;
}
.title-wrap {
  margin-top: 14px;
}
.title-line-1 {
  font-size: 84px;
  font-weight: 800;
  line-height: 1.04;
  letter-spacing: -0.035em;
  color: #FFFFFF;
}
.title-line-2 {
  font-size: 84px;
  font-weight: 800;
  line-height: 1.07;
  letter-spacing: -0.035em;
  background: linear-gradient(90deg, #F43F5E 0%, #EC4899 45%, #8B5CF6 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.widget {
  background: rgba(16, 16, 30, 0.88);
  border: 1.5px solid rgba(148, 163, 184, 0.18);
  border-radius: 28px;
  padding: 40px 38px 34px 38px;
  display: flex;
  flex-direction: column;
  gap: 30px;
  box-shadow: 0 28px 65px rgba(0, 0, 0, 0.5);
}
.io-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}
.io-box {
  flex: 1;
  background: rgba(34, 18, 44, 0.65);
  border: 1.5px solid rgba(236, 72, 153, 0.32);
  border-radius: 20px;
  padding: 34px 24px;
  text-align: center;
}
.io-main {
  font-size: 44px;
  font-weight: 800;
  color: #FFFFFF;
  letter-spacing: -0.02em;
}
.io-sub {
  margin-top: 8px;
  font-size: 22px;
  color: #94A3B8;
}
.swap-circle {
  width: 82px;
  height: 82px;
  border-radius: 999px;
  background: linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%);
  box-shadow: 0 0 32px rgba(236, 72, 153, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36px;
  font-weight: 800;
  color: #FFFFFF;
  flex-shrink: 0;
}
.tags-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}
.tag {
  padding: 11px 22px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1.5px solid rgba(148, 163, 184, 0.22);
  font-size: 20px;
  font-weight: 600;
  color: #CBD5E1;
}
.status-line {
  text-align: center;
  font-size: 21px;
  font-weight: 800;
  letter-spacing: 0.10em;
  color: #FB7185;
  text-transform: uppercase;
}
.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.footer-left {
  font-size: 32px;
  font-weight: 800;
  color: #FFFFFF;
  letter-spacing: -0.02em;
}
.footer-left .arrow {
  color: #94A3B8;
  margin-right: 10px;
  font-weight: 600;
}
.footer-right {
  font-size: 29px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #22C55E;
}
"""


def build_single_card_html(data: dict[str, Any], weasyprint_compat: bool = False) -> str:
    """Builds the 1080x1080 single-image card with hard slot clamping."""
    tags = data.get("feature_chips", ["NO LOGIN", "PRIVATE", "INSTANT", "BROWSER-ONLY"])[:6]
    tags_html = "".join(f'<span class="tag">{_esc(t, 18)}</span>' for t in tags)
    fonts_tag = "" if weasyprint_compat else GOOGLE_FONTS_LINK
    extra = WEASYPRINT_COMPAT_CSS if weasyprint_compat else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
{fonts_tag}
<style>{SINGLE_CARD_CSS}{extra}</style>
</head>
<body>
  <div class="card">
    <div class="top-bar"></div>
    <div>
      <div class="header">
        <div>
          <div class="brand"><span class="purs">Purs</span><span class="tech">Tech</span></div>
          <div class="eyebrow">{_esc(data.get("eyebrow", "FREE TOOL"), 22)}</div>
        </div>
        <div class="pill">{_esc(data.get("community_badge", "DEV TOOLS"), 22)}</div>
      </div>
      <div class="title-wrap">
        <div class="title-line-1">{_esc(data.get("title_line_1", "Image to"), 16)}</div>
        <div class="title-line-2">{_esc(data.get("title_line_2", "Excel OCR"), 16)}</div>
      </div>
    </div>

    <div class="widget">
      <div class="io-row">
        <div class="io-box">
          <div class="io-main">{_esc(data.get("left_box_main", "PNG / JPG"), 12)}</div>
          <div class="io-sub">{_esc(data.get("left_box_sub", "Screenshot Table"), 22)}</div>
        </div>
        <div class="swap-circle">⇄</div>
        <div class="io-box">
          <div class="io-main">{_esc(data.get("right_box_main", "XLS / CSV"), 12)}</div>
          <div class="io-sub">{_esc(data.get("right_box_sub", "Editable Sheet"), 22)}</div>
        </div>
      </div>
      <div class="tags-row">{tags_html}</div>
      <div class="status-line">• {_esc(data.get("status_line", "100% IN-BROWSER · ZERO UPLOAD"), 42)}</div>
    </div>

    <div class="footer">
      <div class="footer-left"><span class="arrow">→</span>purstech.com</div>
      <div class="footer-right">100% FREE</div>
    </div>
  </div>
</body>
</html>"""


def _load_playwright_content(page: Any, html_str: str) -> None:
    try:
        page.set_content(html_str, wait_until="networkidle", timeout=15000)
        page.evaluate("() => document.fonts.ready")
    except Exception:
        page.set_content(html_str, wait_until="load", timeout=15000)


def render_carousel_pdf(data: dict[str, Any], out_pdf_path: str) -> str:
    """Renders 6-slide 1080x1350 PDF using Playwright (preferred) or WeasyPrint fallback."""
    os.makedirs(os.path.dirname(os.path.abspath(out_pdf_path)), exist_ok=True)

    try:
        from playwright.sync_api import sync_playwright  # type: ignore

        html_str = build_carousel_html(data, weasyprint_compat=False)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1080, "height": 1350})
            _load_playwright_content(page, html_str)
            page.pdf(
                path=out_pdf_path,
                width="1080px",
                height="1350px",
                print_background=True,
                margin={"top": "0px", "right": "0px", "bottom": "0px", "left": "0px"},
            )
            browser.close()
        return out_pdf_path
    except ImportError:
        pass

    try:
        import weasyprint  # type: ignore

        html_str = build_carousel_html(data, weasyprint_compat=True)
        weasyprint.HTML(string=html_str).write_pdf(out_pdf_path)
        return out_pdf_path
    except ImportError as e:
        raise RuntimeError("Install playwright (`pip install playwright && playwright install chromium`) or weasyprint.") from e


def render_single_card_png(data: dict[str, Any], out_png_path: str) -> str:
    """Renders 1080x1080 PNG card using Playwright (preferred) or WeasyPrint + pdftoppm fallback."""
    os.makedirs(os.path.dirname(os.path.abspath(out_png_path)), exist_ok=True)

    try:
        from playwright.sync_api import sync_playwright  # type: ignore

        html_str = build_single_card_html(data, weasyprint_compat=False)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1080, "height": 1080}, device_scale_factor=1)
            _load_playwright_content(page, html_str)
            page.screenshot(path=out_png_path, full_page=False)
            browser.close()
        return out_png_path
    except ImportError:
        pass

    try:
        import weasyprint  # type: ignore

        html_str = build_single_card_html(data, weasyprint_compat=True)
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp_pdf = tmp.name
        try:
            weasyprint.HTML(string=html_str).write_pdf(tmp_pdf)
            pdftoppm = shutil.which("pdftoppm")
            if not pdftoppm:
                raise RuntimeError("pdftoppm required for WeasyPrint PNG fallback; install playwright instead.")
            prefix = os.path.splitext(out_png_path)[0]
            res = subprocess.run(
                [pdftoppm, "-png", "-r", "96", "-singlefile", tmp_pdf, prefix],
                capture_output=True,
                text=True,
                timeout=30,
            )
            if res.returncode != 0 or not os.path.exists(out_png_path):
                raise RuntimeError(f"pdftoppm failed: {res.stderr[:200]}")
            return out_png_path
        finally:
            if os.path.exists(tmp_pdf):
                os.remove(tmp_pdf)
    except ImportError as e:
        raise RuntimeError("Install playwright (`pip install playwright && playwright install chromium`) or weasyprint.") from e
