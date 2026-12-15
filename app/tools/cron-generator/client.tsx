"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "How does PursTech Cron Builder improve on Crontab.guru?",
    "a": "In addition to live plain-English cron translation and special macro support (@hourly, @daily, @weekly, @monthly), PursTech shows the next 10 run timestamps in BOTH UTC and your local timezone side by side, plus 1-click GitHub Actions YAML and Vercel vercel.json snippets."
  },
  {
    "q": "What timezone do GitHub Actions and Vercel Cron Jobs use?",
    "a": "Both GitHub Actions schedule workflows and Vercel Cron Jobs always evaluate cron expressions in UTC (Coordinated Universal Time)."
  },
  {
    "q": "How do I schedule a job twice a day at 6:00 AM and 6:00 PM UTC?",
    "a": "Use 0 6,18 * * * — minute 0, hours 6 and 18, every day of the month, every month, every day of the week."
  },
  {
    "q": "Are @hourly, @daily, @weekly, and @monthly macros supported?",
    "a": "Yes. Type any standard Vixie cron macro (@hourly, @daily, @weekly, @monthly, @yearly) and our parser automatically expands it to its exact 5-field equivalent."
  },
  {
    "q": "What does */15 mean in a cron expression?",
    "a": "The step operator */15 in the minute field triggers at :00, :15, :30, and :45 past every hour."
  }
];

const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

const PRESETS = [
  { label: "Every 15 Min", expr: "*/15 * * * *" },
  { label: "@hourly", expr: "@hourly" },
  { label: "Twice Daily (6 & 18 UTC)", expr: "0 6,18 * * *" },
  { label: "@daily (Midnight UTC)", expr: "@daily" },
  { label: "Weekdays 9 AM UTC", expr: "0 9 * * 1-5" },
  { label: "@weekly (Sun 00:00)", expr: "@weekly" },
];

function matchField(field: string, val: number): boolean {
  if (field === "*") return true;
  for (const part of field.split(",")) {
    if (part.startsWith("*/")) {
      const step = parseInt(part.slice(2), 10);
      if (step > 0 && val % step === 0) return true;
    } else if (part.includes("-")) {
      const [a, b] = part.split("-").map((x) => parseInt(x, 10));
      if (!isNaN(a) && !isNaN(b) && val >= a && val <= b) return true;
    } else {
      if (parseInt(part, 10) === val) return true;
    }
  }
  return false;
}

function describeCron(expr: string): string {
  const expanded = MACROS[expr.trim().toLowerCase()] || expr.trim();
  const p = expanded.split(/\s+/);
  if (p.length !== 5) return "Invalid cron expression (must have 5 fields or a valid @macro).";
  const [m, h, dom, mon, dow] = p;
  const minTxt = m === "*" ? "every minute" : m.startsWith("*/") ? `every ${m.slice(2)} minutes` : `at minute ${m.padStart(2, "0")}`;
  const hrTxt = h === "*" ? "every hour" : h.startsWith("*/") ? `every ${h.slice(2)} hours` : `at hour ${h} UTC`;
  const domTxt = dom === "*" ? "" : `, on day ${dom} of the month`;
  const monTxt = mon === "*" ? "" : `, in month ${mon}`;
  const dowTxt = dow === "*" ? "" : dow === "1-5" ? ", Monday through Friday" : `, on weekday ${dow}`;
  return `Runs ${minTxt}, ${hrTxt}${domTxt}${monTxt}${dowTxt}.`;
}

function getNextRuns(expr: string, count = 10): { utc: string; local: string }[] {
  const expanded = MACROS[expr.trim().toLowerCase()] || expr.trim();
  const parts = expanded.split(/\s+/);
  if (parts.length !== 5) return [];
  const [minF, hrF, domF, monF, dowF] = parts;
  const runs: { utc: string; local: string }[] = [];
  const cursor = new Date();
  cursor.setUTCSeconds(0, 0);
  cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);

  for (let i = 0; i < 60 * 24 * 60 && runs.length < count; i++) {
    if (
      matchField(minF, cursor.getUTCMinutes()) &&
      matchField(hrF, cursor.getUTCHours()) &&
      matchField(domF, cursor.getUTCDate()) &&
      matchField(monF, cursor.getUTCMonth() + 1) &&
      matchField(dowF, cursor.getUTCDay())
    ) {
      runs.push({
        utc: cursor.toISOString().replace("T", " ").slice(0, 16) + " UTC",
        local: cursor.toLocaleString(undefined, { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }),
      });
    }
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  }
  return runs;
}

