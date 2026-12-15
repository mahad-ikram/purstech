"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Why does Google truncate titles by pixels instead of character count?",
    "a": "Google renders desktop titles in proportional 20px Arial up to ~580–600px wide, so wide letters like W and M take far more horizontal space than i or l."
  },
  {
    "q": "What is the ideal meta description length for 2026–2027?",
    "a": "Aim for 140–155 characters (under 920px on desktop) and place your core hook inside the first 120 characters for mobile searchers."
  },
  {
    "q": "Why does Google sometimes rewrite my title tag anyway?",
    "a": "Google rewrites titles when they are overly long, keyword-stuffed, missing the page H1 topic, or mismatched with the user's query intent."
  },
  {
    "q": "Should I include the year (2026 or 2027) in my SEO title?",
    "a": "Yes for comparison guides, benchmarks, and software roundups where searchers specifically want up-to-date recommendations."
  },
  {
    "q": "How do I pair SERP optimization with Schema markup?",
    "a": "After perfecting your title and meta description here, generate Article or FAQPage JSON-LD in PursTech Schema.org Builder to strengthen rich snippet eligibility."
  }
];

function measureCanvasPx(text: string, font: string): number {
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.font = font;
      return Math.round(ctx.measureText(text).width);
    }
  }
  const size = font.includes("20px") ? 20 : 14;
  let px = 0;
  for (const ch of text) {
    if ("ilI1.,|:;'!".includes(ch)) px += size * 0.28;
    else if ("mwMW@%".includes(ch)) px += size * 0.85;
    else if (ch === " ") px += size * 0.28;
    else if (ch >= "A" && ch <= "Z") px += size * 0.66;
    else px += size * 0.54;
  }
  return Math.round(px);
}

