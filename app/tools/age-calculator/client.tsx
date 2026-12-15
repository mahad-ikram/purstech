"use client";
import AdSlot from "@/components/AdSlot";

import { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; // ✅ ADDED

const RELATED_TOOLS = [
  { icon:"⚖️", name:"BMI Calculator",        slug:"bmi-calculator"        },
  { icon:"🔢", name:"Percentage Calculator",  slug:"percentage-calculator" },
  { icon:"📏", name:"Unit Converter",         slug:"unit-converter"        },
  { icon:"💱", name:"Currency Converter",     slug:"currency-converter"    },
  { icon:"🏦", name:"Loan Calculator",        slug:"loan-calculator"       },
  { icon:"📈", name:"Compound Interest",      slug:"compound-interest-calculator" },
  { icon:"🌍", name:"Time Zone Converter",    slug:"time-zone-converter"   },
];

const FAQ = [
  { q:"What is my chronological age?",
    a:"Chronological age is simply the time that has passed since your birth — exactly what this calculator measures, in years, months and days. It is the figure used for school entry cut-offs, assessments and standardized testing paperwork." },
  { q:"How do I calculate a child's age in years, months and days?",
    a:"Enter the child's date of birth and you instantly get their exact age in the years-months-days format that school forms, pediatric visits and milestone trackers ask for — plus a countdown to the next birthday." },
  { q:"How is my age calculated?",              a:"Your age is calculated by finding the difference between your date of birth and today's date (or a custom target date). The result accounts for leap years and exact month/day differences."       },
  { q:"What is the next birthday countdown for?",a:"It shows exactly how many days are left until your next birthday — useful for planning parties, sending reminders or just satisfying curiosity."                                                 },
  { q:"Can I calculate age between two custom dates?", a:"Yes — change the 'Calculate Age On' date to any date you choose. The tool calculates the exact difference in years, months and days between any two dates."                             },
  { q:"How are months and days calculated exactly?",   a:"The tool calculates complete years first, then remaining complete months, then remaining days. This gives the most precise result rather than just dividing total days."                  },
  { q:"What is the day of the week I was born?", a:"Using the date you enter, the tool calculates which day of the week that date fell on using JavaScript's built-in Date object."                                                               },
];

function calcAge(dob: Date, target: Date) {
  let years  = target.getFullYear() - dob.getFullYear();
  let months = target.getMonth()    - dob.getMonth();
  let days   = target.getDate()     - dob.getDate();

  if (days < 0) {
    months--;
    const prevMonth = new Date(target.getFullYear(), target.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) { years--; months += 12; }

  const totalDays    = Math.floor((target.getTime() - dob.getTime()) / 86400000);
  const totalWeeks   = Math.floor(totalDays / 7);
  const totalMonths  = years * 12 + months;
  const totalHours   = totalDays * 24;
  const totalMinutes = totalHours * 60;

  let nextBirthday = new Date(target.getFullYear(), dob.getMonth(), dob.getDate());
  if (nextBirthday <= target) nextBirthday.setFullYear(target.getFullYear() + 1);
  const daysToNextBirthday = Math.ceil((nextBirthday.getTime() - target.getTime()) / 86400000);

  const daysOfWeek = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const dayBorn    = daysOfWeek[dob.getDay()];

  return { years, months, days, totalDays, totalWeeks, totalMonths, totalHours, totalMinutes, daysToNextBirthday, dayBorn };
}

const TODAY = new Date().toISOString().split("T")[0];

export default function AgeCalculatorClient() {
  // ✅ Track tool usage in Supabase via admin dashboard
  useTrackTool("age-calculator", "finance");

  const [dob,     setDob]     = useState("");
  const [target,  setTarget]  = useState(TODAY);
  const [result,  setResult]  = useState<ReturnType<typeof calcAge> | null>(null);
  const [error,   setError]   = useState("");

  const handleCalculate = () => {
    if (!dob) { setError("Please enter a date of birth."); return; }
    const dobDate    = new Date(dob);
    const targetDate = new Date(target);
    if (dobDate >= targetDate) { setError("Date of birth must be before the target date."); return; }
    if (dobDate.getFullYear() < 1900) { setError("Please enter a valid date after 1900."); return; }
    setError("");
    setResult(calcAge(dobDate, targetDate));
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">

      {/* ── Navbar — fixed: sticky + backdrop ── */}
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

        {/* ── Breadcrumb — aria-label added ── */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-600 mb-6 flex items-center gap-2">
          <Link href="/" className="hover:text-gray-400">Home</Link><span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-400">Tools</Link><span aria-hidden="true">›</span>
          <Link href="/categories/finance" className="hover:text-gray-400">Finance Tools</Link><span aria-hidden="true">›</span>
          <span className="text-gray-400">Age Calculator</span>
        </nav>

        {/* Hero */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-4xl">🎂</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold">Chronological Age Calculator — How Old Am I?</h1>
              <p className="text-gray-500 mt-1">
                Calculate your exact age — or a child's age — in years, months and days, today or on any specific date.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {["Free","No Login","Exact Age","Next Birthday Countdown","Day You Were Born"].map(b => (
              <span key={b} className="text-xs bg-[#6C3AFF]/10 text-[#6C3AFF] border border-[#6C3AFF]/20 px-3 py-1 rounded-full font-medium">
                ✓ {b}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex flex-col gap-5">

            {/* Inputs */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-6 flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="dob" className="text-xs text-gray-500 font-medium block mb-2 uppercase tracking-wider">Date of Birth</label>
                  <input id="dob" type="date" value={dob} onChange={e => setDob(e.target.value)} max={TODAY}
                    className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm" />
                </div>
                <div>
                  <label htmlFor="target" className="text-xs text-gray-500 font-medium block mb-2 uppercase tracking-wider">Calculate Age On</label>
                  <input id="target" type="date" value={target} onChange={e => setTarget(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm" />
                </div>
              </div>

              {error && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm">{error}</div>
              )}

              <button onClick={handleCalculate}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] hover:opacity-90 text-white font-extrabold text-lg transition-all shadow-xl shadow-violet-900/30">
                🎂 Calculate Age
              </button>
            </div>

            {/* Results */}
            {result && (
              <div className="flex flex-col gap-4">
                <div className="bg-[#13131F] border border-[#6C3AFF]/30 rounded-2xl p-6 text-center">
                  <div className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-3">Your Age</div>
                  <div className="flex items-end justify-center gap-4 flex-wrap">
                    {[
                      { value: result.years,  label: "Years"  },
                      { value: result.months, label: "Months" },
                      { value: result.days,   label: "Days"   },
                    ].map((s, i) => (
                      <div key={s.label} className="text-center">
                        {i > 0 && <span className="text-gray-600 text-2xl mr-4">:</span>}
                        <div className="text-5xl font-extrabold text-white">{s.value}</div>
                        <div className="text-xs text-gray-500 mt-1">{s.label}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { label:"Total Days",    value:result.totalDays.toLocaleString(),    color:"text-[#6C3AFF]"  },
                    { label:"Total Weeks",   value:result.totalWeeks.toLocaleString(),   color:"text-[#00D4FF]"  },
                    { label:"Total Months",  value:result.totalMonths.toLocaleString(),  color:"text-green-400"  },
                    { label:"Total Hours",   value:result.totalHours.toLocaleString(),   color:"text-yellow-400" },
                    { label:"Total Minutes", value:result.totalMinutes.toLocaleString(), color:"text-pink-400"   },
                    { label:"Day Born",      value:result.dayBorn,                       color:"text-orange-400" },
                  ].map(s => (
                    <div key={s.label} className="bg-[#13131F] border border-white/5 rounded-2xl p-4 text-center">
                      <div className={`text-xl font-extrabold ${s.color}`}>{s.value}</div>
                      <div className="text-xs text-gray-500 mt-1">{s.label}</div>
                    </div>
                  ))}
                </div>

                <div className="bg-gradient-to-r from-[#6C3AFF]/10 to-[#00D4FF]/10 border border-[#6C3AFF]/20 rounded-2xl p-5 flex items-center gap-4">
                  <span className="text-3xl">🎉</span>
                  <div>
                    <div className="font-bold text-white">Next Birthday</div>
                    <div className="text-gray-400 text-sm">
                      {result.daysToNextBirthday === 0
                        ? "🎂 Happy Birthday! Today is your birthday!"
                        : `${result.daysToNextBirthday} day${result.daysToNextBirthday === 1 ? "" : "s"} away`}
                    </div>
                  </div>
                  {result.daysToNextBirthday > 0 && (
                    <div className="ml-auto text-3xl font-extrabold text-[#6C3AFF]">{result.daysToNextBirthday}</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="flex flex-col gap-4">
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">💡 Did You Know?</h3>
              <div className="space-y-3 text-xs text-gray-500">
                {[
                  "Leap years have 366 days instead of 365.",
                  "The oldest verified person lived to 122 years.",
                  "Your heart beats ~100,000 times per day.",
                  "You blink ~15–20 times per minute.",
                  "In a 70-year life you sleep ~23 years.",
                ].map(f => (
                  <div key={f} className="flex items-start gap-2">
                    <span className="text-[#6C3AFF] mt-0.5">→</span>
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">🔧 Related Tools</h3>
              <div className="space-y-2">
                {RELATED_TOOLS.map(tool => (
                  <Link key={tool.slug} href={`/tools/${tool.slug}`}
                    className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#0A0A14] transition-colors group">
                    <span className="text-xl">{tool.icon}</span>
                    <span className="text-sm text-gray-400 group-hover:text-white transition-colors">{tool.name}</span>
                    <span className="ml-auto text-gray-700 group-hover:text-[#6C3AFF] transition-colors">→</span>
                  </Link>
                ))}
              </div>
            </div>

            {/* ✅ Fixed: was <button> with no href — now <Link href="/pro"> */}
            <div className="bg-gradient-to-br from-[#6C3AFF]/20 to-[#00D4FF]/10 border border-[#6C3AFF]/20 rounded-2xl p-5 text-center">
              <div className="text-2xl mb-2">⚡</div>
              <h3 className="font-bold text-white text-sm mb-1">PursTech Pro</h3>
              <p className="text-gray-500 text-xs mb-4">Unlimited usage, zero ads, API access</p>
              <Link href="/pro"
                className="block w-full py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#FF3A6C] text-white text-sm font-bold transition-all text-center">
                Get Pro — $7/mo
              </Link>
            </div>
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* How to Use */}
        <section className="mt-16">
          <h2 className="text-2xl font-extrabold text-white mb-6">📖 How to Use the Age Calculator</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step:"1", title:"Enter Date of Birth",  desc:"Select your date of birth using the date picker. You can type it in or click the calendar icon."                },
              { step:"2", title:"Choose Target Date",   desc:"By default this is today. Change it to any date to calculate age at a specific point in time."                 },
              { step:"3", title:"View Your Results",    desc:"Click Calculate to see your exact age in years, months and days, plus total days, weeks, hours, minutes and birthday countdown." },
            ].map(s => (
              <div key={s.step} className="bg-[#13131F] border border-white/5 rounded-2xl p-6">
                <div className="w-10 h-10 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/30 flex items-center justify-center text-[#6C3AFF] font-black text-lg mb-4">
                  {s.step}
                </div>
                <h3 className="font-bold text-white mb-2">{s.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-16">
          <h2 className="text-2xl font-extrabold text-white mb-6">❓ Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQ.map((item, i) => (
              <details key={i} className="group bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden hover:border-[#6C3AFF]/20 transition-all">
                <summary className="px-6 py-4 cursor-pointer flex items-center justify-between gap-4 text-white font-semibold text-sm list-none">
                  <span>{item.q}</span>
                  <span className="text-[#6C3AFF] text-xl flex-shrink-0 transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="px-6 pb-5 text-gray-400 text-sm leading-relaxed">{item.a}</div>
              </details>
            ))}
          </div>
        </section>
      
        
        {/* ── Age by Birth Year Quick Reference Table (Featured Snippet Ready) ── */}
        <section className="mt-12 bg-[#13131F] border border-white/5 rounded-2xl p-6 overflow-hidden min-w-0 w-full">
          <h2 className="text-xl font-extrabold text-white mb-2">Age by Year of Birth Reference Chart (2026)</h2>
          <p className="text-gray-400 text-xs sm:text-sm mb-5 leading-relaxed">
            Need a quick lookup by birth year before entering your exact day and month of birth above? This chart shows the exact age reached on your birthday in 2026 alongside common legal and retirement milestones:
          </p>
          <div className="overflow-x-auto w-full">
            <table className="w-full text-xs sm:text-sm text-left border-collapse min-w-[520px]">
              <thead>
                <tr className="border-b border-white/10 text-gray-400 bg-[#0A0A14]">
                  <th className="py-3 px-4 font-bold text-white">Birth Year (DOB)</th>
                  <th className="py-3 px-4 font-bold text-[#6C3AFF]">Age in 2026 (After Birthday)</th>
                  <th className="py-3 px-4 font-bold">Age Before Birthday</th>
                  <th className="py-3 px-4 font-bold">Milestone / Generation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-300">
                {[
                  ["1961", "65 years old", "64 years old", "Medicare / Standard Retirement Milestone"],
                  ["1966", "60 years old", "59 years old", "Generation X"],
                  ["1976", "50 years old", "49 years old", "Catch-up Retirement Contribution Milestone"],
                  ["1986", "40 years old", "39 years old", "Millennial (Gen Y)"],
                  ["1991", "35 years old", "34 years old", "Millennial (Gen Y)"],
                  ["1996", "30 years old", "29 years old", "Millennial / Gen Z Cusp"],
                  ["2001", "25 years old", "24 years old", "Generation Z (Car Rental / Insurance Tier)"],
                  ["2005", "21 years old", "20 years old", "Generation Z (US Legal Adult Milestone)"],
                  ["2008", "18 years old", "17 years old", "Voting & Legal Majority Milestone"],
                  ["2010", "16 years old", "15 years old", "Driver's License Eligibility Milestone"],
                  ["2020", "6 years old",  "5 years old",  "Elementary School Entry (Gen Alpha)"],
                ].map(([yr, after, before, note]) => (
                  <tr key={yr} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-2.5 px-4 font-mono font-bold text-white">{yr}</td>
                    <td className="py-2.5 px-4 font-bold text-[#00D4FF]">{after}</td>
                    <td className="py-2.5 px-4">{before}</td>
                    <td className="py-2.5 px-4 text-gray-400">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── Technical Deep-Dive & Reference Guide ── */}
        <section className="mt-14 bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8 space-y-4 min-w-0 w-full">
          <h2 className="text-xl md:text-2xl font-extrabold text-white">How Chronological Age Calculation Handles Leap Years & Calendar Boundaries</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">Calculating chronological age between two calendar dates appears straightforward at first glance, yet calendar arithmetic involves irregular month lengths (28, 29, 30, or 31 days) and the Gregorian leap-year cycle. Under the Gregorian calendar rules established in 1582, a year is a leap year if it is divisible by 4, except for end-of-century years (divisible by 100), which must also be divisible by 400 (meaning 2000 was a leap year, while 1900 was not). PursTech's Age Calculator computes exact calendar intervals by evaluating year, month, and day boundaries sequentially rather than dividing total elapsed days by an approximate 365.2425-day average.</p>
            <p className="text-gray-400 text-sm leading-relaxed">When borrowing days across a month boundary—for example, calculating the exact age on March 10 for someone born on January 31—the algorithm inspects the actual number of days in the preceding month of the target year. This matches the official chronological age method used by pediatricians, school admissions boards, civil service examinations, insurance actuaries, and retirement benefit administrators (such as Social Security and pension funds).</p>
            <p className="text-gray-400 text-sm leading-relaxed">Alongside the year-month-day breakdown, the calculator converts the exact UTC timestamp delta into total elapsed weeks, days, hours, and minutes, and computes the precise countdown to your next birthday (handling February 29 leap-day birthdays cleanly in non-leap years).</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="bmi-calculator-guide-what-your-score-means" href="/blog/bmi-calculator-guide-what-your-score-means" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">BMI Calculator Guide: What Your Score Means</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="loan-calculator-with-extra-payments" href="/blog/loan-calculator-with-extra-payments" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Loan Calculator Guide With Extra Payments</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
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

      {/* ── Footer — fixed: added Privacy + Terms + Contact ── */}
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
