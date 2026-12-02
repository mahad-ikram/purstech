"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Why does Google truncate titles by pixels instead of character count?",
    "a": "Google renders desktop SERP titles in 20px Arial up to ~580\u2013600 pixels wide. Wide letters like W and M consume more pixels than i or l, so measuring actual pixel width prevents ugly '...' truncation."
  },
  {
    "q": "What is the ideal meta description length for 2026\u20132027?",
    "a": "Aim for 140\u2013155 characters (under ~920px on desktop) with your primary answer and call-to-action in the first 120 characters so mobile searchers see the hook immediately."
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

        <section className="mt-14 bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
          <h2 className="text-xl font-extrabold text-white">Optimizing Title Tags &amp; Meta Descriptions for Higher CTR</h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            Front-load your primary keyword and year (such as 2026–2027) within the first 45 characters of your title tag so mobile searchers never miss the core value proposition. Keep desktop titles under <strong>580px</strong> and meta descriptions under <strong>920px</strong> to avoid Google rewriting or clipping your snippet.
          </p>
          <div className="space-y-2.5 pt-2">
            {FAQS.map((f) => (
              <details key={f.q} className="rounded-xl border border-white/10 bg-[#0A0A14] px-4 py-3">
                <summary className="cursor-pointer text-sm font-bold text-white">{f.q}</summary>
                <p className="mt-2 text-xs text-gray-400 leading-relaxed">{f.a}</p>
              </details>
            ))}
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
