"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "What is the YouTube thumbnail safe zone in 2026–2027?",
    "a": "On a 1280×720 thumbnail, keep the bottom-right 350×200px corner completely clear of text or faces because YouTube overlays a fixed-height duration timestamp badge there (and a thin red watched bar along the bottom edge)."
  },
  {
    "q": "What is the 4.5px Squint / Blur test and why do top creators use it?",
    "a": "Viewers scrolling the YouTube feed at thumb speed evaluate thumbnails with low-frequency peripheral vision first. Applying a 4.5px Gaussian blur reveals whether your main subject and text hook still pop as distinct silhouettes."
  },
  {
    "q": "How do I test if my thumbnail text is readable in the 168×94px Suggested Sidebar?",
    "a": "Switch our Feed Previewer to '168px Sidebar' mode—if you cannot read your text in under half a second at that scale, make your font bolder and cut text to 2–4 words."
  },
  {
    "q": "Can I run a side-by-side A/B thumbnail comparison in Dark and Light mode?",
    "a": "Yes. Upload Draft Thumbnail A and Draft Thumbnail B locally to compare contrast and click appeal across both Dark (#0f0f0f) and Light YouTube themes."
  },
  {
    "q": "Does the downloader extract thumbnails from YouTube Shorts and youtu.be links?",
    "a": "Yes. Paste any watch?v=, youtu.be/, or /shorts/ URL to grab MaxRes HD (1280×720), SD (640×480), HQ (480×360), and MQ (320×180) resolutions."
  }
];

function extractVideoId(input: string): string {
  const s = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
  ];
  for (const p of patterns) {
    const m = s.match(p);
    if (m) return m[1];
  }
  return "";
}

interface SpecAudit {
  w: number;
  h: number;
  sizeKb: number;
  isHd: boolean;
  is169: boolean;
  under2Mb: boolean;
}

