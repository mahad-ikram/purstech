"use client";
import AdSlot from "@/components/AdSlot";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; 

const RELATED_TOOLS = [
  { icon:"🎂", name:"Age Calculator",       slug:"age-calculator"        },
  { icon:"⚖️", name:"BMI Calculator",        slug:"bmi-calculator"        },
  { icon:"🔢", name:"Percentage Calculator", slug:"percentage-calculator" },
  { icon:"💱", name:"Currency Converter",    slug:"currency-converter"    },
  { icon:"🏦", name:"Loan Calculator",       slug:"loan-calculator"       },
  { icon:"🌍", name:"Time Zone Converter",   slug:"time-zone-converter"   },
  { icon:"🧾", name:"Tip Calculator",        slug:"tip-calculator"        },
];

const FAQ = [
  { q:"Where can I see a full conversion chart?",
    a:"The all-conversions table below the result shows your value in every unit of the category at once — a live metric conversion chart that updates as you type, instead of a static printout." },
  { q:"What is a conversion factor?",
    a:"A conversion factor is the number you multiply by to switch units — for example, 1 inch = 2.54 cm, so the factor is 2.54. This converter displays the exact formula and factor used for every conversion, so you can verify or reuse it." },
  { q:"Why is temperature conversion different from other units?",
    a:"Unlike other units, temperature conversions require an offset calculation (adding or subtracting a constant), not just multiplication. Celsius, Fahrenheit and Kelvin all use different formulas." },
  { q:"Can I convert between metric and imperial units?",
    a:"Yes — all conversions work between metric and imperial systems. For example: kilometres to miles, kilograms to pounds, litres to gallons, centimetres to inches and more." },
  { q:"How does the unit converter work?",
    a:"Every unit is stored with its conversion factor to a base unit. When you convert, the tool first converts your input to the base unit, then from the base unit to your target unit. This allows any unit to be converted to any other with a single calculation." },
  { q:"How accurate are the conversions?",
    a:"All conversions use precise scientific conversion factors. Results are displayed to up to 8 significant figures to minimise rounding errors." },
  { q:"What categories of units are supported?",
    a:"Length, weight/mass, temperature, volume, area, speed, time and digital storage — covering the most common unit conversions needed in daily and professional use." },
  { q:"Why is temperature conversion different?",
    a:"Unlike other units, temperature conversions require an offset calculation (adding or subtracting a constant), not just multiplication. Celsius, Fahrenheit and Kelvin all use different formulas." },
  { q:"Can I convert between metric and imperial?",
    a:"Yes — all conversions work between metric and imperial systems. For example: kilometres to miles, kilograms to pounds, litres to gallons and more." },
];

type Category = {
  id:string; label:string; icon:string; base:string;
  units:{ id:string; label:string; factor:number; offset?:number }[];
};

