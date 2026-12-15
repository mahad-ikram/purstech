"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Why do multi-layered CSS box shadows look smoother than a single box-shadow?",
    "a": "Real light casts both a tight ambient contact shadow and a wide diffused penumbra. Stacking 3 progressive box-shadow layers (like shadows.brumm.af) eliminates harsh digital bands."
  },
  {
    "q": "Does PursTech CSS Studio support Linear, Radial, and Conic 3-stop gradients?",
    "a": "Yes. Toggle between linear-gradient, radial-gradient, and conic-gradient with 3 independent color stops and live angle control."
  },
  {
    "q": "Does Glassmorphism export include Safari -webkit-backdrop-filter support?",
    "a": "Yes. Both backdrop-filter and -webkit-backdrop-filter are output automatically so frosted glass renders cleanly across Chrome, Safari, iOS, and Firefox."
  },
  {
    "q": "Can I copy Tailwind CSS v4 utility classes directly into Next.js?",
    "a": "Yes. Every mode generates copy-ready Tailwind arbitrary class strings alongside standard Pure CSS."
  },
  {
    "q": "How do I keep backdrop-filter glassmorphism smooth on mobile devices?",
    "a": "Keep backdrop blur between 10px and 20px and avoid animating blur values during scroll so mobile GPUs stay locked at 60 FPS."
  }
];

const GRADIENT_PRESETS = [
  { name: "Cyber Violet", c1: "#6C3AFF", c2: "#3B82F6", c3: "#00D4FF", angle: 135 },
  { name: "Sunset Ember", c1: "#FF3A6C", c2: "#F97316", c3: "#FACC15", angle: 120 },
  { name: "Emerald Pulse", c1: "#10B981", c2: "#06B6D4", c3: "#3B82F6", angle: 145 },
  { name: "Obsidian Glow", c1: "#1E1B4B", c2: "#4C1D95", c3: "#0F172A", angle: 160 },
];

