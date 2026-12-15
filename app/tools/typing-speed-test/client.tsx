"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "What is the difference between Net WPM, Raw WPM, and Consistency %?",
    "a": "Net WPM counts only correctly typed characters divided by 5 per minute. Raw WPM includes every keystroke (mistakes included). Consistency % measures how steady your speed stayed across each second of the test using coefficient of variation (closer to 100% is steadier)."
  },
  {
    "q": "How does PursTech compare to Monkeytype for software developers?",
    "a": "Like Monkeytype, PursTech reports Net WPM, Raw WPM, Accuracy, Consistency, and a per-second speed graph—while adding built-in JavaScript and Python syntax modes, Custom Text practice, and local Personal Best tracking with zero account required."
  },
  {
    "q": "What is a good typing speed for programmers and content writers?",
    "a": "Average computer users type 40–50 WPM. Professional writers and software engineers typically reach 65–90 WPM on English prose and 45–65 WPM on symbol-heavy code."
  },
  {
    "q": "How can I practice typing my own code snippet or study notes?",
    "a": "Click the 'Custom' tab, paste any paragraph, TypeScript function, or Python script, and start typing immediately."
  },
  {
    "q": "Is my typing history or custom text uploaded to a server?",
    "a": "No. Your Personal Best WPM is saved strictly inside your browser's localStorage and custom text never leaves your tab."
  }
];

const PASSAGES: Record<"english" | "javascript" | "python", string[]> = {
  english: [
    "Privacy-first browser utilities execute directly inside local memory without uploading confidential files to remote servers. Clean typography, steady rhythm, and zero signup friction turn everyday digital work into effortless workflows.",
    "Consistent typing speed grows from relaxed home-row posture and disciplined accuracy rather than frantic bursts. Look two words ahead as you type, keep your accuracy above ninety-seven percent, and watch your net speed climb steadily.",
  ],
  javascript: [
    "export async function fetchMetrics(id: string) { const res = await fetch(`/api/metrics/${id}`); if (!res.ok) throw new Error('HTTP error'); return (await res.json()) as Record<string, number>; }",
    "const total = items.filter((item) => item.enabled).reduce((sum, item) => sum + item.qty * item.price, 0); console.log(`Invoice Total: $${total.toFixed(2)}`);",
  ],
  python: [
    "def calc_consistency(samples: list[float]) -> int: mean = sum(samples) / max(1, len(samples)); std = (sum((x - mean) ** 2 for x in samples) / max(1, len(samples))) ** 0.5; return max(0, min(100, round(100 - (std / max(1, mean)) * 100)))",
    "with open('purstech_sft.jsonl', 'r', encoding='utf-8') as f: rows = [json.loads(line) for line in f if line.strip()]; print(f'Loaded {len(rows)} training examples')",
  ],
};