const CATEGORIES: Category[] = [
  { id:"length", label:"Length", icon:"📏", base:"m",
    units:[
      { id:"mm",  label:"Millimetres (mm)", factor:0.001     },
      { id:"cm",  label:"Centimetres (cm)", factor:0.01      },
      { id:"m",   label:"Metres (m)",       factor:1         },
      { id:"km",  label:"Kilometres (km)",  factor:1000      },
      { id:"in",  label:"Inches (in)",      factor:0.0254    },
      { id:"ft",  label:"Feet (ft)",        factor:0.3048    },
      { id:"yd",  label:"Yards (yd)",       factor:0.9144    },
      { id:"mi",  label:"Miles (mi)",       factor:1609.344  },
      { id:"nmi", label:"Nautical Miles",   factor:1852      },
    ],
  },
  { id:"weight", label:"Weight", icon:"⚖️", base:"kg",
    units:[
      { id:"mg", label:"Milligrams (mg)", factor:0.000001  },
      { id:"g",  label:"Grams (g)",       factor:0.001     },
      { id:"kg", label:"Kilograms (kg)",  factor:1         },
      { id:"t",  label:"Tonnes (t)",      factor:1000      },
      { id:"oz", label:"Ounces (oz)",     factor:0.0283495 },
      { id:"lb", label:"Pounds (lb)",     factor:0.453592  },
      { id:"st", label:"Stone (st)",      factor:6.35029   },
    ],
  },
  { id:"temp", label:"Temperature", icon:"🌡️", base:"c",
    units:[
      { id:"c", label:"Celsius (°C)",    factor:1, offset:0 },
      { id:"f", label:"Fahrenheit (°F)", factor:1, offset:0 },
      { id:"k", label:"Kelvin (K)",      factor:1, offset:0 },
    ],
  },
  { id:"volume", label:"Volume", icon:"🫙", base:"l",
    units:[
      { id:"ml",   label:"Millilitres (ml)", factor:0.001      },
      { id:"l",    label:"Litres (l)",       factor:1          },
      { id:"m3",   label:"Cubic metres",     factor:1000       },
      { id:"tsp",  label:"Teaspoons",        factor:0.00492892 },
      { id:"tbsp", label:"Tablespoons",      factor:0.0147868  },
      { id:"floz", label:"Fl. Oz (US)",      factor:0.0295735  },
      { id:"cup",  label:"Cups (US)",        factor:0.236588   },
      { id:"pt",   label:"Pints (US)",       factor:0.473176   },
      { id:"qt",   label:"Quarts (US)",      factor:0.946353   },
      { id:"gal",  label:"Gallons (US)",     factor:3.78541    },
    ],
  },
  { id:"area", label:"Area", icon:"⬜", base:"m2",
    units:[
      { id:"mm2", label:"mm²",              factor:0.000001   },
      { id:"cm2", label:"cm²",              factor:0.0001     },
      { id:"m2",  label:"m²",               factor:1          },
      { id:"km2", label:"km²",              factor:1000000    },
      { id:"ha",  label:"Hectares (ha)",    factor:10000      },
      { id:"in2", label:"in²",              factor:0.00064516 },
      { id:"ft2", label:"ft²",              factor:0.092903   },
      { id:"yd2", label:"yd²",              factor:0.836127   },
      { id:"ac",  label:"Acres",            factor:4046.86    },
      { id:"mi2", label:"mi²",              factor:2589988    },
    ],
  },
  { id:"speed", label:"Speed", icon:"⚡", base:"ms",
    units:[
      { id:"ms",   label:"m/s",   factor:1        },
      { id:"kmh",  label:"km/h",  factor:0.277778 },
      { id:"mph",  label:"mph",   factor:0.44704  },
      { id:"knot", label:"Knots", factor:0.514444 },
      { id:"fps",  label:"ft/s",  factor:0.3048   },
    ],
  },
  { id:"time", label:"Time", icon:"⏱️", base:"s",
    units:[
      { id:"ms",  label:"Milliseconds",  factor:0.001     },
      { id:"s",   label:"Seconds",       factor:1         },
      { id:"min", label:"Minutes",       factor:60        },
      { id:"h",   label:"Hours",         factor:3600      },
      { id:"d",   label:"Days",          factor:86400     },
      { id:"wk",  label:"Weeks",         factor:604800    },
      { id:"mo",  label:"Months (avg)",  factor:2629800   },
      { id:"yr",  label:"Years",         factor:31557600  },
    ],
  },
  { id:"digital", label:"Digital", icon:"💾", base:"b",
    units:[
      { id:"b",  label:"Bits",      factor:1               },
      { id:"B",  label:"Bytes",     factor:8               },
      { id:"KB", label:"Kilobytes", factor:8192            },
      { id:"MB", label:"Megabytes", factor:8388608         },
      { id:"GB", label:"Gigabytes", factor:8589934592      },
      { id:"TB", label:"Terabytes", factor:8796093022208   },
    ],
  },
];

function convertTemp(value: number, from: string, to: string): number {
  let c: number;
  if (from === "c")      c = value;
  else if (from === "f") c = (value - 32) * 5 / 9;
  else                   c = value - 273.15;
  
  if (to === "c")      return c;
  if (to === "f")      return c * 9 / 5 + 32;
  return c + 273.15;
}

function convertValue(value: number, from: string, to: string, cat: Category): number {
  if (cat.id === "temp") return convertTemp(value, from, to);
  const fu = cat.units.find(u => u.id === from);
  const tu = cat.units.find(u => u.id === to);
  if (!fu || !tu) return 0;
  return (value * fu.factor) / tu.factor;
}

function formatResult(n: number): string {
  if (Math.abs(n) >= 1e9 || (Math.abs(n) < 1e-4 && n !== 0)) return n.toExponential(4);
  return parseFloat(n.toPrecision(8)).toString();
}

