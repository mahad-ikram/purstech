"use client";
import AdSlot from "@/components/AdSlot";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; // ✅ ADDED

// ✅ FIX: This array is properly defined here so line 498 can map over it!
const META_TAG_FAQ = [
  { q: "What is the ideal meta description length?",
    a: "Keep meta descriptions around 150–160 characters for desktop and front-load the first ~120 for mobile; keep titles around 50–60. The live SERP preview and the A–F grade flag overruns as you type." },
  {
    q: "What are meta tags and why are they important for SEO?",
    a: "Meta tags are HTML elements in the <head> section that provide information about your page to search engines and social platforms. The title tag and meta description are most critical — they appear directly in Google search results and heavily influence click-through rates. A well-optimized title and description can increase organic traffic by 20–30% without any change in ranking.",
  },
  {
    q: "What is the ideal length for a meta title and meta description?",
    a: "Meta titles should be 50–60 characters — Google truncates anything longer in desktop results. Meta descriptions should be 150–160 characters. Our generator shows a live character count with colour-coded warnings and displays exactly how your snippet will look on both mobile and desktop Google results.",
  },
  {
    q: "What are Open Graph tags and do I need them?",
    a: "Open Graph tags control how your page appears when shared on Facebook, LinkedIn, WhatsApp and other platforms — defining the title, description and preview image. Without OG tags, platforms make their own guess, often with poor results. Adding them takes under 2 minutes and dramatically improves social sharing appearance and click-through rates.",
  },
  {
    q: "What is the difference between Open Graph and Twitter Card tags?",
    a: "Both control link preview appearance but for different platforms. Open Graph tags are used by Facebook, LinkedIn, WhatsApp, Discord and most platforms. Twitter Card tags are specifically for Twitter/X and override OG tags when present. You should include both sets for complete social coverage — our generator creates both simultaneously.",
  },
  {
    q: "Should I use the keywords meta tag for SEO?",
    a: "No — Google officially ignores the keywords meta tag and has done so since 2009. Including it provides zero SEO benefit and may signal spam to some filters. Focus on title, description, Open Graph and Twitter Card tags instead. The tags that actually matter are exactly what our generator produces.",
  },
];

// ── Templates ──────────────────────────────────────────────────────────────────
const TEMPLATES = {
  "Blog Post": {
    title: "How to [Topic] — Complete Guide [Year]",
    description: "Learn how to [topic] with our step-by-step guide. Discover [benefit 1], [benefit 2] and expert tips to help you [achieve goal] faster.",
    robots: "index, follow", ogType: "article",
  },
  "Homepage": {
    title: "[Brand] — [Primary Value Proposition] | [Category]",
    description: "[Brand] helps you [primary benefit]. [Differentiator]. Try it free — no signup required.",
    robots: "index, follow", ogType: "website",
  },
  "Product Page": {
    title: "Buy [Product Name] — [Key Benefit] | [Brand]",
    description: "[Product name] — [key feature]. [Social proof or urgency]. Free shipping. [CTA].",
    robots: "index, follow", ogType: "product",
  },
  "Landing Page": {
    title: "[Offer]: [Specific Outcome] in [Timeframe]",
    description: "Discover how [audience] can [achieve outcome] without [pain point]. [Social proof]. Start free today.",
    robots: "index, follow", ogType: "website",
  },
  "Local Business": {
    title: "[Service] in [City] — [Business Name]",
    description: "Looking for [service] in [city]? [Business name] offers [key services]. [Trust signal]. Call [phone] or book online.",
    robots: "index, follow", ogType: "website",
  },
  "No-Index Page": {
    title: "", description: "", robots: "noindex, nofollow", ogType: "website",
  },
};