export default function CssStudioClient() {
  useTrackTool("css-studio", "dev");

  const [tab, setTab] = useState<"gradient" | "glass" | "shadow">("gradient");
  const [gradType, setGradType] = useState<"linear" | "radial" | "conic">("linear");
  const [c1, setC1] = useState("#6C3AFF");
  const [c2, setC2] = useState("#3B82F6");
  const [c3, setC3] = useState("#00D4FF");
  const [angle, setAngle] = useState(135);
  const [blur, setBlur] = useState(16);
  const [saturate, setSaturate] = useState(160);
  const [alpha, setAlpha] = useState(12);
  const [shadowY, setShadowY] = useState(24);
  const [shadowBlur, setShadowBlur] = useState(48);
  const [shadowOpacity, setShadowOpacity] = useState(40);
  const [copied, setCopied] = useState("");

  const gradExpr =
    gradType === "linear"
      ? `linear-gradient(${angle}deg, ${c1}, ${c2}, ${c3})`
      : gradType === "radial"
      ? `radial-gradient(circle at center, ${c1}, ${c2}, ${c3})`
      : `conic-gradient(from ${angle}deg, ${c1}, ${c2}, ${c3}, ${c1})`;

  const layeredShadow = `0 ${Math.round(shadowY * 0.2)}px ${Math.round(shadowBlur * 0.2)}px rgba(0, 0, 0, ${(shadowOpacity / 120).toFixed(2)}), 0 ${Math.round(shadowY * 0.55)}px ${Math.round(shadowBlur * 0.55)}px rgba(108, 58, 255, ${(shadowOpacity / 160).toFixed(2)}), 0 ${shadowY}px ${shadowBlur}px -8px rgba(0, 212, 255, ${(shadowOpacity / 180).toFixed(2)})`;

  const cssOut =
    tab === "gradient"
      ? `background: ${gradExpr};`
      : tab === "glass"
      ? `background: rgba(255, 255, 255, ${(alpha / 100).toFixed(2)});
backdrop-filter: blur(${blur}px) saturate(${saturate}%);
-webkit-backdrop-filter: blur(${blur}px) saturate(${saturate}%);
border: 1px solid rgba(255, 255, 255, 0.18);`
      : `box-shadow: ${layeredShadow};`;

  const twOut =
    tab === "gradient"
      ? `bg-[${gradExpr.replace(/\s+/g, "_")}]`
      : tab === "glass"
      ? `bg-white/${alpha} backdrop-blur-[${blur}px] backdrop-saturate-[${saturate}%] border border-white/20`
      : `shadow-[0_${shadowY}px_${shadowBlur}px_-8px_rgba(108,58,255,${(shadowOpacity / 100).toFixed(2)})]`;

  const copy = (label: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 1500);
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
          <span className="text-gray-300 font-medium truncate">CSS & Tailwind v4 Visual Studio</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🎨 3-Stop Gradients · Glassmorphism · 3-Layer Smooth Shadows
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">CSS &amp; Tailwind v4 Visual Studio</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Sculpt 3-stop Linear/Radial/Conic gradients, Safari-safe glassmorphism cards, and 3-layer smooth elevation shadows with Pure CSS and Tailwind v4 export.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4 text-xs">
            <div className="flex gap-1.5">
              {(["gradient", "glass", "shadow"] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-lg font-bold capitalize transition ${tab === t ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400 border border-white/10"}`}>
                  {t}
                </button>
              ))}
            </div>

            {tab === "gradient" && (
              <div className="space-y-3.5">
                <div className="flex gap-1.5">
                  {(["linear", "radial", "conic"] as const).map((gt) => (
                    <button key={gt} onClick={() => setGradType(gt)} className={`flex-1 py-1.5 rounded-lg font-bold capitalize ${gradType === gt ? "bg-[#00D4FF] text-[#0A0A14]" : "bg-[#0A0A14] text-gray-400"}`}>{gt}</button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-gray-400 font-bold mb-1">Stop 1</label>
                    <input type="color" value={c1} onChange={(e) => setC1(e.target.value)} className="h-9 w-full rounded bg-transparent cursor-pointer" />
                  </div>
                  <div>
                    <label className="block text-gray-400 font-bold mb-1">Stop 2</label>
                    <input type="color" value={c2} onChange={(e) => setC2(e.target.value)} className="h-9 w-full rounded bg-transparent cursor-pointer" />
                  </div>
                  <div>
                    <label className="block text-gray-400 font-bold mb-1">Stop 3</label>
                    <input type="color" value={c3} onChange={(e) => setC3(e.target.value)} className="h-9 w-full rounded bg-transparent cursor-pointer" />
                  </div>
                </div>
                {gradType !== "radial" && (
                  <div>
                    <label className="text-gray-400 font-bold">Angle: {angle}°</label>
                    <input type="range" min={0} max={360} value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {GRADIENT_PRESETS.map((p) => (
                    <button key={p.name} onClick={() => { setC1(p.c1); setC2(p.c2); setC3(p.c3); setAngle(p.angle); }} className="px-2.5 py-1 rounded-lg bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF] text-[11px] font-semibold">
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === "glass" && (
              <div className="space-y-3">
                <div>
                  <label className="text-gray-400 font-bold">Backdrop Blur: {blur}px</label>
                  <input type="range" min={0} max={32} value={blur} onChange={(e) => setBlur(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                </div>
                <div>
                  <label className="text-gray-400 font-bold">Saturation Boost: {saturate}%</label>
                  <input type="range" min={100} max={220} value={saturate} onChange={(e) => setSaturate(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                </div>
                <div>
                  <label className="text-gray-400 font-bold">Surface Opacity: {alpha}%</label>
                  <input type="range" min={4} max={36} value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                </div>
              </div>
            )}

            {tab === "shadow" && (
              <div className="space-y-3">
                <div>
                  <label className="text-gray-400 font-bold">Elevation Depth (Y): {shadowY}px</label>
                  <input type="range" min={4} max={64} value={shadowY} onChange={(e) => setShadowY(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                </div>
                <div>
                  <label className="text-gray-400 font-bold">Diffusion Radius: {shadowBlur}px</label>
                  <input type="range" min={12} max={100} value={shadowBlur} onChange={(e) => setShadowBlur(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                </div>
                <div>
                  <label className="text-gray-400 font-bold">Ambient Intensity: {shadowOpacity}%</label>
                  <input type="range" min={10} max={90} value={shadowOpacity} onChange={(e) => setShadowOpacity(Number(e.target.value))} className="w-full accent-[#6C3AFF]" />
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="relative h-56 rounded-2xl bg-[#0A0A14] border border-white/10 flex items-center justify-center overflow-hidden">
              {tab === "glass" && (
                <>
                  <div className="absolute w-36 h-36 rounded-full bg-[#6C3AFF] blur-xl -top-4 left-10 opacity-75" />
                  <div className="absolute w-36 h-36 rounded-full bg-[#00D4FF] blur-xl -bottom-4 right-10 opacity-65" />
                </>
              )}
              <div
                className="relative z-10 w-64 h-32 rounded-2xl flex flex-col items-center justify-center text-center px-4"
                style={
                  tab === "gradient"
                    ? { background: gradExpr }
                    : tab === "glass"
                    ? { background: `rgba(255,255,255,${alpha / 100})`, backdropFilter: `blur(${blur}px) saturate(${saturate}%)`, border: "1px solid rgba(255,255,255,0.2)" }
                    : { background: "#13131F", border: "1px solid rgba(255,255,255,0.08)", boxShadow: layeredShadow }
                }
              >
                <div className="text-sm font-black text-white">PursTech UI Card</div>
                <div className="text-[11px] text-white/80 mt-1">Live {tab} preview</div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-gray-400 uppercase">Pure CSS</span>
                <button onClick={() => copy("css", cssOut)} className="px-3 py-1 rounded-lg bg-[#6C3AFF] text-white font-bold">{copied === "css" ? "✓ Copied" : "Copy CSS"}</button>
              </div>
              <pre className="rounded-xl bg-[#0A0A14] border border-white/10 p-3 font-mono text-[#00D4FF] overflow-x-auto">{cssOut}</pre>

              <div className="flex items-center justify-between pt-1">
                <span className="font-bold text-gray-400 uppercase">Tailwind CSS v4 Class</span>
                <button onClick={() => copy("tw", twOut)} className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold">{copied === "tw" ? "✓ Copied" : "Copy Tailwind"}</button>
              </div>
              <pre className="rounded-xl bg-[#0A0A14] border border-white/10 p-3 font-mono text-emerald-300 overflow-x-auto">{twOut}</pre>
            </div>
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* Direct-Answer GEO / AI Overview Capsule */}
          <div className="rounded-2xl border border-[#00D4FF]/25 bg-gradient-to-r from-[#6C3AFF]/10 via-[#13131F] to-[#00D4FF]/10 p-5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#00D4FF] mb-1">Quick Answer &amp; Key Takeaway</div>
            <p className="text-sm text-gray-200 leading-relaxed">PursTech CSS & Tailwind v4 Visual Studio unifies three pro frontend generators—3-stop Linear/Radial/Conic Gradients, Safari-safe Glassmorphism Blur, and 3-Layer Smooth Elevation Box Shadows—with instant Pure CSS and Tailwind CSS v4 export.</p>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Select Effect Mode</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Switch between 3-Stop Gradients (Linear/Radial/Conic), Glassmorphism, or Smooth Layered Shadows.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Pick Preset or Customize</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Start from 1-click designer presets or dial exact colors, angles, blur, and elevation layers.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Inspect Dark UI Contrast</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Verify contrast and hairline borders live on a realistic dark-mode SaaS card.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Copy CSS or Tailwind v4</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Export clean Pure CSS (with Safari prefixes) or Tailwind CSS v4 arbitrary classes.</p>
            </div>
            </div>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Modern CSS & Tailwind v4 Effect Engineering Reference (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5"><tr><th className="py-2.5 px-3 text-left font-bold text-white">Effect Type</th><th className="py-2.5 px-3 text-left font-bold text-white">Core CSS Syntax</th><th className="py-2.5 px-3 text-left font-bold text-white">Tailwind v4 Class Pattern</th><th className="py-2.5 px-3 text-left font-bold text-white">GPU / UX Best Practice</th></tr></thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">3-Stop Gradient</td><td className="py-2.5 px-3 text-gray-300">linear-gradient(135deg, c1, c2, c3)</td><td className="py-2.5 px-3 text-gray-300">bg-[linear-gradient(...)]</td><td className="py-2.5 px-3 text-gray-300">Zero HTTP image overhead; razor sharp on 4K</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Glassmorphism</td><td className="py-2.5 px-3 text-gray-300">backdrop-filter: blur(16px) saturate(160%)</td><td className="py-2.5 px-3 text-gray-300">backdrop-blur-lg bg-white/10</td><td className="py-2.5 px-3 text-gray-300">Add 1px rgba(255,255,255,0.18) hairline border</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">3-Layer Smooth Shadow</td><td className="py-2.5 px-3 text-gray-300">3 stacked ambient + key box-shadows</td><td className="py-2.5 px-3 text-gray-300">shadow-[...]</td><td className="py-2.5 px-3 text-gray-300">Eliminates harsh single-shadow banding on dark UIs</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Why Multi-Layered Elevation & 3-Stop Gradients Define Modern SaaS UI</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Single-layer CSS box shadows look muddy on dark backgrounds, and 2-color gradients often create a dull gray dead zone in the middle. By introducing a third midpoint color stop and stacking three progressive shadow layers (contact, mid-diffusion, and ambient glow), UI cards immediately gain depth without heavy PNG assets.</p>
          <p className="text-sm text-gray-400 leading-relaxed">PursTech CSS & Tailwind v4 Visual Studio combines designer presets with granular sliders and outputs both standard cross-browser CSS (including -webkit-backdrop-filter for Safari) and ready-to-paste Tailwind v4 classes.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Pair this studio with our Color Picker, Color Code Converter, and CSS Minifier for a complete browser-native design engineering workflow.</p>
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