export default function UnitConverterClient({ children }: { children?: React.ReactNode }) {
  useTrackTool("unit-converter", "finance");

  const [catId,  setCatId]  = useState("length");
  const [fromId, setFromId] = useState("m");
  const [toId,   setToId]   = useState("ft");
  const [input,  setInput]  = useState("1");
  const [copied, setCopied] = useState(false);

  const category = CATEGORIES.find(c => c.id === catId)!;

  useEffect(() => {
    setFromId(category.units[0].id);
    setToId(category.units[1]?.id || category.units[0].id);
    setInput("1");
  }, [catId]);

  const numInput = parseFloat(input);
  const result   = !isNaN(numInput) && fromId !== toId
    ? formatResult(convertValue(numInput, fromId, toId, category))
    : input;

  const handleSwap = () => { setFromId(toId); setToId(fromId); };

  function copyResult() {
    const fromLabel = category.units.find(u => u.id === fromId)?.label.split(" ")[0] ?? fromId;
    const toLabel   = category.units.find(u => u.id === toId)?.label.split(" ")[0] ?? toId;
    navigator.clipboard.writeText(`${input} ${fromLabel} = ${result} ${toLabel}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">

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

        <nav aria-label="Breadcrumb" className="text-xs text-gray-600 mb-6 flex items-center gap-2">
          <Link href="/" className="hover:text-gray-400">Home</Link><span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-400">Tools</Link><span aria-hidden="true">›</span>
          <Link href="/categories/finance" className="hover:text-gray-400">Finance Tools</Link><span aria-hidden="true">›</span>
          <span className="text-gray-400">Unit Converter</span>
        </nav>

        {children}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 min-w-0 w-full mb-16">
          <div className="lg:col-span-2 min-w-0 flex flex-col gap-5 w-full">

            {/* Category tabs */}
            <div className="flex gap-2 overflow-x-auto pb-1 min-w-0 w-full scrollbar-hide">
              {CATEGORIES.map(cat => (
                <button key={cat.id} onClick={() => setCatId(cat.id)}
                  className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all flex-shrink-0 ${
                    catId===cat.id
                      ? "bg-[#6C3AFF] text-white shadow-lg shadow-violet-900/30"
                      : "bg-[#13131F] text-gray-400 hover:text-white border border-white/5 hover:border-[#6C3AFF]/30"
                  }`}>
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            {/* Converter card */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-6 min-w-0 w-full">

              {/* From row */}
              <div className="mb-4 min-w-0 w-full">
                <label className="text-xs text-gray-500 font-medium block mb-2 uppercase tracking-wider">From</label>
                <div className="flex gap-3 min-w-0 w-full">
                  <input type="number" value={input} onChange={e => setInput(e.target.value)}
                    className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-lg font-bold" />
                  <select value={fromId} onChange={e => setFromId(e.target.value)}
                    className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm">
                    {category.units.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Swap button */}
              <div className="flex items-center justify-center my-3 min-w-0 w-full">
                <button onClick={handleSwap}
                  className="w-10 h-10 rounded-full bg-[#6C3AFF]/20 hover:bg-[#6C3AFF] border border-[#6C3AFF]/30 flex items-center justify-center text-[#6C3AFF] hover:text-white transition-all font-bold text-lg">
                  ⇅
                </button>
              </div>

              {/* To row */}
              <div className="min-w-0 w-full">
                <label className="text-xs text-gray-500 font-medium block mb-2 uppercase tracking-wider">To</label>
                <div className="flex gap-3 min-w-0 w-full">
                  <div className="flex-1 min-w-0 flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-[#0A0A14] border border-[#6C3AFF]/20">
                    <span className="text-[#6C3AFF] text-lg font-extrabold truncate min-w-0">{result}</span>
                    <button onClick={copyResult}
                      className={`text-xs font-bold px-2 py-1 rounded-lg flex-shrink-0 transition-all ${
                        copied ? "bg-green-600 text-white" : "bg-[#6C3AFF]/20 text-[#6C3AFF] hover:bg-[#6C3AFF] hover:text-white"
                      }`}>
                      {copied ? "✓" : "Copy"}
                    </button>
                  </div>
                  <select value={toId} onChange={e => setToId(e.target.value)}
                    className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[#0A0A14] border border-white/5 text-white focus:outline-none focus:border-[#6C3AFF]/50 transition-all text-sm">
                    {category.units.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Formula line */}
              {!isNaN(numInput) && fromId !== toId && (
                <div className="mt-4 bg-[#0A0A14] rounded-xl px-4 py-3 text-xs text-gray-500 font-mono min-w-0 w-full truncate">
                  {input} {category.units.find(u=>u.id===fromId)?.label.split(" ")[0]} = {result} {category.units.find(u=>u.id===toId)?.label.split(" ")[0]}
                </div>
              )}
            </div>

            {/* All conversions table */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden min-w-0 w-full">
              <div className="px-5 py-3 border-b border-white/5 min-w-0 w-full">
                <h3 className="text-sm font-bold text-white">{category.icon} All {category.label} Conversions</h3>
              </div>
              <div className="divide-y divide-white/5 max-h-72 overflow-y-auto min-w-0 w-full">
                {category.units.map(unit => {
                  const val = !isNaN(numInput) ? formatResult(convertValue(numInput, fromId, unit.id, category)) : "—";
                  return (
                    <div key={unit.id}
                      className={`flex items-center justify-between px-5 py-3 hover:bg-white/[0.02] transition-colors min-w-0 w-full ${unit.id===toId ? "bg-[#6C3AFF]/5" : ""}`}>
                      <span className="text-sm text-gray-400 truncate pr-2">{unit.label}</span>
                      <span className={`text-sm font-mono font-semibold flex-shrink-0 ${unit.id===fromId ? "text-[#00D4FF]" : unit.id===toId ? "text-[#6C3AFF]" : "text-white"}`}>
                        {unit.id === fromId ? input : val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="min-w-0 flex flex-col gap-4 w-full">
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5 min-w-0 w-full">
              <h3 className="text-sm font-bold text-white mb-4">📊 Categories</h3>
              <div className="space-y-2 min-w-0 w-full">
                {CATEGORIES.map(cat => (
                  <button key={cat.id} onClick={() => setCatId(cat.id)}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-all min-w-0 ${catId===cat.id ? "bg-[#6C3AFF]/20 text-white" : "hover:bg-[#0A0A14] text-gray-400 hover:text-white"}`}>
                    <span className="flex-shrink-0">{cat.icon}</span>
                    <span className="text-sm font-medium truncate min-w-0">{cat.label}</span>
                    <span className="ml-auto text-xs text-gray-600 flex-shrink-0">{cat.units.length} units</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5 min-w-0 w-full">
              <h3 className="text-sm font-bold text-white mb-4">🔧 Related Tools</h3>
              <div className="space-y-2 min-w-0 w-full">
                {RELATED_TOOLS.map(tool => (
                  <Link key={tool.slug} href={`/tools/${tool.slug}`}
                    className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#0A0A14] transition-colors group min-w-0">
                    <span className="text-xl flex-shrink-0">{tool.icon}</span>
                    <span className="text-sm text-gray-400 group-hover:text-white transition-colors min-w-0 truncate">{tool.name}</span>
                    <span className="ml-auto text-gray-700 group-hover:text-[#6C3AFF] flex-shrink-0">→</span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Pro CTA */}
            <div className="bg-gradient-to-br from-[#6C3AFF]/20 to-[#00D4FF]/10 border border-[#6C3AFF]/20 rounded-2xl p-5 text-center min-w-0 w-full">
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

        {/* ── RICH SEO & ADSENSE CONTENT ── */}
        
        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* Comprehensive Guide Section */}
        <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 lg:p-8 mb-10 min-w-0 w-full">
          <h2 className="text-2xl md:text-3xl font-extrabold text-white mb-6">The Ultimate Guide to Unit Conversion</h2>
          <div className="text-gray-400 text-sm leading-relaxed space-y-6">
            <p>
              Navigating between different measurement systems is a daily necessity for professionals, students, travelers, and home cooks. Whether you are attempting to understand speed limits in a foreign country, converting a baking recipe from cups to millilitres, or interpreting technical specifications, an accurate unit converter is indispensable. Our tool bridges the gap between the <strong>Metric System</strong> (used by 95% of the world) and the <strong>Imperial System</strong> (predominantly used in the United States, Liberia, and Myanmar).
            </p>
            
            <h3 className="text-lg font-bold text-white mt-8 mb-3">Understanding the Metric vs. Imperial Systems</h3>
            <p>
              The Metric system is a decimal-based system of measurement. Because it is based on multiples of ten, converting within the metric system is as simple as moving a decimal point. For example, there are exactly 1,000 metres in a kilometre, and 1,000 grams in a kilogram.
            </p>
            <p>
              Conversely, the Imperial system is rooted in historical measurements and relies on fractions and irregular scales. There are 12 inches in a foot, 3 feet in a yard, and 5,280 feet in a mile. This complexity is why relying on an automated, scientifically accurate unit calculator is essential for avoiding costly miscalculations in engineering, dosage, or construction.
            </p>

            <h3 className="text-lg font-bold text-white mt-8 mb-3">Popular Daily Conversions</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#0A0A14] rounded-xl p-4 border border-white/5">
                <h4 className="text-white font-semibold mb-2">Length & Distance</h4>
                <ul className="space-y-2 text-xs text-gray-500">
                  <li><strong className="text-[#6C3AFF]">1 Mile</strong> = 1.60934 Kilometres</li>
                  <li><strong className="text-[#6C3AFF]">1 Foot</strong> = 30.48 Centimetres</li>
                  <li><strong className="text-[#6C3AFF]">1 Inch</strong> = 2.54 Centimetres</li>
                </ul>
              </div>
              <div className="bg-[#0A0A14] rounded-xl p-4 border border-white/5">
                <h4 className="text-white font-semibold mb-2">Weight & Mass</h4>
                <ul className="space-y-2 text-xs text-gray-500">
                  <li><strong className="text-[#6C3AFF]">1 Kilogram</strong> = 2.20462 Pounds</li>
                  <li><strong className="text-[#6C3AFF]">1 Ounce</strong> = 28.3495 Grams</li>
                  <li><strong className="text-[#6C3AFF]">1 Stone</strong> = 14 Pounds (6.35 kg)</li>
                </ul>
              </div>
            </div>

            <h3 className="text-lg font-bold text-white mt-8 mb-3">How Temperature Conversion Works</h3>
            <p>
              Temperature is unique because it cannot be converted by simple multiplication. The scales (Celsius, Fahrenheit, and Kelvin) do not share the same "zero" point. 
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li><strong>Celsius to Fahrenheit:</strong> Multiply the Celsius temperature by 1.8 (or 9/5) and add 32. Formula: <code>(°C × 1.8) + 32 = °F</code></li>
              <li><strong>Fahrenheit to Celsius:</strong> Subtract 32 from the Fahrenheit temperature, then divide by 1.8. Formula: <code>(°F - 32) / 1.8 = °C</code></li>
              <li><strong>Kelvin:</strong> Used primarily in physical sciences, Kelvin represents absolute temperature. Zero Kelvin is absolute zero. Formula: <code>°C + 273.15 = K</code></li>
            </ul>
          </div>
        </section>

        {/* How to Use */}
        <section className="mt-16 min-w-0 w-full">
          <h2 className="text-2xl font-extrabold text-white mb-6">📖 How to Use the Unit Converter</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 min-w-0 w-full">
            {[
              { step:"1", title:"Select a Category",   desc:"Click a category tab — Length, Weight, Temperature, Volume, Area, Speed, Time or Digital Storage." },
              { step:"2", title:"Enter Value & Units", desc:"Type your number, choose the unit you are converting from, and select the unit you want to convert to." },
              { step:"3", title:"See All Results",     desc:"Your result appears instantly. The full table below shows your value converted into every unit in that category at once." },
            ].map(s => (
              <div key={s.step} className="bg-[#13131F] border border-white/5 rounded-2xl p-6 min-w-0 w-full">
                <div className="w-10 h-10 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/30 flex items-center justify-center text-[#6C3AFF] font-black text-lg mb-4 flex-shrink-0">{s.step}</div>
                <h3 className="font-bold text-white mb-2 truncate">{s.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-16 min-w-0 w-full">
          <h2 className="text-2xl font-extrabold text-white mb-6">❓ Frequently Asked Questions</h2>
          <div className="space-y-3 max-w-3xl min-w-0 w-full">
            {FAQ.map((f, i) => (
              <details key={i} className="group bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden hover:border-[#6C3AFF]/20 transition-all min-w-0 w-full">
                <summary className="px-6 py-4 cursor-pointer flex items-center justify-between gap-4 text-white font-semibold text-sm list-none min-w-0 w-full">
                  <span className="min-w-0 pr-4">{f.q}</span>
                  <span className="text-[#6C3AFF] text-xl flex-shrink-0 transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="px-6 pb-5 text-gray-400 text-sm leading-relaxed">{f.a}</div>
              </details>
            ))}
          </div>
        </section>
      
        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="bmi-calculator-guide-what-your-score-means" href="/blog/bmi-calculator-guide-what-your-score-means" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">BMI Calculator Guide: Metric vs. Imperial Units</div>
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
