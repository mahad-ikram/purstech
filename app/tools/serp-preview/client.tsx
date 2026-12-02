"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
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

function estimatePx(text: string, fontSize: number): number {
  let px = 0;
  for (const ch of text) {
    if ("ilI1.,|:;'!".includes(ch)) px += fontSize * 0.28;
    else if ("mwMW@%".includes(ch)) px += fontSize * 0.85;
    else if (ch === " ") px += fontSize * 0.28;
    else if (ch >= "A" && ch <= "Z") px += fontSize * 0.66;
    else px += fontSize * 0.54;
  }
  return Math.round(px);
}

export default function SerpPreviewClient() {
  useTrackTool("serp-preview", "seo");

  const [title, setTitle] = useState("60+ Free Online Tools — No Login, No Limits | PursTech");
  const [desc, setDesc] = useState("Run 60+ free browser-based PDF, AI image, SEO, developer, and finance tools locally with zero uploads and zero signups.");
  const [url, setUrl] = useState("https://www.purstech.com/tools");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");

  const titlePx = estimatePx(title, 20);
  const descPx = estimatePx(desc, 14);
  const titleOver = titlePx > 580;
  const descOver = descPx > 920;

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white flex flex-col overflow-x-hidden">
      <nav className="sticky top-0 z-40 h-16 border-b border-white/5 bg-[#0A0A14]/90 backdrop-blur-xl w-full">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <span className="text-xl font-black tracking-tight text-white">Purs<span className="text-[#6C3AFF]">Tech</span></span>
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30">60+ Tools</span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-semibold text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">← All Tools</Link>
            <Link href="/blog" className="px-3 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-white transition-colors">Guides 📖</Link>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-10 min-w-0">
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🔎 Pixel-Accurate Google SERP Simulator
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Google SERP &amp; Snippet Previewer</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Check exact pixel width (~580px title / ~920px meta description) to maximize click-through rate without truncation on Desktop or Mobile Google Search.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <label className="text-gray-400 font-bold">SEO Title Tag</label>
                <span className={titleOver ? "text-red-400 font-bold" : "text-emerald-400 font-bold"}>{title.length} chars · ~{titlePx}px / 580px</span>
              </div>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2.5 text-white" />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <label className="text-gray-400 font-bold">Meta Description</label>
                <span className={descOver ? "text-red-400 font-bold" : "text-emerald-400 font-bold"}>{desc.length} chars · ~{descPx}px / 920px</span>
              </div>
              <textarea rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2.5 text-white" />
            </div>

            <div>
              <label className="block text-gray-400 font-bold mb-1">Page URL</label>
              <input value={url} onChange={(e) => setUrl(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2.5 text-white font-mono" />
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Live Google Search Preview</span>
              <div className="flex gap-1.5 text-xs">
                <button onClick={() => setDevice("desktop")} className={`px-3 py-1 rounded-lg font-bold ${device === "desktop" ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400"}`}>Desktop</button>
                <button onClick={() => setDevice("mobile")} className={`px-3 py-1 rounded-lg font-bold ${device === "mobile" ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400"}`}>Mobile</button>
              </div>
            </div>

            <div className={`rounded-2xl bg-white p-5 text-left text-slate-900 shadow-xl mx-auto transition-all ${device === "mobile" ? "max-w-[360px]" : "w-full"}`}>
              <div className="flex items-center gap-2.5 mb-1.5">
                <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-700">P</div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-800 truncate">{url.replace(/^https?:\/\//, "").split("/")[0]}</div>
                  <div className="text-[11px] text-slate-500 truncate">{url}</div>
                </div>
              </div>
              <div className="text-[19px] leading-snug font-normal text-[#1a0dab] hover:underline cursor-pointer line-clamp-2">
                {title || "Your SEO Page Title Appears Here"}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-[#4d5156] line-clamp-3">
                {desc || "Write a compelling meta description that summarizes the exact answer users are searching for."}
              </p>
            </div>
          </div>
        </div>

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