// ── SEO Grader ─────────────────────────────────────────────────────────────────
function getSEOGrade(title: string, description: string) {
  let score = 0;
  const issues: string[] = [];
  const tips:   string[] = [];

  if (title.length === 0) { issues.push("Title tag is empty"); }
  else if (title.length < 30) { score += 5;  issues.push("Title is too short (under 30 chars)"); }
  else if (title.length <= 60) { score += 20; }
  else { score += 10; issues.push("Title is too long (over 60 chars, will be truncated)"); }

  if (description.length === 0) { issues.push("Meta description is empty"); }
  else if (description.length < 70)  { score += 5;  issues.push("Description is too short (under 70 chars)"); }
  else if (description.length <= 160){ score += 20; }
  else { score += 10; issues.push("Description too long (over 160 chars, will be truncated)"); }

  if (title.length > 0 && description.length > 0) {
    if (!/[|–—-]/.test(title)) tips.push("Add a separator (| or —) and brand name to your title");
    if (!/\b(free|best|how|guide|top|easy|fast|now|today|[0-9])\b/i.test(title)) tips.push("Power words like 'Free', 'Best', 'Guide' boost click-through rates");
    if (!/[.!]$/.test(description)) tips.push("End your meta description with a call to action or period");
    score += 15;
  }

  const grade = score >= 50 ? "A" : score >= 40 ? "B" : score >= 25 ? "C" : score >= 15 ? "D" : "F";
  const color = grade === "A" ? "text-green-400" : grade === "B" ? "text-cyan-400" : grade === "C" ? "text-yellow-400" : "text-[#FF3A6C]";
  return { grade, score, color, issues, tips };
}

interface MetaFields {
  title:string; description:string; author:string; robots:string;
  canonical:string; viewport:string; charset:string;
  ogTitle:string; ogDescription:string; ogImage:string;
  ogUrl:string; ogType:string; ogSiteName:string;
  twitterCard:string; twitterTitle:string; twitterDesc:string;
  twitterImage:string; twitterHandle:string;
}

const DEFAULTS: MetaFields = {
  title:"", description:"", author:"", robots:"index, follow",
  canonical:"", viewport:"width=device-width, initial-scale=1.0", charset:"UTF-8",
  ogTitle:"", ogDescription:"", ogImage:"", ogUrl:"", ogType:"website", ogSiteName:"",
  twitterCard:"summary_large_image", twitterTitle:"", twitterDesc:"", twitterImage:"", twitterHandle:"",
};

function CharBadge({ val, max }: { val: string; max: number }) {
  const len = val.length;
  return (
    <span className={`text-xs font-mono ${len > max ? "text-[#FF3A6C]" : len > max*0.9 ? "text-yellow-400" : "text-gray-500"}`}>
      {len}/{max}
    </span>
  );
}

