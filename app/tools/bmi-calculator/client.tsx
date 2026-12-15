"use client";
import AdSlot from "@/components/AdSlot";

import { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; 

const RELATED_TOOLS = [
  { icon:"🎂", name:"Age Calculator",       slug:"age-calculator"        },
  { icon:"🔢", name:"Percentage Calculator", slug:"percentage-calculator" },
  { icon:"📏", name:"Unit Converter",        slug:"unit-converter"        },
  { icon:"💱", name:"Currency Converter",    slug:"currency-converter"    },
  { icon:"🏦", name:"Loan Calculator",       slug:"loan-calculator"       },
];

const FAQ = [
  { q:"Is the BMI calculation different for women and men?",
    a:"No — the standard adult BMI formula (weight divided by height squared, kg/m²) and the category ranges are identical for women and men. BMI does not account for differences in body composition, such as muscle versus fat, which is why it is a screening measure rather than a diagnosis." },
  { q:"How do I calculate BMI in kilograms?",
    a:"Switch the calculator to metric and enter your weight in kilograms and height in centimetres. The formula is weight ÷ height² using metres: for example, 70 kg at 175 cm is 70 ÷ 1.75² = 22.9 — inside the healthy range." },
  { q:"What is BMI Prime?",
    a:"BMI Prime is your BMI divided by 25 (the upper limit of healthy BMI). A value below 1.0 is in the healthy range, above 1.0 is overweight. It makes it easy to see how far from healthy your BMI is." },
  { q:"What is BMI?",                a:"Body Mass Index (BMI) is a simple calculation using height and weight to estimate body fat levels. It's used as a screening tool to identify potential weight-related health issues." },
  { q:"What is a healthy BMI range?",a:"For most adults, a BMI between 18.5 and 24.9 is considered healthy. Below 18.5 is underweight, 25–29.9 is overweight, and 30 or above is considered obese." },
  { q:"Is BMI accurate?",            a:"BMI is a useful general screening tool but has limitations. It doesn't account for muscle mass, bone density, age, sex or ethnicity. Athletes with high muscle mass may have a high BMI without excess fat." },
  { q:"How is BMI calculated?",      a:"BMI = weight (kg) ÷ height (m)². In imperial units: BMI = (weight in lbs × 703) ÷ height in inches². Our tool handles both automatically." },
  { q:"What is the BMI Prime?",      a:"BMI Prime is your BMI divided by 25 (the upper limit of healthy BMI). A value below 1 is healthy, above 1 is overweight. It makes it easy to see how far from healthy your BMI is." },
];

const BMI_CATEGORIES = [
  { label:"Severely Underweight", min:0,    max:16,   color:"bg-blue-500",   text:"text-blue-400",   ring:"ring-blue-500/30"   },
  { label:"Underweight",          min:16,   max:18.5, color:"bg-cyan-500",   text:"text-cyan-400",   ring:"ring-cyan-500/30"   },
  { label:"Healthy Weight",       min:18.5, max:25,   color:"bg-green-500",  text:"text-green-400",  ring:"ring-green-500/30"  },
  { label:"Overweight",           min:25,   max:30,   color:"bg-yellow-500", text:"text-yellow-400", ring:"ring-yellow-500/30" },
  { label:"Obese Class I",        min:30,   max:35,   color:"bg-orange-500", text:"text-orange-400", ring:"ring-orange-500/30" },
  { label:"Obese Class II",       min:35,   max:40,   color:"bg-red-500",    text:"text-red-400",    ring:"ring-red-500/30"    },
  { label:"Obese Class III",      min:40,   max:100,  color:"bg-red-700",    text:"text-red-300",    ring:"ring-red-700/30"    },
];

function getCategory(bmi: number) {
  return BMI_CATEGORIES.find(c => bmi >= c.min && bmi < c.max) || BMI_CATEGORIES[BMI_CATEGORIES.length - 1];
}

function calcBMI(weight: number, height: number, unit: "metric"|"imperial", heightFt: number, heightIn: number) {
  let bmi: number, weightKg: number, heightM: number;
  if (unit === "metric") {
    weightKg = weight; heightM = height / 100; bmi = weightKg / (heightM * heightM);
  } else {
    const totalIn = heightFt * 12 + heightIn;
    bmi = (weight * 703) / (totalIn * totalIn);
    weightKg = weight * 0.453592; heightM = totalIn * 0.0254;
  }
  const bmiPrime     = bmi / 25;
  const healthyMinKg = 18.5 * heightM * heightM;
  const healthyMaxKg = 24.9 * heightM * heightM;
  return { bmi, bmiPrime, healthyMinKg, healthyMaxKg, healthyMinLb: healthyMinKg * 2.20462, healthyMaxLb: healthyMaxKg * 2.20462 };
}

export default function BMIClient() {
  // ✅ Track usage in Supabase → admin dashboard
  useTrackTool("bmi-calculator", "finance");

  const [unit,     setUnit]     = useState<"metric"|"imperial">("metric");
  const [weight,   setWeight]   = useState("");
  const [height,   setHeight]   = useState("");
  const [heightFt, setHeightFt] = useState("");
  const [heightIn, setHeightIn] = useState("");
  const [result,   setResult]   = useState<ReturnType<typeof calcBMI> | null>(null);
  const [error,    setError]    = useState("");

  const handleCalc = () => {
    const w = parseFloat(weight), h = parseFloat(height);
    const ft = parseFloat(heightFt) || 0, ins = parseFloat(heightIn) || 0;
    if (!w || w <= 0) { setError("Please enter a valid weight."); return; }
    if (unit === "metric" && (!h || h <= 0)) { setError("Please enter a valid height in cm."); return; }
    if (unit === "imperial" && ft <= 0 && ins <= 0) { setError("Please enter a valid height."); return; }
    setError("");
    setResult(calcBMI(w, h, unit, ft, ins));
  };

  const category = result ? getCategory(result.bmi) : null;
  // Gauge: map BMI 10–50 to 0–100%
  const bmiPct = result ? Math.min(98, Math.max(2, ((result.bmi - 10) / 40) * 100)) : 0;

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
          <span className="text-gray-400">BMI Calculator</span>
        </nav>

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-4xl">⚖️</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold">BMI Calculator — Body Mass Index &amp; Healthy Weight</h1>
              <p className="text-gray-500 mt-1">Calculate your Body Mass Index and find your healthy weight range — metric or imperial.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {["Free","No Login","Metric & Imperial","Healthy Range","BMI Prime"].map(b => (
              <span key={b} className="text-xs bg-[#6C3AFF]/10 text-[#6C3AFF] border border-[#6C3AFF]/20 px-3 py-1 rounded-full font-medium">✓ {b}</span>
            ))}
          </div>
        </div>

        {/* 3-col grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex flex-col gap-5">

            {/* Input card */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-6 flex flex-col gap-5">

              {/* Unit toggle */}
              <div className="bg-[#0A0A14] rounded-2xl p-1 flex gap-1">
                {(["metric","imperial"] as const).map(u => (
                  <button key={u} onClick={() => { setUnit(u); setResult(null); setError(""); }}
                    className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${
                      unit === u ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
                    }`}>
                    {u === "metric" ? "🌍 Metric (kg / cm)" : "🇺🇸 Imperial (lb / ft)"}
                  </button>
                ))}
              </div>

              {/* Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-gray-500 font-medium block mb-2 uppercase tracking-wider">
                    Weight ({unit === "metric" ? "kg" : "lbs"})
                  </label>
                  <input type="number" value={weight} onChange={e => setWeight(e.target.value)}
                    placeholder={unit === "metric" ? "e.g. 70" : "e.g. 154"}
                    className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm" />
                </div>
                <div>
                  <label className="text-xs text-gray-500 font-medium block mb-2 uppercase tracking-wider">
                    Height ({unit === "metric" ? "cm" : "ft / in"})
                  </label>
                  {unit === "metric" ? (
                    <input type="number" value={height} onChange={e => setHeight(e.target.value)} placeholder="e.g. 175"
                      className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm" />
                  ) : (
                    <div className="flex gap-2">
                      <input type="number" value={heightFt} onChange={e => setHeightFt(e.target.value)} placeholder="ft"
                        className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm" />
                      <input type="number" value={heightIn} onChange={e => setHeightIn(e.target.value)} placeholder="in"
                        className="w-full px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm" />
                    </div>
                  )}
                </div>
              </div>

              {error && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm">{error}</div>
              )}

              <button onClick={handleCalc}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] hover:opacity-90 text-white font-extrabold text-lg transition-all shadow-xl shadow-violet-900/30">
                ⚖️ Calculate BMI
              </button>
            </div>

            {/* ── RESULTS ── */}
            {result && category && (
              <div className="flex flex-col gap-4">

                {/* ── UI ENHANCEMENT 1: BMI score uses category colour ── */}
                <div className={`bg-[#13131F] border rounded-2xl p-6 text-center ${category.ring} ring-1`}>
                  <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">Your BMI</div>
                  {/* Dynamic colour */}
                  <div className={`text-7xl font-extrabold mb-3 transition-colors ${category.text}`}>
                    {result.bmi.toFixed(1)}
                  </div>
                  <span className={`text-sm font-extrabold px-5 py-2 rounded-full ${category.color.replace('bg-', 'bg-').replace('500', '500/20')} ${category.text} border border-current/30`}>
                    {category.label}
                  </span>
                </div>

                {/* ── UI ENHANCEMENT 2: Gauge with BMI value label on marker ── */}
                <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
                  <div className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-4">BMI Scale</div>
                  {/* Label floats above marker */}
                  <div className="relative mb-1" style={{ paddingTop: "28px" }}>
                    <div
                      className="absolute -top-0 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                      style={{ left: `${bmiPct}%` }}
                    >
                      <span className={`text-xs font-extrabold px-2 py-0.5 rounded-full ${category.color.replace('bg-', 'bg-').replace('500', '500/90')} text-white whitespace-nowrap shadow`}>
                        {result.bmi.toFixed(1)}
                      </span>
                      <span className="w-0.5 h-2 bg-white/60 block mt-0.5" />
                    </div>
                    {/* Coloured zone strip */}
                    <div className="relative h-4 rounded-full overflow-hidden flex">
                      {["bg-blue-500","bg-cyan-500","bg-green-500","bg-yellow-500","bg-orange-500","bg-red-500"].map((c, i) => (
                        <div key={i} className={`${c} flex-1`} />
                      ))}
                      {/* Marker line */}
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg rounded-full"
                        style={{ left: `${bmiPct}%`, transform: "translateX(-50%)" }}
                      />
                    </div>
                  </div>
                  <div className="flex justify-between text-[10px] text-gray-600 mt-1">
                    <span>10</span><span>16</span><span>18.5</span><span>25</span><span>30</span><span>35</span><span>40+</span>
                  </div>

                  {/* ── UI ENHANCEMENT 3: BMI Prime visual bar ── */}
                  <div className="mt-5 pt-4 border-t border-white/5">
                    <div className="flex justify-between items-center text-xs mb-2">
                      <span className="text-gray-500 font-medium">BMI Prime</span>
                      <span className={`font-extrabold ${result.bmiPrime <= 1 ? "text-green-400" : "text-orange-400"}`}>
                        {result.bmiPrime.toFixed(2)}{" "}
                        <span className="font-normal opacity-75">{result.bmiPrime <= 1 ? "✓ Healthy range" : "↑ Above healthy"}</span>
                      </span>
                    </div>
                    <div className="relative h-2 bg-[#0A0A14] rounded-full overflow-hidden">
                      <div
                        className={`absolute inset-y-0 left-0 rounded-full transition-all ${result.bmiPrime <= 1 ? "bg-green-500" : "bg-orange-500"}`}
                        style={{ width: `${Math.min(100, result.bmiPrime * 50)}%` }}
                      />
                      {/* 1.0 = healthy threshold marker */}
                      <div className="absolute top-0 bottom-0 w-px bg-white/40" style={{ left: "50%" }} />
                    </div>
                    <div className="flex justify-between text-[10px] text-gray-600 mt-1">
                      <span>0</span>
                      <span className="text-green-400/60">1.0 = healthy limit</span>
                      <span>2.0</span>
                    </div>
                  </div>
                </div>

                {/* Stats grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { label:"Healthy Min", value:`${result.healthyMinKg.toFixed(1)} kg`, sub:`${result.healthyMinLb.toFixed(0)} lb`, color:"text-green-400" },
                    { label:"Healthy Max", value:`${result.healthyMaxKg.toFixed(1)} kg`, sub:`${result.healthyMaxLb.toFixed(0)} lb`, color:"text-green-400" },
                    { label:"Category",    value:category.label, sub:"", color:category.text },
                  ].map(s => (
                    <div key={s.label} className="bg-[#13131F] border border-white/5 rounded-2xl p-4 text-center">
                      <div className={`text-base font-extrabold ${s.color}`}>{s.value}</div>
                      {s.sub && <div className="text-xs text-gray-600 mt-0.5">{s.sub}</div>}
                      <div className="text-xs text-gray-500 mt-1">{s.label}</div>
                    </div>
                  ))}
                </div>

                {/* ── UI ENHANCEMENT 4: Health disclaimer ── */}
                <div className="flex items-start gap-3 bg-yellow-400/5 border border-yellow-400/15 rounded-xl px-4 py-3">
                  <span className="text-yellow-400 flex-shrink-0">⚕️</span>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    BMI is a screening tool, not a medical diagnosis. Consult a healthcare professional for personalised advice, especially if you have concerns about your weight or health.
                  </p>
                </div>
              </div>
            )}

            {/* BMI categories table */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden">
              <div className="px-5 py-3 border-b border-white/5">
                <h3 className="text-sm font-bold text-white">BMI Categories Reference</h3>
              </div>
              {BMI_CATEGORIES.map(cat => {
                const isActive = result && result.bmi >= cat.min && result.bmi < cat.max;
                return (
                  <div key={cat.label}
                    className={`flex items-center justify-between px-5 py-3 border-b border-white/5 last:border-0 transition-colors ${isActive ? "bg-white/[0.04]" : ""}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-3 h-3 rounded-full flex-shrink-0 ${cat.color}`} />
                      <span className={`text-sm ${isActive ? cat.text + " font-semibold" : "text-white"}`}>{cat.label}</span>
                      {isActive && (
                        <span className="text-xs bg-[#6C3AFF]/20 text-[#6C3AFF] px-2 py-0.5 rounded-full font-semibold">← You</span>
                      )}
                    </div>
                    <span className="text-xs text-gray-500 font-mono">{cat.min} – {cat.max === 100 ? "40+" : cat.max}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Sidebar ── */}
          <div className="flex flex-col gap-4">

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-3">⚠️ BMI Limitations</h3>
              <div className="space-y-2 text-xs text-gray-500">
                {[
                  "Does not measure body fat directly",
                  "Overestimates fat in muscular people",
                  "Underestimates fat in elderly people",
                  "Does not account for fat distribution",
                  "Different healthy ranges for children",
                ].map(l => (
                  <div key={l} className="flex items-start gap-2">
                    <span className="text-yellow-400 mt-0.5 flex-shrink-0">!</span><span>{l}</span>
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

            {/* ✅ Fixed: was <button> not <Link> */}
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

        {/* ── How to Use ── */}
        <section className="mt-16">
          <h2 className="text-2xl font-extrabold text-white mb-6">📖 How to Use the BMI Calculator</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step:"1", title:"Choose Your Units",    desc:"Select Metric (kg and cm) or Imperial (pounds and feet/inches) — whichever you're most comfortable with."                                                          },
              { step:"2", title:"Enter Height & Weight",desc:"Type in your current weight and height. Decimal values are supported for precise results. Imperial splits height into feet and inches."                             },
              { step:"3", title:"Get Your Results",     desc:"Click Calculate to see your BMI score, category, BMI Prime and healthy weight range. The gauge shows exactly where you sit on the full BMI scale." },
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

        {/* ✅ QA FIX: FAQ uses HTML <details> for AdSense compliance */}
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
          <h2 className="text-xl md:text-2xl font-extrabold text-white">The Mathematics & Clinical Context of Body Mass Index (BMI)</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">Body Mass Index (BMI), originally formulated by Belgian mathematician Adolphe Quetelet in the 1830s as the 'Quetelet Index', is a standardized ratio of weight to height squared. In metric units, BMI is calculated as weight in kilograms divided by height in meters squared (kg/m²); in imperial units, it is computed as 703 × weight in pounds divided by height in inches squared. The World Health Organization (WHO) defines four primary adult reference categories: Underweight (&lt; 18.5), Normal weight (18.5–24.9), Overweight (25.0–29.9), and Obese (≥ 30.0).</p>
            <p className="text-gray-400 text-sm leading-relaxed">While BMI is a rapid, non-invasive population screening metric, it does not distinguish between lean skeletal muscle mass and adipose (fat) tissue, nor does it measure visceral fat distribution. As a result, strength athletes and bodybuilders frequently register in the 'Overweight' BMI bracket despite having low body-fat percentages, whereas older adults with low muscle mass may fall inside the 'Normal' BMI range while carrying elevated metabolic risk.</p>
            <p className="text-gray-400 text-sm leading-relaxed">To give you a more complete perspective, PursTech's BMI Calculator also computes your healthy weight range for your exact height and pairs well with waist-to-height ratio and clinical assessments from a qualified healthcare professional.</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="bmi-calculator-guide-what-your-score-means" href="/blog/bmi-calculator-guide-what-your-score-means" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">BMI Calculator Guide: What Your Score Actually Means</div>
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

        {/* WHO & CDC Adult BMI Reference Table (YMYL E-E-A-T Depth) */}
        <section className="mt-12 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-2">WHO &amp; CDC Adult BMI Classification Reference</h2>
          <p className="text-sm text-gray-400 mb-5 leading-relaxed">
            Body Mass Index is calculated as <code className="text-[#00D4FF]">weight (kg) ÷ height (m)²</code> (or <code className="text-[#00D4FF]">[weight (lb) ÷ height (in)²] × 703</code>).
            BMI Prime divides your BMI by 25.0—values between <strong>0.74 and 1.00</strong> fall inside the standard World Health Organization (WHO) and CDC healthy adult range.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-gray-300">
                  <th className="py-2.5 pr-4 font-semibold">Category (WHO / CDC)</th>
                  <th className="py-2.5 pr-4 font-semibold">BMI Range (kg/m²)</th>
                  <th className="py-2.5 pr-4 font-semibold">BMI Prime</th>
                  <th className="py-2.5 font-semibold">Clinical Context</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-400">
                <tr><td className="py-2.5 pr-4 text-sky-400 font-medium">Underweight</td><td className="py-2.5 pr-4">&lt; 18.5</td><td className="py-2.5 pr-4">&lt; 0.74</td><td className="py-2.5">Potential nutrient deficiency or low energy reserves</td></tr>
                <tr><td className="py-2.5 pr-4 text-emerald-400 font-medium">Healthy Weight</td><td className="py-2.5 pr-4">18.5 – 24.9</td><td className="py-2.5 pr-4">0.74 – 1.00</td><td className="py-2.5">Lowest population risk for metabolic disease</td></tr>
                <tr><td className="py-2.5 pr-4 text-amber-400 font-medium">Overweight</td><td className="py-2.5 pr-4">25.0 – 29.9</td><td className="py-2.5 pr-4">1.00 – 1.20</td><td className="py-2.5">Evaluate alongside waist-to-height ratio (&lt; 0.50) &amp; muscle mass</td></tr>
                <tr><td className="py-2.5 pr-4 text-orange-400 font-medium">Obesity Class I</td><td className="py-2.5 pr-4">30.0 – 34.9</td><td className="py-2.5 pr-4">1.20 – 1.40</td><td className="py-2.5">Moderate elevated cardiometabolic risk</td></tr>
                <tr><td className="py-2.5 pr-4 text-rose-400 font-medium">Obesity Class II</td><td className="py-2.5 pr-4">35.0 – 39.9</td><td className="py-2.5 pr-4">1.40 – 1.60</td><td className="py-2.5">High cardiometabolic risk; consult a licensed clinician</td></tr>
                <tr><td className="py-2.5 pr-4 text-red-400 font-medium">Obesity Class III</td><td className="py-2.5 pr-4">&ge; 40.0</td><td className="py-2.5 pr-4">&ge; 1.60</td><td className="py-2.5">Severe risk; individualized medical guidance recommended</td></tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 mt-4 leading-relaxed">
            <strong>Important Limitations:</strong> BMI is a population screening metric—not a body-fat diagnosis. Muscular athletes may read above 25.0 with low body fat, while older adults can carry excess visceral fat inside a normal BMI. For children and teens (ages 2–19), CDC age- and sex-specific BMI percentiles apply instead of adult cutoffs.
          </p>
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