export default function TypingSpeedClient() {
  useTrackTool("typing-speed-test", "text");

  const [mode, setMode] = useState<"english" | "javascript" | "python" | "custom">("english");
  const [duration, setDuration] = useState<15 | 30 | 60>(30);
  const [idx, setIdx] = useState(0);
  const [customText, setCustomText] = useState("Paste your own article paragraph, TypeScript function, or Python script here to practice typing it at speed.");
  const [typed, setTyped] = useState("");
  const [timeLeft, setTimeLeft] = useState<number>(30);
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [wpmHistory, setWpmHistory] = useState<number[]>([]);
  const [bestWpm, setBestWpm] = useState<number>(0);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const typedRef = useRef(typed);
  typedRef.current = typed;

  const target = mode === "custom" ? (customText.trim() || "Enter custom text above.") : PASSAGES[mode][idx % PASSAGES[mode].length];

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("purstech_best_wpm") || "0");
      if (saved > 0) setBestWpm(saved);
    } catch {}
  }, []);

  useEffect(() => {
    if (!started || finished) return;
    if (timeLeft <= 0) {
      setFinished(true);
      return;
    }
    const t = setTimeout(() => {
      const elapsed = Math.max(1, duration - timeLeft + 1);
      const curTyped = typedRef.current;
      let ok = 0;
      for (let i = 0; i < curTyped.length; i++) {
        if (curTyped[i] === target[i]) ok++;
      }
      const curWpm = Math.round((ok / 5) / (elapsed / 60));
      setWpmHistory((prev) => [...prev, curWpm]);
      setTimeLeft((s) => s - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [started, finished, timeLeft, duration, target]);

  let correctChars = 0;
  let errorChars = 0;
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === target[i]) correctChars++;
    else errorChars++;
  }
  const elapsedSec = Math.max(1, duration - timeLeft);
  const netWpm = started ? Math.round((correctChars / 5) / (elapsedSec / 60)) : 0;
  const rawWpm = started ? Math.round((typed.length / 5) / (elapsedSec / 60)) : 0;
  const accuracy = typed.length > 0 ? Math.round((correctChars / typed.length) * 100) : 100;

  // Consistency % via coefficient of variation of per-second WPM slices
  let consistency = 100;
  if (wpmHistory.length >= 2) {
    const mean = wpmHistory.reduce((a, b) => a + b, 0) / wpmHistory.length;
    if (mean > 0) {
      const variance = wpmHistory.reduce((a, b) => a + (b - mean) ** 2, 0) / wpmHistory.length;
      consistency = Math.max(0, Math.min(100, Math.round(100 - (Math.sqrt(variance) / mean) * 100)));
    }
  }

  useEffect(() => {
    if (finished && netWpm > bestWpm) {
      setBestWpm(netWpm);
      try { localStorage.setItem("purstech_best_wpm", String(netWpm)); } catch {}
    }
  }, [finished, netWpm, bestWpm]);

  const reset = (newMode = mode, newDur = duration, nextPassage = false) => {
    setMode(newMode);
    setDuration(newDur);
    if (nextPassage) setIdx((i) => i + 1);
    setTyped("");
    setTimeLeft(newDur);
    setStarted(false);
    setFinished(false);
    setWpmHistory([]);
    setTimeout(() => inputRef.current?.focus(), 20);
  };

  const handleChange = (val: string) => {
    if (finished) return;
    if (!started && val.length > 0) setStarted(true);
    setTyped(val);
    if (val.length >= target.length) setFinished(true);
  };

  // Build SVG Sparkline points
  const maxChart = Math.max(40, ...wpmHistory, netWpm);
  const sparkPoints = wpmHistory.length > 1
    ? wpmHistory
        .map((v, i) => {
          const x = (i / (wpmHistory.length - 1)) * 280;
          const y = 64 - (v / maxChart) * 54;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ")
    : "";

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
          <span className="text-gray-300 font-medium truncate">Typing Speed & Code WPM Test</span>
        </nav>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
              ⌨️ Pro Telemetry · Net WPM, Raw, Consistency &amp; Code Mode
            </span>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight">Typing Speed &amp; Code WPM Test</h1>
            <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
              Benchmark Net WPM, Raw WPM, Accuracy, and Consistency % with a live speed curve across English Prose, JavaScript, Python, and Custom Text.
            </p>
          </div>
          {bestWpm > 0 && (
            <div className="rounded-xl bg-[#13131F] border border-[#6C3AFF]/40 px-4 py-2 text-xs">
              <span className="text-gray-400">Personal Best: </span>
              <span className="font-black text-[#00D4FF]">{bestWpm} WPM</span>
            </div>
          )}
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(["english", "javascript", "python", "custom"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => reset(m, duration, false)}
                  className={`px-3.5 py-1.5 rounded-lg font-bold capitalize transition ${mode === m ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400 border border-white/10"}`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {([15, 30, 60] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => reset(mode, d, false)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${duration === d ? "bg-[#00D4FF] text-[#0A0A14]" : "bg-[#0A0A14] text-gray-400 border border-white/10"}`}
                >
                  {d}s
                </button>
              ))}
              <button onClick={() => reset(mode, duration, true)} className="ml-2 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 font-bold text-white">
                ↻ Restart
              </button>
            </div>
          </div>

          {mode === "custom" && !started && (
            <textarea
              rows={2}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Paste custom text or code to practice..."
              className="w-full rounded-xl bg-[#0A0A14] border border-white/10 p-3 text-xs text-gray-300"
            />
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-3">
              <div className="text-[11px] text-gray-400">Net WPM</div>
              <div className="text-2xl font-black text-[#00D4FF]">{netWpm}</div>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-3">
              <div className="text-[11px] text-gray-400">Raw WPM</div>
              <div className="text-2xl font-black text-purple-300">{rawWpm}</div>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-3">
              <div className="text-[11px] text-gray-400">Accuracy</div>
              <div className="text-2xl font-black text-emerald-400">{accuracy}%</div>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-3">
              <div className="text-[11px] text-gray-400">Consistency</div>
              <div className="text-2xl font-black text-amber-300">{consistency}%</div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#0A0A14] border border-white/10 p-3">
              <div className="text-[11px] text-gray-400">Timer</div>
              <div className="text-2xl font-black text-white">{timeLeft}s</div>
            </div>
          </div>

          <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-5 font-mono text-sm md:text-base leading-relaxed select-none">
            {target.split("").map((ch, i) => {
              let cls = "text-gray-500";
              if (i < typed.length) {
                cls = typed[i] === ch ? "text-emerald-400" : "text-red-400 bg-red-500/20 rounded";
              } else if (i === typed.length) {
                cls = "text-white border-b-2 border-[#00D4FF]";
              }
              return <span key={i} className={cls}>{ch}</span>;
            })}
          </div>

          <textarea
            ref={inputRef}
            rows={3}
            value={typed}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Tab") { e.preventDefault(); reset(mode, duration, false); } }}
            disabled={finished}
            placeholder="Start typing the passage above (press Tab anytime for instant restart)..."
            className="w-full rounded-xl bg-[#0A0A14] border border-[#6C3AFF]/40 p-3.5 font-mono text-sm text-white focus:border-[#00D4FF] focus:outline-none"
          />

          {wpmHistory.length > 1 && (
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs space-y-1">
                <div className="font-bold text-white uppercase tracking-wider">Live WPM Speed Curve</div>
                <div className="text-gray-400">Correct: <span className="text-emerald-400 font-bold">{correctChars}</span> · Errors: <span className="text-red-400 font-bold">{errorChars}</span> · Consistency: <span className="text-amber-300 font-bold">{consistency}%</span></div>
              </div>
              <svg viewBox="0 0 280 70" className="w-full sm:w-72 h-16 overflow-visible">
                <polyline fill="none" stroke="#00D4FF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={sparkPoints} />
              </svg>
            </div>
          )}

          {finished && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs">
              <span className="font-bold text-emerald-300">
                Complete! Net {netWpm} WPM · Raw {rawWpm} WPM · {accuracy}% Accuracy · {consistency}% Consistency.
              </span>
              <button onClick={() => reset(mode, duration, true)} className="px-4 py-1.5 rounded-lg bg-[#6C3AFF] text-white font-bold">
                Next Passage →
              </button>
            </div>
          )}
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* Direct-Answer GEO / AI Overview Capsule */}
          <div className="rounded-2xl border border-[#00D4FF]/25 bg-gradient-to-r from-[#6C3AFF]/10 via-[#13131F] to-[#00D4FF]/10 p-5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#00D4FF] mb-1">Quick Answer &amp; Key Takeaway</div>
            <p className="text-sm text-gray-200 leading-relaxed">PursTech Typing Speed & Code WPM Test measures Net WPM, Raw WPM, Accuracy %, and Consistency % with a live per-second speed graph across English Prose, JavaScript, Python, and Custom Text—100% free in your browser with zero signup.</p>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Pick Mode & Timer</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Choose English Prose, JavaScript, Python, or Custom Text and set 15s, 30s, or 60s.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Type to Auto-Start</h3>
              <p className="text-xs text-gray-400 leading-relaxed">The timer and per-second WPM recorder start on your first keystroke (press Tab to restart).</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Inspect Live Metrics</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Track Net WPM, Raw WPM, Accuracy %, and Consistency % as you type.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Analyze Speed Curve</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Review your SVG WPM sparkline, character breakdown, and local Personal Best.</p>
            </div>
            </div>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Typing Speed Formula & Global Skill Benchmarks (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5"><tr><th className="py-2.5 px-3 text-left font-bold text-white">Metric / Tier</th><th className="py-2.5 px-3 text-left font-bold text-white">Exact Formula / Range</th><th className="py-2.5 px-3 text-left font-bold text-white">Target Accuracy</th><th className="py-2.5 px-3 text-left font-bold text-white">What It Measures</th></tr></thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Net WPM</td><td className="py-2.5 px-3 text-gray-300">(Correct Chars / 5) / Minutes</td><td className="py-2.5 px-3 text-gray-300">97%+</td><td className="py-2.5 px-3 text-gray-300">True productive speed after error penalty</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Raw WPM</td><td className="py-2.5 px-3 text-gray-300">(Total Chars / 5) / Minutes</td><td className="py-2.5 px-3 text-gray-300">N/A</td><td className="py-2.5 px-3 text-gray-300">Peak finger speed including typos</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Consistency %</td><td className="py-2.5 px-3 text-gray-300">100 - Coeff. of Variation(WPM/sec)</td><td className="py-2.5 px-3 text-gray-300">80%+</td><td className="py-2.5 px-3 text-gray-300">Rhythm stability without hesitations</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Pro Developer Tier</td><td className="py-2.5 px-3 text-gray-300">65 – 95 WPM (Prose) / 50+ (Code)</td><td className="py-2.5 px-3 text-gray-300">96% – 99%</td><td className="py-2.5 px-3 text-gray-300">High-fluency daily IDE & documentation speed</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Mastering Both Prose Fluency & Symbol-Heavy Developer Typing</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Standard typing tests only measure lowercase English dictionary words, leaving software engineers unprepared for the hardest keys in daily programming: curly braces, arrow functions, colons, backticks, and underscores. PursTech combines Monkeytype-style telemetry (Net WPM, Raw WPM, Consistency %, and a live SVG speed graph) with dedicated JavaScript, Python, and Custom Text modes.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Always optimize for 97%+ accuracy before pushing raw speed. Every typo costs at least two recovery keystrokes and breaks your cognitive flow. Watch your Consistency % score on the post-test chart: smoother, steadier pacing beats erratic sprinting every time.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Your Personal Best is saved automatically in browser localStorage with zero accounts or tracking cookies. Pair daily 30-second drills with our Word Counter and Readability Checker for complete writing and coding productivity.</p>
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