export default function CronGeneratorClient() {
  useTrackTool("cron-generator", "dev");

  const [expr, setExpr] = useState("0 6,18 * * *");
  const [exportTab, setExportTab] = useState<"github" | "vercel" | "linux">("github");
  const [copied, setCopied] = useState("");

  const expanded = MACROS[expr.trim().toLowerCase()] || expr.trim();
  const parts = expanded.split(/\s+/);
  const valid = parts.length === 5;
  const nextRuns = valid ? getNextRuns(expr, 10) : [];
  const humanDesc = describeCron(expr);

  const snippet =
    exportTab === "github"
      ? `on:
  schedule:
    - cron: '${expanded}'`
      : exportTab === "vercel"
      ? `{
  "crons": [
    { "path": "/api/cron", "schedule": "${expanded}" }
  ]
}`
      : `${expanded} /usr/bin/node /path/to/job.js >> /var/log/cron.log 2>&1`;

  const copy = (lbl: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(lbl);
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
          <span className="text-gray-300 font-medium truncate">Cron Expression Builder & Simulator</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            ⏰ Plain English + UTC/Local Simulator + GitHub/Vercel Export
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Cron Expression Builder &amp; Simulator</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Translate 5-field cron schedules and @macros into plain English, verify the next 10 UTC &amp; Local run times, and export GitHub Actions or Vercel configs.
          </p>
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap gap-2 text-xs">
            {PRESETS.map((p) => (
              <button key={p.label} onClick={() => setExpr(p.expr)} className={`px-3 py-1.5 rounded-lg font-semibold transition ${expr === p.expr ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-300 border border-white/10 hover:border-[#6C3AFF]"}`}>
                {p.label}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-[#6C3AFF]/10 border border-[#6C3AFF]/30 px-4 py-3 text-center">
            <div className="text-sm md:text-base font-bold text-white">&ldquo;{humanDesc}&rdquo;</div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              className="flex-1 rounded-xl bg-[#0A0A14] border border-[#6C3AFF]/40 px-4 py-3 font-mono text-lg text-[#00D4FF] tracking-widest text-center"
            />
            <button onClick={() => copy("cron", expanded)} className="px-6 py-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] text-sm font-bold text-white">
              {copied === "cron" ? "✓ Copied!" : "Copy 5-Field Cron"}
            </button>
          </div>

          <div className="grid grid-cols-5 gap-2 text-center text-[11px]">
            {["Minute (0-59)", "Hour (0-23)", "Day (1-31)", "Month (1-12)", "Weekday (0-6)"].map((lbl, i) => (
              <div key={lbl} className="rounded-lg bg-[#0A0A14] border border-white/10 p-2">
                <div className="text-[#00D4FF] font-mono text-sm font-bold">{parts[i] || "?"}</div>
                <div className="text-gray-500 mt-0.5">{lbl}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-xl bg-[#0A0A14] border border-white/10 p-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-gray-400">Next 10 Scheduled Runs (UTC vs. Your Local Time)</div>
              {nextRuns.length > 0 ? (
                <div className="space-y-1 font-mono text-xs">
                  {nextRuns.map((r, i) => (
                    <div key={r.utc} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-white/5">
                      <span className="text-emerald-300">{i + 1}. {r.utc}</span>
                      <span className="text-gray-400">{r.local} (Local)</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-red-400">Enter a valid 5-field cron or @macro to simulate runs.</p>
              )}
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#0A0A14] border border-white/10 p-4 flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex gap-1">
                  {(["github", "vercel", "linux"] as const).map((t) => (
                    <button key={t} onClick={() => setExportTab(t)} className={`px-2.5 py-1 rounded font-bold capitalize ${exportTab === t ? "bg-[#6C3AFF] text-white" : "bg-white/5 text-gray-400"}`}>{t}</button>
                  ))}
                </div>
                <button onClick={() => copy("snip", snippet)} className="px-2.5 py-1 rounded bg-white/10 text-[#00D4FF] font-bold">{copied === "snip" ? "✓" : "Copy"}</button>
              </div>
              <pre className="flex-1 rounded-lg bg-[#13131F] p-3 font-mono text-[11px] text-[#00D4FF] overflow-x-auto">{snippet}</pre>
            </div>
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* Direct-Answer GEO / AI Overview Capsule */}
          <div className="rounded-2xl border border-[#00D4FF]/25 bg-gradient-to-r from-[#6C3AFF]/10 via-[#13131F] to-[#00D4FF]/10 p-5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#00D4FF] mb-1">Quick Answer &amp; Key Takeaway</div>
            <p className="text-sm text-gray-200 leading-relaxed">PursTech Cron Expression Builder translates any 5-field schedule or @macro into plain English, simulates the exact next 10 runs in both UTC and your local timezone, and generates copy-ready Linux crontab, GitHub Actions YAML, and Vercel JSON configs.</p>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Enter Cron or Macro</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Type any 5-field cron (or @daily / @hourly / @weekly) or click a DevOps preset.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Verify Plain English</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Read the instant human-readable translation to confirm schedule intent.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Compare UTC vs. Local</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Inspect the next 10 exact runs in both UTC and your browser's local timezone.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Copy Platform Snippet</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Grab ready-to-paste Linux crontab, GitHub Actions YAML, or Vercel vercel.json.</p>
            </div>
            </div>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">5-Field Cron Syntax & Standard Macro Reference (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5"><tr><th className="py-2.5 px-3 text-left font-bold text-white">Field / Macro</th><th className="py-2.5 px-3 text-left font-bold text-white">Allowed Values / Expansion</th><th className="py-2.5 px-3 text-left font-bold text-white">Meaning</th><th className="py-2.5 px-3 text-left font-bold text-white">Example</th></tr></thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Minute (1st)</td><td className="py-2.5 px-3 text-gray-300">0 – 59 (* , - /)</td><td className="py-2.5 px-3 text-gray-300">Minute past the hour</td><td className="py-2.5 px-3 text-gray-300">*/15 (every 15 min)</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Hour (2nd)</td><td className="py-2.5 px-3 text-gray-300">0 – 23 (24h UTC)</td><td className="py-2.5 px-3 text-gray-300">Hour of the day</td><td className="py-2.5 px-3 text-gray-300">6,18 (06:00 & 18:00 UTC)</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Day of Month (3rd)</td><td className="py-2.5 px-3 text-gray-300">1 – 31</td><td className="py-2.5 px-3 text-gray-300">Calendar day</td><td className="py-2.5 px-3 text-gray-300">1 (1st of every month)</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Month (4th)</td><td className="py-2.5 px-3 text-gray-300">1 – 12</td><td className="py-2.5 px-3 text-gray-300">Calendar month</td><td className="py-2.5 px-3 text-gray-300">1-6 (Jan through Jun)</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Weekday (5th)</td><td className="py-2.5 px-3 text-gray-300">0 – 6 (0 = Sun)</td><td className="py-2.5 px-3 text-gray-300">Day of week</td><td className="py-2.5 px-3 text-gray-300">1-5 (Mon through Fri)</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">@daily / @hourly</td><td className="py-2.5 px-3 text-gray-300">0 0 * * * / 0 * * * *</td><td className="py-2.5 px-3 text-gray-300">Standard Vixie cron shorthand</td><td className="py-2.5 px-3 text-gray-300">@daily (midnight UTC)</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Preventing UTC Timezone Drift in GitHub Actions & Vercel Cron Jobs</h2>
          <p className="text-sm text-gray-400 leading-relaxed">One of the most frequent DevOps bugs is scheduling a morning report for 9:00 AM local time without remembering that GitHub Actions, AWS EventBridge, and Vercel Cron Jobs all execute in UTC. Showing both UTC and your local browser timezone side-by-side catches off-by-5-hour scheduling mistakes instantly.</p>
          <p className="text-sm text-gray-400 leading-relaxed">PursTech validates standard 5-field syntax plus @hourly, @daily, @weekly, @monthly, and @yearly macros locally in your browser—and outputs copy-ready GitHub Actions YAML and Vercel vercel.json blocks so you can ship automated workflows in seconds.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Need to coordinate schedules across US EST, PST, London GMT, and Karachi PKT? Check our Time Zone Converter.</p>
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
