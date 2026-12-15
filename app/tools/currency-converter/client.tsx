"use client";
import AdSlot from "@/components/AdSlot";

import { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; // ✅ ADDED

const RELATED_TOOLS = [
  { icon: "🎂", name: "Age Calculator",       slug: "age-calculator"        },
  { icon: "⚖️",  name: "BMI Calculator",       slug: "bmi-calculator"        },
  { icon: "🔢", name: "Percentage Calculator", slug: "percentage-calculator" },
  { icon: "📏", name: "Unit Converter",        slug: "unit-converter"        },
  { icon: "🏦", name: "Loan Calculator",       slug: "loan-calculator"       },
  { icon: "📈", name: "Compound Interest",     slug: "compound-interest-calculator" },
  { icon: "🧾", name: "Tip Calculator",        slug: "tip-calculator"        },
];

const FAQ = [
  { q:"How do I convert euros to dollars (or yen to USD)?",
    a:"Pick the pair — EUR to USD, JPY to USD, CAD to USD or any of the 30+ currencies — and type any amount: 10, 50, 100 or 1000. The converted value appears instantly at the reference mid-market rate, and the swap button reverses the direction in one click." },
  { q:"Are the exchange rates live?",              a:"The rates shown are indicative reference rates updated periodically. For financial transactions always verify with your bank or a regulated exchange service as rates fluctuate constantly." },
  { q:"How many currencies are supported?",        a:"We support over 30 of the world's most commonly traded currencies covering every major economy and region." },
  { q:"What is a base currency?",                  a:"The base currency is the currency you are converting from. All other currencies are expressed as how much one unit of the base currency buys." },
  { q:"What is the mid-market rate?",              a:"The mid-market rate (also called the interbank rate) is the midpoint between buy and sell prices. Banks and exchange services add a margin on top of this rate — the gap is their profit." },
  { q:"Can I use this for business transactions?", a:"This tool is for informational purposes only. For business transactions, payroll or large transfers, always use a regulated financial institution or FX service." },
];

// Static reference rates vs USD (update periodically)
const RATES: Record<string, { rate: number; name: string; symbol: string; flag: string }> = {
  USD: { rate:1,       name:"US Dollar",        symbol:"$",   flag:"🇺🇸" },
  EUR: { rate:0.921,   name:"Euro",             symbol:"€",   flag:"🇪🇺" },
  GBP: { rate:0.790,   name:"British Pound",    symbol:"£",   flag:"🇬🇧" },
  JPY: { rate:149.50,  name:"Japanese Yen",     symbol:"¥",   flag:"🇯🇵" },
  CAD: { rate:1.358,   name:"Canadian Dollar",  symbol:"C$",  flag:"🇨🇦" },
  AUD: { rate:1.528,   name:"Australian Dollar",symbol:"A$",  flag:"🇦🇺" },
  CHF: { rate:0.896,   name:"Swiss Franc",      symbol:"Fr",  flag:"🇨🇭" },
  CNY: { rate:7.241,   name:"Chinese Yuan",     symbol:"¥",   flag:"🇨🇳" },
  INR: { rate:83.12,   name:"Indian Rupee",     symbol:"₹",   flag:"🇮🇳" },
  KRW: { rate:1325.0,  name:"S. Korean Won",    symbol:"₩",   flag:"🇰🇷" },
  SGD: { rate:1.342,   name:"Singapore Dollar", symbol:"S$",  flag:"🇸🇬" },
  HKD: { rate:7.820,   name:"Hong Kong Dollar", symbol:"HK$", flag:"🇭🇰" },
  NOK: { rate:10.56,   name:"Norwegian Krone",  symbol:"kr",  flag:"🇳🇴" },
  SEK: { rate:10.42,   name:"Swedish Krona",    symbol:"kr",  flag:"🇸🇪" },
  DKK: { rate:6.883,   name:"Danish Krone",     symbol:"kr",  flag:"🇩🇰" },
  NZD: { rate:1.629,   name:"NZ Dollar",        symbol:"NZ$", flag:"🇳🇿" },
  MXN: { rate:17.15,   name:"Mexican Peso",     symbol:"$",   flag:"🇲🇽" },
  BRL: { rate:4.973,   name:"Brazilian Real",   symbol:"R$",  flag:"🇧🇷" },
  ZAR: { rate:18.63,   name:"S. African Rand",  symbol:"R",   flag:"🇿🇦" },
  AED: { rate:3.673,   name:"UAE Dirham",       symbol:"د.إ", flag:"🇦🇪" },
  SAR: { rate:3.750,   name:"Saudi Riyal",      symbol:"﷼",   flag:"🇸🇦" },
  PKR: { rate:278.5,   name:"Pakistani Rupee",  symbol:"₨",   flag:"🇵🇰" },
  TRY: { rate:30.45,   name:"Turkish Lira",     symbol:"₺",   flag:"🇹🇷" },
  RUB: { rate:89.50,   name:"Russian Ruble",    symbol:"₽",   flag:"🇷🇺" },
  PLN: { rate:4.021,   name:"Polish Zloty",     symbol:"zł",  flag:"🇵🇱" },
  THB: { rate:35.10,   name:"Thai Baht",        symbol:"฿",   flag:"🇹🇭" },
  IDR: { rate:15580,   name:"Indonesian Rupiah",symbol:"Rp",  flag:"🇮🇩" },
  MYR: { rate:4.715,   name:"Malaysian Ringgit",symbol:"RM",  flag:"🇲🇾" },
  PHP: { rate:56.45,   name:"Philippine Peso",  symbol:"₱",   flag:"🇵🇭" },
  EGP: { rate:30.90,   name:"Egyptian Pound",   symbol:"£",   flag:"🇪🇬" },
};

function convert(amount: number, from: string, to: string): number {
  return (amount / RATES[from].rate) * RATES[to].rate;
}

function formatAmount(n: number): string {
  if (n >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (n >= 1)    return n.toFixed(4).replace(/\.?0+$/, "");
  return n.toFixed(6).replace(/\.?0+$/, "");
}

const POPULAR_PAIRS = [
  ["USD","EUR"],["USD","GBP"],["USD","JPY"],["EUR","GBP"],["USD","INR"],["USD","PKR"],
];

export default function CurrencyConverterClient() {
  // ✅ Track usage in Supabase → admin dashboard
  useTrackTool("currency-converter", "finance");

  const [amount,       setAmount]       = useState("1");
  const [from,         setFrom]         = useState("USD");
  const [to,           setTo]           = useState("EUR");
  // ✅ UI Enhancement: copy converted result
  const [resultCopied, setResultCopied] = useState(false);

  const num    = parseFloat(amount) || 0;
  const result = convert(num, from, to);
  const rate   = convert(1, from, to);

  const handleSwap = () => { setFrom(to); setTo(from); };

  // ✅ Copy the formatted result to clipboard
  const handleCopyResult = async () => {
    await navigator.clipboard.writeText(`${formatAmount(result)} ${to}`);
    setResultCopied(true);
    setTimeout(() => setResultCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">

      {/* ✅ QA FIX: Consistent Full Navbar */}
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

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-600 mb-6 flex items-center gap-2">
          <Link href="/" className="hover:text-gray-400">Home</Link><span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-400">Tools</Link><span aria-hidden="true">›</span>
          <Link href="/categories/finance" className="hover:text-gray-400">Finance Tools</Link><span aria-hidden="true">›</span>
          <span className="text-gray-400">Currency Converter</span>
        </nav>

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-4xl">💱</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold">Currency Converter — Euro to Dollar, CAD to USD &amp; More</h1>
              <p className="text-gray-500 mt-1">Convert euros to dollars, CAD to USD and 30+ world currencies with reference exchange rates — free, instant.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {["Free","No Login","30+ Currencies","Reference Rates","Instant"].map(b => (
              <span key={b} className="text-xs bg-[#6C3AFF]/10 text-[#6C3AFF] border border-[#6C3AFF]/20 px-3 py-1 rounded-full font-medium">
                ✓ {b}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex flex-col gap-5">

            {/* Main converter */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-6">

              {/* From */}
              <div className="mb-4">
                <label className="text-xs text-gray-500 font-medium block mb-2 uppercase tracking-wider">Amount</label>
                {/* ✅ QA FIX: Mobile responsiveness (stack on small screens) */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <input type="number" value={amount} onChange={e => setAmount(e.target.value)} min="0"
                    className="w-full sm:flex-1 px-4 py-4 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-2xl font-extrabold" />
                  <select value={from} onChange={e => setFrom(e.target.value)}
                    className="w-full sm:w-48 px-4 py-4 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm font-semibold">
                    {Object.entries(RATES).map(([code, info]) => (
                      <option key={code} value={code}>{info.flag} {code} — {info.name}</option>
                    ))}
                  </select>
                </div>
                
                {/* Quick amount presets */}
                <div className="flex flex-wrap gap-2 mt-3">
                  {[1, 10, 100, 1000, 10000].map(n => (
                    <button key={n} onClick={() => setAmount(String(n))}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all border ${
                        amount === String(n)
                          ? "bg-[#6C3AFF] text-white border-transparent"
                          : "bg-[#0A0A14] border-white/10 text-gray-500 hover:text-white hover:border-white/20"
                      }`}>
                      {n.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Swap */}
              <div className="flex items-center gap-4 my-4">
                <div className="flex-1 border-t border-white/5" />
                <button onClick={handleSwap}
                  className="w-10 h-10 rounded-full bg-[#6C3AFF]/20 hover:bg-[#6C3AFF] border border-[#6C3AFF]/30 flex items-center justify-center text-[#6C3AFF] hover:text-white transition-all font-bold text-lg">
                  ⇅
                </button>
                <div className="flex-1 border-t border-white/5" />
              </div>

              {/* To — ✅ UI Enhancement: copy button added */}
              <div>
                <label className="text-xs text-gray-500 font-medium block mb-2 uppercase tracking-wider">Converted To</label>
                {/* ✅ QA FIX: Mobile responsiveness (stack on small screens) */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="w-full sm:flex-1 px-4 py-4 rounded-xl bg-[#0A0A14] border border-[#6C3AFF]/20 flex items-center justify-between gap-2 overflow-hidden">
                    <span className="text-[#6C3AFF] text-2xl font-extrabold truncate">
                      {RATES[to].symbol}{formatAmount(result)}
                    </span>
                    <button onClick={handleCopyResult}
                      className="text-xs text-[#6C3AFF]/50 hover:text-[#6C3AFF] hover:bg-[#6C3AFF]/10 px-2 py-1 rounded-lg transition-all flex-shrink-0 font-bold"
                      title="Copy result">
                      {resultCopied ? "✅" : "📋"}
                    </button>
                  </div>
                  <select value={to} onChange={e => setTo(e.target.value)}
                    className="w-full sm:w-48 px-4 py-4 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm font-semibold">
                    {Object.entries(RATES).map(([code, info]) => (
                      <option key={code} value={code}>{info.flag} {code} — {info.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Rate info */}
              <div className="mt-4 bg-[#0A0A14] rounded-xl px-4 py-3 flex flex-wrap gap-4 text-xs text-gray-500">
                <span>1 {from} = <span className="text-white font-bold">{formatAmount(rate)} {to}</span></span>
                <span>1 {to} = <span className="text-white font-bold">{formatAmount(1/rate)} {from}</span></span>
                <span className="ml-auto text-gray-700">Reference rates — not for transactions</span>
              </div>
            </div>

            {/* Popular pairs */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">⭐ Popular Currency Pairs</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {POPULAR_PAIRS.map(([f, t]) => {
                  const r = convert(1, f, t);
                  return (
                    <button key={`${f}-${t}`}
                      onClick={() => { setFrom(f); setTo(t); setAmount("1"); }}
                      className="bg-[#0A0A14] hover:bg-[#6C3AFF]/10 border border-white/5 hover:border-[#6C3AFF]/30 rounded-xl p-3 text-left transition-all">
                      <div className="text-xs text-gray-500 mb-1">{RATES[f].flag} {f} → {RATES[t].flag} {t}</div>
                      <div className="text-sm font-bold text-white">1 {f} = <span className="text-[#6C3AFF]">{formatAmount(r)} {t}</span></div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* All currencies table */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-white/5">
                <h3 className="text-sm font-bold text-white">{amount || 1} {from} in all currencies</h3>
              </div>
              <div className="divide-y divide-white/5 max-h-72 overflow-y-auto">
                {Object.entries(RATES).filter(([code]) => code !== from).map(([code, info]) => (
                  <div key={code}
                    className={`flex items-center justify-between px-5 py-3 hover:bg-white/[0.02] transition-colors cursor-pointer ${code === to ? "bg-[#6C3AFF]/5" : ""}`}
                    onClick={() => setTo(code)}>
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{info.flag}</span>
                      <div>
                        <div className="text-sm font-semibold text-white">{code}</div>
                        <div className="text-xs text-gray-600">{info.name}</div>
                      </div>
                    </div>
                    <div className={`text-sm font-bold ${code === to ? "text-[#6C3AFF]" : "text-white"}`}>
                      {info.symbol}{formatAmount(convert(num || 1, from, code))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── Sidebar ── */}
          <div className="flex flex-col gap-4">

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-3">⚠️ Important Notice</h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                These are <strong className="text-gray-400">reference rates</strong> for informational use only. Actual rates from banks and exchange services will differ. Never use these rates for financial transactions, payroll, invoicing or legal purposes.
              </p>
            </div>

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">💡 Currency Tips</h3>
              <div className="space-y-2 text-xs text-gray-500">
                {[
                  "Compare rates from multiple banks before exchanging",
                  "Airport exchange desks typically have the worst rates",
                  "Credit cards often offer near mid-market rates",
                  "Avoid dynamic currency conversion (DCC) abroad",
                  "Wise and Revolut offer competitive FX rates",
                ].map(t => (
                  <div key={t} className="flex items-start gap-2">
                    <span className="text-[#6C3AFF] mt-0.5">→</span><span>{t}</span>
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

            <div className="bg-gradient-to-br from-[#6C3AFF]/20 to-[#00D4FF]/10 border border-[#6C3AFF]/20 rounded-2xl p-5 text-center">
              <div className="text-2xl mb-2">⚡</div>
              <h3 className="font-bold text-white text-sm mb-1">PursTech Pro</h3>
              <p className="text-gray-500 text-xs mb-4">Live rates, rate alerts, historical charts</p>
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
          <h2 className="text-2xl font-extrabold text-white mb-6">📖 How to Use the Currency Converter</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step:"1", title:"Enter an Amount",   desc:"Type the amount you want to convert in the top input field. The result updates automatically as you type." },
              { step:"2", title:"Select Currencies", desc:"Choose your source currency from the top dropdown and your target currency from the bottom dropdown. Hit the ⇅ button to swap them instantly." },
              { step:"3", title:"See All Rates",     desc:"The table below shows your amount converted into every supported currency at once. Click any row to set it as your target currency." },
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

        {/* ✅ QA FIX: FAQ using HTML <details> for AdSense compliance */}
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
      
        {/* ── Technical Deep-Dive & Reference Guide ── */}
        <section className="mt-14 bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8 space-y-4 min-w-0 w-full">
          <h2 className="text-xl md:text-2xl font-extrabold text-white">How Foreign Exchange Mid-Market Rates Work & How to Avoid Hidden FX Markups</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">When you look up an exchange rate between two currencies—such as US Dollars (USD) to Euros (EUR), British Pounds (GBP), or Pakistani Rupees (PKR)—the benchmark figure quoted on financial tickers is the interbank 'mid-market' rate: the midpoint between the wholesale buy (bid) and sell (ask) prices traded by global banks. Consumer banks, airport kiosks, and traditional wire services rarely give you this mid-market rate; instead, they embed a 2% to 7% spread markup directly into the exchange rate while advertising 'zero commission'.</p>
            <p className="text-gray-400 text-sm leading-relaxed">Another common travel trap is Dynamic Currency Conversion (DCC), where an overseas card terminal or ATM asks if you would like to be charged in your home currency rather than the local currency. Accepting DCC allows the merchant's processor to set an unfavorable exchange rate; always choose to pay in the local currency so your own card network (Visa or Mastercard) handles the conversion near the wholesale rate.</p>
            <p className="text-gray-400 text-sm leading-relaxed">PursTech's Currency Converter lets you compare 30+ major world currencies simultaneously in an all-currency reference matrix so you can benchmark quotes, estimate international invoices, and plan travel budgets instantly.</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="loan-calculator-with-extra-payments" href="/blog/loan-calculator-with-extra-payments" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Loan Calculator Guide: Extra Payments & Interest Math</div>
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

      {/* ✅ QA FIX: Consistent Full Footer */}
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
