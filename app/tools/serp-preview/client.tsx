"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useEffect } from "react";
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
  const [showRating, setShowRating] = useState(false);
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
          <span className="text-gray-300 font-medium">Google SERP & Snippet Previewer</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🔎 Canvas Pixel-Accurate Google SERP Simulator
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Google SERP &amp; Snippet Previewer</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Measure real Arial pixel widths via HTML5 Canvas, test target keyword bolding, preview rich star ratings and dates, and compare Desktop vs. Mobile Google Search.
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

            <div className="flex flex-wrap gap-3 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-gray-300">
                <input type="checkbox" checked={showDate} onChange={(e) => setShowDate(e.target.checked)} className="accent-[#6C3AFF]" />
                Show Publish Date
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-gray-300">
                <input type="checkbox" checked={showRating} onChange={(e) => setShowRating(e.target.checked)} className="accent-[#6C3AFF]" />
                Rich Star Rating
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

            <div className={`rounded-xl p-5 transition-colors ${serpTheme === "light" ? "bg-white text-[#202124]" : "bg-[#1f1f1f] text-[#e8eaed]"} ${device === "mobile" ? "max-w-[380px] mx-auto border border-white/20" : "w-full"}`}>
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className={`rounded-xl p-3 border ${titleOver ? "bg-red-500/10 border-red-500/30 text-red-300" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"}`}>
                <strong>Title Pixel Status:</strong> {titleOver ? `Exceeds ${maxTitlePx}px by ${titlePx - maxTitlePx}px (likely truncated)` : `Fits cleanly with ${maxTitlePx - titlePx}px margin`}
              </div>
              <div className={`rounded-xl p-3 border ${descOver ? "bg-red-500/10 border-red-500/30 text-red-300" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"}`}>
                <strong>Description Pixel Status:</strong> {descOver ? `Exceeds ${maxDescPx}px by ${descPx - maxDescPx}px (likely truncated)` : `Fits cleanly with ${maxDescPx - descPx}px margin`}
              </div>
            </div>
          </div>
        </div>

        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">What are the exact Google SERP pixel limits for SEO titles and meta descriptions in 2026–2027?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Google truncates desktop titles around 580–600px (~55–60 characters in 20px Arial) and desktop meta descriptions around 920px (~150–155 characters in 14px Arial; ~680px / 120 characters on mobile). Measuring exact pixel width prevents awkward mid-word cutoffs.</p>
        </section>

        <AdSlot slot="1704266115" variant="display" />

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