export default function YtThumbClient() {
  useTrackTool("youtube-thumbnail-downloader", "image");

  const [urlInput, setUrlInput] = useState("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  const [previewTitle, setPreviewTitle] = useState("I Built 70 Free Browser AI Tools With Zero Server Cost (2026)");
  const [channelName, setChannelName] = useState("PursTech Studio");
  const [thumbA, setThumbA] = useState<string | null>(null);
  const [thumbB, setThumbB] = useState<string | null>(null);
  const [specA, setSpecA] = useState<SpecAudit | null>(null);
  const [feedTheme, setFeedTheme] = useState<"dark" | "light">("dark");
  const [surface, setSurface] = useState<"desktop" | "mobile" | "sidebar">("desktop");
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [squintBlur, setSquintBlur] = useState(false);

  const videoId = extractVideoId(urlInput);
  const sizes = videoId
    ? [
        { label: "MaxRes HD (1280×720)", url: `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` },
        { label: "Standard (640×480)", url: `https://i.ytimg.com/vi/${videoId}/sddefault.jpg` },
        { label: "High Quality (480×360)", url: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` },
        { label: "Medium 16:9 (320×180)", url: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` },
      ]
    : [];

  const handleUpload = (slot: "A" | "B") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f);
    if (slot === "A") {
      setThumbA(url);
      const img = new Image();
      img.onload = () => {
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        setSpecA({
          w: img.naturalWidth,
          h: img.naturalHeight,
          sizeKb: Number((f.size / 1024).toFixed(1)),
          isHd: img.naturalWidth >= 1280 && img.naturalHeight >= 720,
          is169: Math.abs(ratio - 16 / 9) < 0.03,
          under2Mb: f.size <= 2 * 1024 * 1024,
        });
      };
      img.src = url;
    } else {
      setThumbB(url);
    }
  };

  const activeA = thumbA || (videoId ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` : "");

  const renderCard = (imgUrl: string, tag: string) => {
    const isDark = feedTheme === "dark";
    if (surface === "sidebar") {
      return (
        <div className={`flex gap-2.5 rounded-xl p-2.5 border ${isDark ? "bg-[#0f0f0f] text-white border-white/10" : "bg-white text-slate-900 border-slate-200"}`}>
          <div className="relative w-[168px] h-[94px] flex-shrink-0 rounded-lg overflow-hidden bg-black">
            <img src={imgUrl} alt={tag} className={`w-full h-full object-cover transition ${squintBlur ? "blur-[4.5px]" : ""}`} />
            {showSafeZone && <div className="absolute bottom-0 right-0 w-[30%] h-[30%] bg-red-500/40 border-t border-l border-red-400" />}
            <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 text-[10px] font-bold text-white">12:48</span>
            {showSafeZone && <div className="absolute bottom-0 inset-x-0 h-1 bg-red-600" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-[#00D4FF] mb-0.5">{tag} · 168×94px Sidebar</div>
            <div className="text-xs font-bold leading-snug line-clamp-2">{previewTitle}</div>
            <div className={`text-[11px] mt-1 ${isDark ? "text-gray-400" : "text-slate-500"}`}>{channelName} · 142K views</div>
          </div>
        </div>
      );
    }

    return (
      <div className={`w-full ${surface === "mobile" ? "max-w-[340px]" : "max-w-[380px]"} rounded-2xl p-3 border ${isDark ? "bg-[#0f0f0f] text-white border-white/10" : "bg-white text-slate-900 border-slate-200"}`}>
        <div className="relative aspect-video rounded-xl overflow-hidden bg-black">
          <img src={imgUrl} alt={tag} className={`w-full h-full object-cover transition ${squintBlur ? "blur-[4.5px]" : ""}`} />
          {showSafeZone && (
            <>
              <div className="absolute bottom-0 right-0 w-[27.3%] h-[27.7%] bg-red-500/35 border-t-2 border-l-2 border-dashed border-red-400 flex items-center justify-center">
                <span className="text-[9px] font-black text-white bg-red-600/80 px-1 rounded">350×200 Danger</span>
              </div>
              <div className="absolute top-1.5 right-1.5 w-[11%] h-[24%] bg-amber-500/30 border border-dashed border-amber-400 rounded" />
              <div className="absolute bottom-0 inset-x-0 h-1 bg-red-600" />
            </>
          )}
          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/85 px-1.5 py-0.5 text-[11px] font-bold text-white">12:48</span>
        </div>
        <div className="mt-2.5 flex gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#6C3AFF] text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
            {channelName.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold leading-snug line-clamp-2">{previewTitle}</div>
            <div className={`text-xs mt-0.5 ${isDark ? "text-gray-400" : "text-slate-500"}`}>{channelName} · 142K views · 3 hours ago</div>
          </div>
        </div>
      </div>
    );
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
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs text-gray-500">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span>/</span>
          <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
          <span>/</span>
          <span className="text-gray-300 font-medium truncate">YouTube Thumbnail Downloader & Safe-Zone Studio</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            ▶️ HD Extractor + Safe-Zone, Squint Blur &amp; A/B CTR Studio
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">YouTube Thumbnail Downloader &amp; Safe-Zone Studio</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Grab MaxRes HD 1280×720 thumbnails from any YouTube or Shorts link, or audit your own drafts with 2MB/16:9 spec checks, 350×200px danger overlays, 4.5px squint blur, 168px sidebar, and A/B feed previews.
          </p>
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 space-y-6">
          {/* Section 1: Creator CTR & Safe-Zone Studio */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-white uppercase tracking-wider">1. Pre-Publish CTR, Safe-Zone &amp; A/B Previewer</h2>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {(["desktop", "mobile", "sidebar"] as const).map((s) => (
                  <button key={s} onClick={() => setSurface(s)} className={`px-2.5 py-1 rounded-lg font-bold capitalize ${surface === s ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400"}`}>
                    {s === "sidebar" ? "168px Sidebar" : s}
                  </button>
                ))}
                <button onClick={() => setFeedTheme(feedTheme === "dark" ? "light" : "dark")} className="px-2.5 py-1 rounded-lg bg-[#0A0A14] border border-white/10 text-gray-300 font-bold">
                  {feedTheme === "dark" ? "🌙 Dark" : "☀️ Light"}
                </button>
                <button onClick={() => setShowSafeZone(!showSafeZone)} className={`px-2.5 py-1 rounded-lg font-bold ${showSafeZone ? "bg-red-500/20 text-red-300 border border-red-500/40" : "bg-[#0A0A14] text-gray-400"}`}>
                  🛡️ Safe Zone
                </button>
                <button onClick={() => setSquintBlur(!squintBlur)} className={`px-2.5 py-1 rounded-lg font-bold ${squintBlur ? "bg-[#00D4FF]/20 text-[#00D4FF] border border-[#00D4FF]/40" : "bg-[#0A0A14] text-gray-400"}`}>
                  👁️ Squint Blur
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <input value={previewTitle} onChange={(e) => setPreviewTitle(e.target.value)} placeholder="Video Title..." className="rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
              <div className="flex flex-wrap items-center gap-2">
                <input value={channelName} onChange={(e) => setChannelName(e.target.value)} placeholder="Channel..." className="flex-1 rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                <label className="px-3 py-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] cursor-pointer font-bold text-white">
                  Upload A <input type="file" accept="image/*" onChange={handleUpload("A")} className="hidden" />
                </label>
                <label className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer font-bold text-white">
                  + A/B Test B <input type="file" accept="image/*" onChange={handleUpload("B")} className="hidden" />
                </label>
              </div>
            </div>

            {specA && (
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className={`px-2.5 py-1 rounded-lg font-bold ${specA.isHd ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
                  {specA.isHd ? "✓" : "⚠"} {specA.w}×{specA.h}px (Min 1280×720)
                </span>
                <span className={`px-2.5 py-1 rounded-lg font-bold ${specA.is169 ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>
                  {specA.is169 ? "✓ Exact 16:9 Ratio" : "✕ Non-16:9 (Will Pillarbox)"}
                </span>
                <span className={`px-2.5 py-1 rounded-lg font-bold ${specA.under2Mb ? "bg-emerald-500/15 text-emerald-300" : "bg-red-500/15 text-red-300"}`}>
                  {specA.under2Mb ? "✓" : "✕"} {specA.sizeKb} KB (Max 2,048 KB)
                </span>
              </div>
            )}

            <div className={`grid grid-cols-1 ${thumbB ? "md:grid-cols-2" : ""} gap-5 justify-items-center pt-2`}>
              {activeA && renderCard(activeA, "Concept A")}
              {thumbB && renderCard(thumbB, "Concept B (A/B)")}
            </div>
          </div>

          {/* Section 2: HD Downloader */}
          <div className="pt-6 border-t border-white/10 space-y-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400">2. Extract HD Thumbnails From Any YouTube or Shorts URL</label>
            <input
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-4 py-3 text-sm text-white"
            />
            {videoId && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {sizes.map((s) => (
                  <div key={s.label} className="rounded-xl bg-[#0A0A14] border border-white/10 p-3 space-y-2.5">
                    <img src={s.url} alt={s.label} className="w-full aspect-video object-cover rounded-lg bg-black" />
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">{s.label}</span>
                      <a href={s.url} target="_blank" rel="noopener noreferrer" download={`${videoId}.jpg`} className="px-3 py-1 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-white font-bold">
                        Open / Save HD ↓
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* Direct-Answer GEO / AI Overview Capsule */}
          <div className="rounded-2xl border border-[#00D4FF]/25 bg-gradient-to-r from-[#6C3AFF]/10 via-[#13131F] to-[#00D4FF]/10 p-5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#00D4FF] mb-1">Quick Answer &amp; Key Takeaway</div>
            <p className="text-sm text-gray-200 leading-relaxed">PursTech YouTube Thumbnail Studio combines a MaxRes HD (1280×720) thumbnail downloader with a full pre-publish CTR auditor: automatic 16:9 & 2MB checks, bottom-right 350×200px safe-zone overlays, 4.5px squint blur, 168×94px sidebar readability, and side-by-side A/B Dark/Light feed previews.</p>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Paste URL or Upload Draft</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Extract MaxRes HD (1280×720) from any YouTube/Shorts link OR upload Draft A & B thumbnails.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Audit 2MB & 16:9 Specs</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Automatically verify HD resolution, exact 16:9 ratio, and YouTube Studio's 2.00 MB limit.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Toggle Safe-Zone & Blur</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Overlay the 350×200px duration danger zone and run the 4.5px Squint Blur peripheral test.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Compare Feeds & Export</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Inspect Desktop Grid, Mobile, and 168×94px Sidebar cards in Dark & Light mode.</p>
            </div>
            </div>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">YouTube UI Obstruction & Safe-Zone Matrix Across Devices (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5"><tr><th className="py-2.5 px-3 text-left font-bold text-white">UI Overlay Element</th><th className="py-2.5 px-3 text-left font-bold text-white">Canvas Position</th><th className="py-2.5 px-3 text-left font-bold text-white">1280×720 Safe-Zone Rule</th><th className="py-2.5 px-3 text-left font-bold text-white">Affected Views</th></tr></thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Duration Timestamp Badge</td><td className="py-2.5 px-3 text-gray-300">Bottom-Right Corner</td><td className="py-2.5 px-3 text-gray-300">Keep bottom-right 350×200px clear of text & faces</td><td className="py-2.5 px-3 text-gray-300">Home, Mobile, Sidebar (covers up to 27–43% on small cards)</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Red Watched Progress Bar</td><td className="py-2.5 px-3 text-gray-300">Full Bottom Edge (0px)</td><td className="py-2.5 px-3 text-gray-300">Avoid thin bottom borders or low captions</td><td className="py-2.5 px-3 text-gray-300">All returning viewers across all devices</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Hover Action Stack (Queue)</td><td className="py-2.5 px-3 text-gray-300">Top-Right Corner</td><td className="py-2.5 px-3 text-gray-300">Keep top-right 12%×28% free of vital copy</td><td className="py-2.5 px-3 text-gray-300">Desktop Home & Search hover state</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">168×94px Suggested Sidebar</td><td className="py-2.5 px-3 text-gray-300">Right Watch Panel</td><td className="py-2.5 px-3 text-gray-300">Limit text to 2–4 bold high-contrast words</td><td className="py-2.5 px-3 text-gray-300">Desktop Up-Next recommendations</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Why Top YouTube Creators Run Safe-Zone & Squint Tests Before Publishing</h2>
          <p className="text-sm text-gray-400 leading-relaxed">YouTube never renders your 1280×720 thumbnail as an untouched canvas. Depending on device and playback state, YouTube stamps a fixed-height duration badge over the bottom-right corner, a red watched progress bar along the bottom edge, and Watch Later / Queue buttons in the top-right on desktop hover.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Our built-in Safe-Zone Overlay draws those exact obstruction zones directly over your artwork, while our 4.5px Squint Blur toggle simulates how human peripheral vision scans a fast-scrolling mobile feed. If your subject merges into the background under blur, boost contrast or run the foreground subject through our 9-Model AI Background Remover.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Use A/B Comparison Mode to test two thumbnail concepts side-by-side in both Dark Mode (#0f0f0f) and Light Mode—catching dark borders that vanish in YouTube's dark theme before you publish.</p>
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
            70+ Free Browser-Based Online Tools — No Login, No Limits, 100% Client-Side Privacy.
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