export default function MetaTagGeneratorClient({ children }: { children?: React.ReactNode }) {
  useTrackTool("meta-tag-generator", "seo");

  const [fields,          setFields]          = useState<MetaFields>(DEFAULTS);
  const [tab,             setTab]             = useState<"basic"|"og"|"twitter">("basic");
  const [serpView,        setSerpView]        = useState<"desktop"|"mobile">("desktop");
  const [copied,          setCopied]          = useState<string | null>(null);
  const [activeTemplate,  setActiveTemplate]  = useState<string>("");

  const set = (k: keyof MetaFields) => (v: string) => setFields(p => ({ ...p, [k]: v }));

  const syncAndSet = (k: keyof MetaFields, v: string) => {
    setFields(prev => {
      const next = { ...prev, [k]: v };
      if (k === "title")       { if (!prev.ogTitle)       next.ogTitle       = v; if (!prev.twitterTitle) next.twitterTitle = v; }
      if (k === "description") { if (!prev.ogDescription) next.ogDescription = v; if (!prev.twitterDesc)  next.twitterDesc  = v; }
      return next;
    });
  };

  function applyTemplate(name: string) {
    const t = TEMPLATES[name as keyof typeof TEMPLATES];
    setFields(prev => ({ ...prev, ...t, ogType: t.ogType }));
    setActiveTemplate(name);
  }

  const grade = useMemo(() => getSEOGrade(fields.title, fields.description), [fields.title, fields.description]);

  function buildTag(tag: string): string {
    const lines: string[] = [];
    if (tag === "basic") {
      if (fields.charset)     lines.push(`<meta charset="${fields.charset}">`);
      if (fields.viewport)    lines.push(`<meta name="viewport" content="${fields.viewport}">`);
      if (fields.title)       lines.push(`<title>${fields.title}</title>`);
      if (fields.description) lines.push(`<meta name="description" content="${fields.description}">`);
      if (fields.author)      lines.push(`<meta name="author" content="${fields.author}">`);
      if (fields.robots)      lines.push(`<meta name="robots" content="${fields.robots}">`);
      if (fields.canonical)   lines.push(`<link rel="canonical" href="${fields.canonical}">`);
    }
    if (tag === "og") {
      lines.push(`<meta property="og:type" content="${fields.ogType}">`);
      if (fields.ogUrl)         lines.push(`<meta property="og:url" content="${fields.ogUrl}">`);
      if (fields.ogTitle)       lines.push(`<meta property="og:title" content="${fields.ogTitle}">`);
      if (fields.ogDescription) lines.push(`<meta property="og:description" content="${fields.ogDescription}">`);
      if (fields.ogImage)       lines.push(`<meta property="og:image" content="${fields.ogImage}">`);
      if (fields.ogSiteName)    lines.push(`<meta property="og:site_name" content="${fields.ogSiteName}">`);
    }
    if (tag === "twitter") {
      lines.push(`<meta name="twitter:card" content="${fields.twitterCard}">`);
      if (fields.twitterHandle) lines.push(`<meta name="twitter:site" content="${fields.twitterHandle}">`);
      if (fields.twitterTitle)  lines.push(`<meta name="twitter:title" content="${fields.twitterTitle}">`);
      if (fields.twitterDesc)   lines.push(`<meta name="twitter:description" content="${fields.twitterDesc}">`);
      if (fields.twitterImage)  lines.push(`<meta name="twitter:image" content="${fields.twitterImage}">`);
    }
    return lines.join("\n");
  }

  const fullOutput = useMemo(() => {
    return [
      "",    buildTag("basic"),
      "",
      "", buildTag("og"),
      "",
      "",    buildTag("twitter"),
    ].join("\n");
  }, [fields]);

  function copyTag(key: string, content: string) {
    navigator.clipboard.writeText(content);
    setCopied(key); setTimeout(() => setCopied(null), 2000);
  }

  function downloadTags() {
    const snippet = `\n\n\n${fullOutput}`;
    Object.assign(document.createElement("a"), {
      href:     URL.createObjectURL(new Blob([snippet], { type: "text/html" })),
      download: "meta-tags.html",
    }).click();
  }

  const displayUrl        = fields.ogUrl || "https://yourwebsite.com/page";
  const titleTrunc        = fields.title.length > 60  ? fields.title.slice(0, 57)  + "..." : fields.title  || "Your Page Title";
  const descTrunc         = fields.description.length > 160 ? fields.description.slice(0, 157) + "..." : fields.description || "Your meta description appears here in Google search results. Make it compelling to increase clicks.";
  const mobileTitleTrunc  = fields.title.length > 55  ? fields.title.slice(0, 52)  + "..." : fields.title  || "Your Page Title";
  const mobileDescTrunc   = fields.description.length > 120 ? fields.description.slice(0, 117) + "..." : fields.description || "Your meta description appears here in Google search results.";

  const tabs = [
    { id:"basic"   as const, label:"🔍 Basic SEO"   },
    { id:"og"      as const, label:"📘 Open Graph"  },
    { id:"twitter" as const, label:"𝕏 Twitter Card" },
  ];

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">
      
      {/* ── Navbar ── */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/tools" className="text-sm text-gray-400 hover:text-white transition-colors font-medium">All Tools</Link>
            <Link href="/blog" className="hidden sm:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">Blog</Link>
            <Link href="/about" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">About</Link>
            <Link href="/contact" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">Contact</Link>
            <Link href="/blog" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0">
              Guides 📖
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-10 flex-grow w-full min-w-0">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-600 mb-6 flex flex-wrap items-center gap-2">
          <Link href="/" className="hover:text-gray-400 transition-colors">Home</Link><span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-400 transition-colors">Tools</Link><span aria-hidden="true">›</span>
          <Link href="/categories/seo" className="hover:text-gray-400 transition-colors">SEO Tools</Link><span aria-hidden="true">›</span>
          <span className="text-gray-400">Meta Tag Generator</span>
        </nav>

        {children}

        <div className="mb-6">
          <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-2">⚡ Quick Templates</p>
          <div className="flex flex-wrap gap-2">
            {Object.keys(TEMPLATES).map(name => (
              <button key={name} onClick={() => applyTemplate(name)}
                className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                  activeTemplate === name ? "bg-[#6C3AFF] text-white border-transparent" : "bg-[#13131F] border-white/5 text-gray-400 hover:text-white hover:border-[#6C3AFF]/30"
                }`}>{name}</button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 mb-12 min-w-0 w-full">

          {/* ── Left Input Fields Tab Column ── */}
          <div className="xl:col-span-3 space-y-4 min-w-0">
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-1 flex gap-1 flex-wrap sm:flex-nowrap">
              {tabs.map(t => (
                <button key={t.id} onClick={() => setTab(t.id)}
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${tab===t.id ? "bg-[#6C3AFF] text-white shadow" : "text-gray-400 hover:text-white"}`}>
                  {t.label}
                </button>
              ))}
            </div>

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-6 space-y-5 min-w-0">
              {tab === "basic" && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-sm font-semibold text-white">Page Title</label>
                      <CharBadge val={fields.title} max={60} />
                    </div>
                    <p className="text-xs text-gray-500 mb-2">50–60 characters. Include your primary keyword near the start.</p>
                    <input value={fields.title} onChange={e => syncAndSet("title", e.target.value)}
                      placeholder="Free Online JSON Formatter — Format & Validate JSON | PursTech"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-sm font-semibold text-white">Meta Description</label>
                      <CharBadge val={fields.description} max={160} />
                    </div>
                    <p className="text-xs text-gray-500 mb-2">150–160 characters. Include a benefit and a call to action.</p>
                    <textarea value={fields.description} onChange={e => syncAndSet("description", e.target.value)}
                      rows={3} placeholder="Format, validate and minify JSON instantly. Browser-based — your data never leaves your device. Free, no login required."
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all resize-none min-w-0" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-white mb-1">Author</label>
                      <input value={fields.author} onChange={e => set("author")(e.target.value)}
                        placeholder="PursTech Team"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-white mb-1">Robots</label>
                      <select value={fields.robots} onChange={e => set("robots")(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm focus:outline-none transition-all cursor-pointer">
                        <option value="index, follow">index, follow</option>
                        <option value="noindex, follow">noindex, follow</option>
                        <option value="index, nofollow">index, nofollow</option>
                        <option value="noindex, nofollow">noindex, nofollow</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-white mb-1">
                      Canonical URL <span className="text-gray-500 font-normal">(prevents duplicate content)</span>
                    </label>
                    <input value={fields.canonical} onChange={e => set("canonical")(e.target.value)}
                      placeholder="https://yoursite.com/page"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                  </div>
                </>
              )}

              {tab === "og" && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-sm font-semibold text-white">OG Title</label>
                      <CharBadge val={fields.ogTitle} max={60} />
                    </div>
                    <input value={fields.ogTitle} onChange={e => set("ogTitle")(e.target.value)}
                      placeholder="Auto-filled from title — or customise for social"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-sm font-semibold text-white">OG Description</label>
                      <CharBadge val={fields.ogDescription} max={160} />
                    </div>
                    <textarea value={fields.ogDescription} onChange={e => set("ogDescription")(e.target.value)}
                      rows={3} placeholder="Description shown when shared on Facebook, LinkedIn, WhatsApp..."
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all resize-none min-w-0" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-white mb-1">
                      OG Image URL <span className="text-gray-500 font-normal text-xs">(recommended: 1200×630px)</span>
                    </label>
                    <input value={fields.ogImage} onChange={e => set("ogImage")(e.target.value)}
                      placeholder="https://yoursite.com/og-image.png"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-white mb-1">Page URL</label>
                      <input value={fields.ogUrl} onChange={e => set("ogUrl")(e.target.value)}
                        placeholder="https://yoursite.com/page"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-white mb-1">OG Type</label>
                      <select value={fields.ogType} onChange={e => set("ogType")(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm focus:outline-none transition-all cursor-pointer">
                        <option value="website">website</option>
                        <option value="article">article</option>
                        <option value="product">product</option>
                        <option value="profile">profile</option>
                        <option value="video.movie">video</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-white mb-1">Site Name</label>
                    <input value={fields.ogSiteName} onChange={e => set("ogSiteName")(e.target.value)}
                      placeholder="PursTech"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                  </div>
                </>
              )}

              {tab === "twitter" && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-white mb-1">Card Type</label>
                      <select value={fields.twitterCard} onChange={e => set("twitterCard")(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm focus:outline-none transition-all cursor-pointer">
                        <option value="summary_large_image">Large Image</option>
                        <option value="summary">Summary</option>
                        <option value="app">App</option>
                        <option value="player">Player</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-white mb-1">Twitter Handle</label>
                      <input value={fields.twitterHandle} onChange={e => set("twitterHandle")(e.target.value)}
                        placeholder="@yourbrand"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-sm font-semibold text-white">Twitter Title</label>
                      <CharBadge val={fields.twitterTitle} max={60} />
                    </div>
                    <input value={fields.twitterTitle} onChange={e => set("twitterTitle")(e.target.value)}
                      placeholder="Auto-filled from title"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-sm font-semibold text-white">Twitter Description</label>
                      <CharBadge val={fields.twitterDesc} max={160} />
                    </div>
                    <textarea value={fields.twitterDesc} onChange={e => set("twitterDesc")(e.target.value)}
                      rows={3} placeholder="Auto-filled from meta description"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all resize-none min-w-0" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-white mb-1">
                      Twitter Image URL <span className="text-gray-500 font-normal text-xs">(min 120×120px)</span>
                    </label>
                    <input value={fields.twitterImage} onChange={e => set("twitterImage")(e.target.value)}
                      placeholder="https://yoursite.com/twitter-card.png"
                      className="w-full px-4 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 text-white text-sm placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/60 transition-all min-w-0" />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* ── Right Dashboard Layout Columns ── */}
          <div className="xl:col-span-2 space-y-4 min-w-0 w-full">

            {/* SEO Grade Panel */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5 min-w-0">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">SEO Grade</div>
              <div className="flex items-center gap-4 mb-3">
                <div className={`text-5xl font-black ${grade.color}`}>{grade.grade}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-gray-400">{grade.score}/55 points</div>
                  <div className="h-1.5 w-full bg-[#0A0A14] rounded-full overflow-hidden mt-1">
                    <div className={`h-full rounded-full ${grade.grade === "A" ? "bg-green-500" : grade.grade === "B" ? "bg-cyan-500" : grade.grade === "C" ? "bg-yellow-500" : "bg-[#FF3A6C]"}`}
                      style={{ width: `${(grade.score / 55) * 100}%` }} />
                  </div>
                </div>
              </div>
              {grade.issues.map((issue, i) => (
                <div key={i} className="flex items-start gap-1.5 text-xs text-red-400 mb-1 break-words">
                  <span className="flex-shrink-0">✕</span><span>{issue}</span>
                </div>
              ))}
              {grade.tips.map((tip, i) => (
                <div key={i} className="flex items-start gap-1.5 text-xs text-cyan-400 mb-1 break-words">
                  <span className="flex-shrink-0">💡</span><span>{tip}</span>
                </div>
              ))}
              {grade.issues.length === 0 && grade.tips.length === 0 && (
                <div className="text-xs text-green-400">✓ Looking good! Consider adding a brand separator and power words.</div>
              )}
            </div>

            {/* SERP Preview Display Panel */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5 min-w-0">
              <div className="flex flex-wrap items-center justify-between mb-3 gap-2">
                <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">Google SERP Preview</div>
                <div className="flex gap-0.5 bg-[#0A0A14] p-0.5 rounded-lg">
                  {(["desktop","mobile"] as const).map(v => (
                    <button key={v} onClick={() => setSerpView(v)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${serpView===v?"bg-[#6C3AFF] text-white":"text-gray-400 hover:text-white"}`}>
                      {v === "desktop" ? "🖥" : "📱"}
                    </button>
                  ))}
                </div>
              </div>
              {serpView === "desktop" && (
                <div className="bg-white rounded-xl p-4 w-full overflow-hidden">
                  <div className="text-xs text-green-700 mb-0.5 flex items-center gap-1 truncate">
                    <span className="bg-green-50 border border-green-200 rounded px-1 text-xs">G</span>
                    <span className="truncate">{displayUrl}</span>
                    <span className="text-gray-400">›</span>
                  </div>
                  <div className="text-[#1a0dab] text-base font-medium leading-tight mb-1 truncate">{titleTrunc}</div>
                  <div className="text-sm text-gray-600 leading-relaxed break-words line-clamp-2">{descTrunc}</div>
                </div>
              )}
              {serpView === "mobile" && (
                <div className="bg-white rounded-xl p-4 w-full overflow-hidden">
                  <div className="text-xs text-green-700 mb-0.5 truncate">{displayUrl}</div>
                  <div className="text-[#1a0dab] text-sm font-medium leading-tight mb-1 break-words">{mobileTitleTrunc}</div>
                  <div className="text-xs text-gray-600 leading-relaxed break-words line-clamp-3">{mobileDescTrunc}</div>
                </div>
              )}
            </div>

            {/* Code Output Panel */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5 flex flex-col min-w-0 w-full lg:flex-1">
              <div className="flex flex-wrap items-center justify-between mb-3 gap-3">
                <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">Generated Tags</div>
                <div className="flex gap-2">
                  <button onClick={downloadTags}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all border border-white/10 flex-shrink-0">
                    ⬇ .html
                  </button>
                  <button onClick={() => copyTag("all", fullOutput)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex-shrink-0 transition-all ${copied==="all"?"bg-green-600 text-white":"bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white"}`}>
                    {copied==="all" ? "✓ Copied!" : "Copy All"}
                  </button>
                </div>
              </div>
              <pre className="text-xs font-mono text-[#00D4FF] leading-relaxed overflow-auto h-56 lg:flex-1 whitespace-pre-wrap break-all bg-[#0A0A14] rounded-xl p-3 w-full">
                {fullOutput || ""}
              </pre>
              <div className="flex flex-wrap gap-2 mt-3">
                {[
                  { key:"basic",   label:"Basic SEO",    content:buildTag("basic")   },
                  { key:"og",      label:"Open Graph",   content:buildTag("og")      },
                  { key:"twitter", label:"Twitter Card", content:buildTag("twitter") },
                ].map(b => (
                  <button key={b.key} onClick={() => copyTag(b.key, b.content)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                      copied===b.key ? "bg-green-600 text-white border-transparent" : "bg-[#0A0A14] border-white/10 text-gray-400 hover:text-white"
                    }`}>
                    {copied===b.key ? "✓" : "Copy"} {b.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* How to Use Instructions */}
        <div className="bg-[#13131F] border border-white/5 rounded-2xl p-6 mb-10">
          <h2 className="text-xl font-extrabold text-white mb-5">How to Generate SEO Meta Tags</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { step:"1", title:"Choose a template",         desc:"Select a page-type template for a pre-filled starting point, or leave fields blank and type your own." },
              { step:"2", title:"Fill in all three tabs",    desc:"Enter title and description in Basic SEO — they auto-populate Open Graph and Twitter. Switch tabs to add social-specific overrides." },
              { step:"3", title:"Review SERP preview",       desc:"Watch the live mobile and desktop Google SERP preview update as you type. Check your SEO grade (A–F) and follow the improvement tips." },
              { step:"4", title:"Copy or download",          desc:"Click Copy All, copy individual tag sections, or click ⬇ .html to download and save the snippet file." },
            ].map(s => (
              <div key={s.step} className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-[#6C3AFF] flex items-center justify-center text-white font-bold text-xs flex-shrink-0 mt-0.5">{s.step}</div>
                <div>
                  <div className="font-semibold text-white text-sm mb-1">{s.title}</div>
                  <div className="text-gray-500 text-xs leading-relaxed">{s.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ Panel */}
        <div className="max-w-3xl">
          <h2 className="text-2xl font-extrabold text-white mb-6">❓ Frequently Asked Questions</h2>
          <div className="space-y-3">
            {META_TAG_FAQ.map((faq, i) => (
              <details key={i} className="group bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden hover:border-[#6C3AFF]/20 transition-all">
                <summary className="px-6 py-4 cursor-pointer flex items-center justify-between gap-4 text-white font-semibold text-sm list-none select-none">
                  <span>{faq.q}</span>
                  <span className="text-[#6C3AFF] text-xl flex-shrink-0 transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="px-6 pb-5 text-gray-400 text-sm leading-relaxed">{faq.a}</div>
              </details>
            ))}
          </div>
        </div>
      
        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* ── Technical Deep-Dive & Reference Guide ── */}
        <section className="mt-14 bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8 space-y-4 min-w-0 w-full">
          <h2 className="text-xl md:text-2xl font-extrabold text-white">How HTML Meta Tags, Pixel Width Limits & Canonical URLs Shape Search CTR</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">When Googlebot or Bingbot crawls a web page, the &lt;head&gt; meta tags provide the primary blueprint for how your page is indexed and displayed on Search Engine Results Pages (SERPs). While many guides cite character counts alone, Google actually truncates SERP titles and snippets by pixel width: desktop titles truncate around 580–600 pixels (roughly 50–60 characters in Arial), and meta descriptions truncate around 920–960 pixels (roughly 145–160 characters).</p>
            <p className="text-gray-400 text-sm leading-relaxed">Beyond the &lt;title&gt; and &lt;meta name="description"&gt;, modern technical SEO requires a self-referencing &lt;link rel="canonical"&gt; tag to prevent duplicate-content dilution from URL query parameters (such as ?utm_source= or ?ref=), explicit &lt;meta name="robots" content="index, follow"&gt; directives, and synchronized Open Graph and Twitter Card tags for rich social sharing.</p>
            <p className="text-gray-400 text-sm leading-relaxed">PursTech's Meta Tag Generator grades your metadata from A to F in real time as you type, previews your exact Google SERP snippet, and outputs clean, copy-ready HTML.</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="free-seo-tools-that-work" href="/blog/free-seo-tools-that-work" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Free SEO Tools That Actually Work: Complete Guide</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="word-count-guide-every-platform" href="/blog/word-count-guide-every-platform" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Word Count Guide for SEO & Every Platform</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
          </div>
        </section>

        {/* ── Related Tools ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">🔧 Related Free Tools</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 min-w-0 w-full">
            <Link key="open-graph-generator" href="/tools/open-graph-generator" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">📊</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">Open Graph Generator</div>
            </Link>
            <Link key="robots-txt-generator" href="/tools/robots-txt-generator" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">🤖</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">Robots.txt Generator</div>
            </Link>
            <Link key="sitemap-generator" href="/tools/sitemap-generator" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">🗺️</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">Sitemap Generator</div>
            </Link>
            <Link key="llms-txt-generator" href="/tools/llms-txt-generator" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 text-center transition-all group min-w-0">
              <div className="text-2xl mb-1.5">🧠</div>
              <div className="text-xs font-bold text-gray-300 group-hover:text-white transition-colors truncate">llms.txt Generator</div>
            </Link>
          </div>
        </section>

{/* Editorial E-E-A-T & Verification Attribution */}
        <div className="mt-10 bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">MI</span>
            <div>
              <span className="text-white font-semibold">Engineered &amp; Verified by <Link href="/about" className="text-[#00D4FF] hover:underline">Mahad Ikram</Link></span>
              <span className="block text-[11px] text-gray-500">Founder &amp; Lead Developer at PursTech · 100% Client-Side Browser Execution Verified (Nov 2026)</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
            <Link href="/about" className="hover:text-white transition-colors">Editorial Standards</Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Architecture</Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 mt-20 py-10 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            70+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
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