function highlightQuery(text: string, query: string): React.ReactNode {
  const terms = query.trim().split(/\s+/).filter((w) => w.length >= 2);
  if (terms.length === 0) return text;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(re);
  return parts.map((part, i) =>
    terms.some((t) => t.toLowerCase() === part.toLowerCase()) ? (
      <strong key={i} className="font-bold">{part}</strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

export default function SerpPreviewClient() {
  useTrackTool("serp-preview", "seo");

  const [title, setTitle] = useState("70+ Free Online Tools — No Login, No Limits | PursTech");
  const [desc, setDesc] = useState("Run 70+ free browser-based PDF, AI image, SEO, developer, and finance tools locally with zero uploads and zero signups.");
  const [url, setUrl] = useState("https://www.purstech.com/tools");
  const [siteName, setSiteName] = useState("PursTech");
  const [query, setQuery] = useState("free online tools");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [serpTheme, setSerpTheme] = useState<"light" | "dark">("light");
  const [showDate, setShowDate] = useState(true);
  const [showRating, setShowRating] = useState(true);
  const [showAio, setShowAio] = useState(false);
  const [showSitelinks, setShowSitelinks] = useState(false);
  const [copied, setCopied] = useState(false);
  const [titlePx, setTitlePx] = useState(490);
  const [descPx, setDescPx] = useState(740);

  useEffect(() => {
    setTitlePx(measureCanvasPx(title, "400 20px Arial, sans-serif"));
    setDescPx(measureCanvasPx(desc, "400 14px Arial, sans-serif"));
  }, [title, desc]);

  const maxTitlePx = device === "desktop" ? 580 : 540;
  const maxDescPx = device === "desktop" ? 920 : 680;
  const titleOver = titlePx > maxTitlePx;
  const descOver = descPx > maxDescPx;

  const ctrAudit = useMemo(() => {
    const checks: { label: string; ok: boolean; pts: number }[] = [
      { label: "Title fits under pixel cap", ok: titlePx >= 260 && !titleOver, pts: 25 },
      { label: "Meta description fits under pixel cap", ok: descPx >= 420 && !descOver, pts: 20 },
      { label: "Focus query appears in title", ok: query.trim().length > 0 && title.toLowerCase().includes(query.trim().toLowerCase().split(/\s+/)[0]), pts: 20 },
      { label: "Contains number, bracket, or year hook", ok: /\d|202[5-9]|\[|\(/.test(title), pts: 15 },
      { label: "Action / benefit verb in description", ok: /\b(free|run|build|create|download|test|check|learn|compare|convert|generate|instant)\b/i.test(desc), pts: 20 },
    ];
    const score = checks.reduce((s, c) => s + (c.ok ? c.pts : 0), 0);
    return { score, checks };
  }, [title, desc, query, titlePx, descPx, titleOver, descOver]);

  let displayBreadcrumb = url;
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    const segs = u.pathname.split("/").filter(Boolean);
    displayBreadcrumb = `${u.origin}${segs.length ? " › " + segs.join(" › ") : ""}`;
  } catch {
    displayBreadcrumb = url;
  }

  const metaHtml = `<title>${title}</title>\n<meta name="description" content="${desc.replace(/"/g, "&quot;")}" />\n<link rel="canonical" href="${url}" />`;

  const copyMeta = () => {
    navigator.clipboard.writeText(metaHtml);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white flex flex-col overflow-x-hidden">
      <nav className="sticky top-0 z-40 h-16 border-b border-white/5 bg-[#0A0A14]/90 backdrop-blur-xl w-full">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <span className="text-xl font-black tracking-tight text-white">Purs<span className="text-[#6C3AFF]">Tech</span></span>
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30">70+ Tools</span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-semibold text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">← All Tools</Link>
            <Link href="/blog" className="px-3 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-white transition-colors">Guides 📖</Link>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-10 min-w-0">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-5 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-gray-300 transition-colors">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-300 transition-colors">Tools</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300 font-medium">Google SERP &amp; Snippet Previewer</span>
        </nav>

        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🔎 Canvas Pixel-Accurate SERP + AI Overview + CTR Scorer
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Google SERP &amp; Snippet Previewer</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Measure real Arial pixel widths via HTML5 Canvas, simulate Google AI Overview push-down, test query keyword bolding, and audit your live CTR score on Desktop and Mobile.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-gray-400 font-bold">SEO Title Tag</label>
                <span className={titleOver ? "text-red-400 font-bold" : "text-emerald-400 font-bold"}>{title.length} chars · {titlePx}px / {maxTitlePx}px</span>
              </div>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2.5 text-white" />
              <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className={`h-full transition-all ${titleOver ? "bg-red-500" : "bg-emerald-400"}`} style={{ width: `${Math.min(100, Math.round((titlePx / maxTitlePx) * 100))}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-gray-400 font-bold">Meta Description</label>
                <span className={descOver ? "text-red-400 font-bold" : "text-emerald-400 font-bold"}>{desc.length} chars · {descPx}px / {maxDescPx}px</span>
              </div>
              <textarea rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2.5 text-white" />
              <div className="mt-1.5 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className={`h-full transition-all ${descOver ? "bg-red-500" : "bg-emerald-400"}`} style={{ width: `${Math.min(100, Math.round((descPx / maxDescPx) * 100))}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-gray-400 font-bold mb-1">Site Name</label>
                <input value={siteName} onChange={(e) => setSiteName(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
              </div>
              <div>
                <label className="block text-gray-400 font-bold mb-1">Bold Query Keyword</label>
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. free pdf signer" className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
              </div>
            </div>

            <div>
              <label className="block text-gray-400 font-bold mb-1">Canonical Page URL</label>
              <input value={url} onChange={(e) => setUrl(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white font-mono" />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-gray-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showDate} onChange={(e) => setShowDate(e.target.checked)} className="accent-[#6C3AFF]" />
                Publish Date
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showRating} onChange={(e) => setShowRating(e.target.checked)} className="accent-[#6C3AFF]" />
                Rich Star Rating
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showAio} onChange={(e) => setShowAio(e.target.checked)} className="accent-[#6C3AFF]" />
                AI Overview Above
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={showSitelinks} onChange={(e) => setShowSitelinks(e.target.checked)} className="accent-[#6C3AFF]" />
                Mini Sitelinks
              </label>
            </div>

            <button onClick={copyMeta} className="w-full py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] text-white font-bold transition">
              {copied ? "✓ Copied HTML Meta Tags!" : "Copy Ready HTML Meta Tags"}
            </button>
          </div>

          <div className="lg:col-span-7 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Live Google Search Preview</span>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <button onClick={() => setDevice("desktop")} className={`px-3 py-1 rounded-lg font-bold ${device === "desktop" ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400"}`}>Desktop</button>
                <button onClick={() => setDevice("mobile")} className={`px-3 py-1 rounded-lg font-bold ${device === "mobile" ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400"}`}>Mobile</button>
                <button onClick={() => setSerpTheme(serpTheme === "light" ? "dark" : "light")} className="px-3 py-1 rounded-lg font-bold bg-[#0A0A14] text-gray-300 border border-white/10">
                  {serpTheme === "light" ? "🌙 Dark SERP" : "☀️ Light SERP"}
                </button>
              </div>
            </div>

            <div className={`rounded-xl p-5 space-y-4 transition-colors ${serpTheme === "light" ? "bg-white text-[#202124]" : "bg-[#1f1f1f] text-[#e8eaed]"} ${device === "mobile" ? "max-w-[380px] mx-auto border border-white/20" : "w-full"}`}>
              {showAio && (
                <div className={`rounded-xl p-3.5 text-xs border ${serpTheme === "light" ? "bg-indigo-50/80 border-indigo-200 text-[#202124]" : "bg-[#282a36] border-indigo-500/30 text-[#e8eaed]"}`}>
                  <div className="font-bold text-[#6C3AFF] mb-1">✨ AI Overview (Simulated Above-the-Fold Push)</div>
                  <p className="opacity-80 leading-relaxed">
                    Google AI Overview occupies ~180–260px above organic rank #1 for informational queries. Strong titles with numbers, freshness, and clear utility lift clicks below AI answers.
                  </p>
                </div>
              )}

              <div>
                <div className="flex items-center gap-2.5 mb-1.5">
                  <div className="w-7 h-7 rounded-full bg-[#6C3AFF] text-white text-xs font-black flex items-center justify-center flex-shrink-0">
                    {(siteName || "P").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 leading-tight">
                    <div className={`text-xs font-medium truncate ${serpTheme === "light" ? "text-[#202124]" : "text-[#dadce0]"}`}>{siteName || "Website"}</div>
                    <div className={`text-[11px] truncate ${serpTheme === "light" ? "text-[#4d5156]" : "text-[#bdc1c6]"}`}>{displayBreadcrumb}</div>
                  </div>
                </div>

                <div className={`text-[20px] leading-[1.3] font-normal hover:underline cursor-pointer mb-1 ${serpTheme === "light" ? "text-[#1a0dab]" : "text-[#8ab4f8]"} ${titleOver ? "line-clamp-1" : ""}`} style={{ fontFamily: "Arial, sans-serif" }}>
                  {title || "Enter an SEO title..."}
                </div>

                {showRating && (
                  <div className={`text-xs mb-1 flex items-center gap-1.5 ${serpTheme === "light" ? "text-[#4d5156]" : "text-[#bdc1c6]"}`}>
                    <span className="text-amber-500">★★★★★</span>
                    <span>Rating: 4.9 · 1,240 votes · Free</span>
                  </div>
                )}

                <div className={`text-[14px] leading-[1.58] ${serpTheme === "light" ? "text-[#4d5156]" : "text-[#bdc1c6]"} ${descOver ? "line-clamp-2" : ""}`} style={{ fontFamily: "Arial, sans-serif" }}>
                  {showDate && <span className="opacity-75">Dec 3, 2026 — </span>}
                  {highlightQuery(desc || "Enter a meta description...", query)}
                </div>

                {showSitelinks && (
                  <div className={`mt-2.5 pt-2 border-t flex flex-wrap gap-x-4 gap-y-1 text-xs ${serpTheme === "light" ? "border-gray-200 text-[#1a0dab]" : "border-white/10 text-[#8ab4f8]"}`}>
                    <span className="hover:underline cursor-pointer">All Free Tools</span>
                    <span className="hover:underline cursor-pointer">PDF Utilities</span>
                    <span className="hover:underline cursor-pointer">AI Image Studio</span>
                    <span className="hover:underline cursor-pointer">SEO Guides</span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-300">Live CTR Optimization Score</span>
                <span className={`px-2.5 py-0.5 rounded-full font-black ${ctrAudit.score >= 80 ? "bg-emerald-500/20 text-emerald-300" : ctrAudit.score >= 60 ? "bg-amber-500/20 text-amber-300" : "bg-red-500/20 text-red-300"}`}>
                  {ctrAudit.score} / 100
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {ctrAudit.checks.map((c) => (
                  <div key={c.label} className="flex items-center gap-2 text-[11px]">
                    <span className={c.ok ? "text-emerald-400" : "text-amber-400"}>{c.ok ? "✓" : "!"}</span>
                    <span className={c.ok ? "text-gray-300" : "text-gray-500"}>{c.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* 4-Step How-To Guide */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Enter Title & Description</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Type your SEO title tag, meta description, and canonical page URL.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Check Pixel Width Meters</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Keep titles under ~580px (green) and meta descriptions under ~920px to prevent clipping.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Toggle Desktop & Mobile</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Switch viewports to verify how Google wraps your snippet on smartphones.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Refine for Higher CTR</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Front-load your keyword, year (2026–2027), and primary benefit in the first 45 chars.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Google Search SERP Pixel Width & Truncation Reference (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Snippet Element</th><th className="py-2.5 px-3 text-left font-bold text-white">Desktop Limit</th><th className="py-2.5 px-3 text-left font-bold text-white">Mobile Limit</th><th className="py-2.5 px-3 text-left font-bold text-white">Ideal Length</th><th className="py-2.5 px-3 text-left font-bold text-white">CTR Best Practice</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Title Tag</td><td className="py-2.5 px-3 text-gray-300">~580–600 px</td><td className="py-2.5 px-3 text-gray-300">~55–60 chars (2 lines)</td><td className="py-2.5 px-3 text-gray-300">50–60 chars</td><td className="py-2.5 px-3 text-gray-300">Put primary keyword + benefit before pixel 420</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Meta Description</td><td className="py-2.5 px-3 text-gray-300">~920 px</td><td className="py-2.5 px-3 text-gray-300">~680 px (~120 chars)</td><td className="py-2.5 px-3 text-gray-300">140–155 chars</td><td className="py-2.5 px-3 text-gray-300">Answer the query directly in sentence 1</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">URL Breadcrumb</td><td className="py-2.5 px-3 text-gray-300">~380 px</td><td className="py-2.5 px-3 text-gray-300">Domain + 2 segments</td><td className="py-2.5 px-3 text-gray-300">Short hyphenated</td><td className="py-2.5 px-3 text-gray-300">Avoid dates or query parameters in slugs</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Pixel Width vs. Character Count: Why Titles Get Cut Off on Google</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Many SEO checklists tell you to keep titles under 60 characters—yet a 55-character title full of uppercase letters and wide glyphs like W or M will still get clipped with '...' on Google Desktop, while a 64-character title with narrow letters like i, l, and t fits cleanly.</p>
          <p className="text-sm text-gray-400 leading-relaxed">That is because Google measures desktop SERP titles in pixels (~580–600px in 20px Arial) rather than raw character count. PursTech Google SERP Previewer calculates proportional character pixel widths in real time so you can tighten headlines before publishing.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Once your title and description sit comfortably in the green zone across both Desktop and Mobile previews, pair them with valid JSON-LD markup from our Schema.org Builder to maximize clicks.</p>
            <h3 className="text-lg font-extrabold text-white pt-4">Frequently Asked Questions</h3>
            <div className="space-y-2.5">
              {FAQS.map((f) => (
                <details key={f.q} className="rounded-xl border border-white/10 bg-[#0A0A14] px-4 py-3">
                  <summary className="cursor-pointer text-sm font-bold text-white">{f.q}</summary>
                  <p className="mt-2 text-xs text-gray-400 leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">What are the exact Google SERP pixel limits for SEO titles and meta descriptions in 2026–2027?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Google truncates desktop titles around 580–600px (~55–60 characters in 20px Arial) and desktop meta descriptions around 920px (~150–155 characters in 14px Arial; ~680px / 120 characters on mobile). Measuring exact pixel width prevents awkward mid-word cutoffs.</p>
        </section>

{/* Editorial E-E-A-T & Verification Attribution */}
        <div className="mt-10 bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">MI</span>
            <div>
              <span className="text-white font-semibold">Engineered &amp; Verified by <Link href="/about" className="text-[#00D4FF] hover:underline">Mahad Ikram</Link></span>
              <span className="block text-[11px] text-gray-500">Founder &amp; Lead Developer at PursTech · 100% Client-Side Browser Execution Verified (Dec 2026)</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
            <Link href="/about" className="hover:text-white transition-colors">Editorial Standards</Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Architecture</Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/5 mt-20 py-10 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight text-white">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            60+ Free Browser-Based Online Tools — No Login, No Limits, 100% Client-Side Privacy.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 text-xs text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog &amp; Guides</Link>
            <Link href="/about" className="hover:text-white transition-colors">About Us</Link>
            <Link href="/contact" className="hover:text-white transition-colors">Contact</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors">Disclaimer</Link>
          </div>
          <p className="text-gray-600 text-xs mt-4">
            © 2026 PursTech · Engineered by <Link href="/about" className="text-gray-500 hover:text-gray-300">Mahad Ikram</Link>. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
