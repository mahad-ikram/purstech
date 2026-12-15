"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Which Schema.org format does Google recommend in 2026–2027?",
    "a": "Google officially recommends JSON-LD over Microdata or RDFa because it stays cleanly separated from HTML layout markup and is easy for search engines and AI crawlers to parse."
  },
  {
    "q": "Where do I paste the generated JSON-LD snippet?",
    "a": "Paste the JSON-LD script block inside your HTML head or Next.js Server Component so crawlers read it on initial HTML fetch."
  },
  {
    "q": "Why use Connected @graph mode instead of separate snippets?",
    "a": "A connected @graph links your Organization, WebPage, and primary entity (Article, Product, FAQPage, or SoftwareApplication) via @id references so Google and AI Overviews understand entity ownership cleanly."
  },
  {
    "q": "Does FAQPage schema still help with AI Overviews and Bing Copilot?",
    "a": "Yes. Even though Google limits visual FAQ dropdowns to authoritative sites, structured FAQPage Q&A pairs remain one of the clearest signals for Generative AI answer extraction."
  },
  {
    "q": "How do I validate my generated JSON-LD before deploying?",
    "a": "Click the built-in Google Rich Results Test or Schema.org Validator buttons right below the code output to verify zero syntax errors and rich-result eligibility."
  }
];

type SchemaType = "Article" | "FAQPage" | "Product" | "SoftwareApplication" | "LocalBusiness";

export default function SchemaGeneratorClient() {
  useTrackTool("schema-generator", "seo");

  const [type, setType] = useState<SchemaType>("Article");
  const [name, setName] = useState("70+ Free Online Tools — Complete 2026–2027 Guide");
  const [url, setUrl] = useState("https://www.purstech.com/tools");
  const [desc, setDesc] = useState("Run 70+ free browser-based PDF, AI image, SEO, developer, and finance tools locally with zero uploads.");
  const [author, setAuthor] = useState("Mahad Ikram");
  const [orgName, setOrgName] = useState("PursTech");
  const [price, setPrice] = useState("0");
  const [currency, setCurrency] = useState("USD");
  const [faqs, setFaqs] = useState<{ q: string; a: string }[]>([
    { q: "Is this tool free to use?", a: "Yes, 100% free with zero login and local browser execution." },
    { q: "Are my files uploaded to a server?", a: "No, all processing stays inside your local browser tab." },
  ]);
  const [useGraph, setUseGraph] = useState(true);
  const [outputMode, setOutputMode] = useState<"html" | "nextjs">("html");
  const [copied, setCopied] = useState(false);

  const { jsonLdObj, checks } = useMemo(() => {
    let primary: Record<string, unknown> = {};
    const c: { label: string; ok: boolean }[] = [
      { label: "Valid HTTPS URL", ok: /^https:\/\//.test(url.trim()) },
      { label: "Title / Name filled", ok: name.trim().length >= 3 },
      { label: "Description filled", ok: desc.trim().length >= 15 },
    ];

    if (type === "Article") {
      c.push({ label: "Author specified", ok: author.trim().length >= 2 });
      primary = {
        "@type": "Article",
        headline: name,
        description: desc,
        mainEntityOfPage: { "@id": `${url}#webpage` },
        author: { "@type": "Person", name: author },
        publisher: { "@id": `${url}#organization` },
        datePublished: "2026-12-03",
        dateModified: "2026-12-03",
      };
    } else if (type === "FAQPage") {
      const validFaqs = faqs.filter((f) => f.q.trim() && f.a.trim());
      c.push({ label: "At least 2 Q&A pairs", ok: validFaqs.length >= 2 });
      primary = {
        "@type": "FAQPage",
        mainEntity: validFaqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      };
    } else if (type === "Product") {
      c.push({ label: "Numeric Offer price", ok: !isNaN(Number(price)) && price.trim() !== "" });
      primary = {
        "@type": "Product",
        name,
        description: desc,
        brand: { "@type": "Brand", name: orgName },
        offers: {
          "@type": "Offer",
          url,
          priceCurrency: currency,
          price,
          availability: "https://schema.org/InStock",
        },
      };
    } else if (type === "SoftwareApplication") {
      primary = {
        "@type": "SoftwareApplication",
        name,
        url,
        description: desc,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price, priceCurrency: currency },
      };
    } else {
      primary = {
        "@type": "LocalBusiness",
        name,
        url,
        description: desc,
        priceRange: "$$",
      };
    }

    const finalObj = useGraph
      ? {
          "@context": "https://schema.org",
          "@graph": [
            { "@type": "Organization", "@id": `${url}#organization`, name: orgName, url },
            { "@type": "WebPage", "@id": `${url}#webpage`, url, name, isPartOf: { "@id": `${url}#organization` } },
            primary,
          ],
        }
      : { "@context": "https://schema.org", ...primary };

    return { jsonLdObj: finalObj, checks: c };
  }, [type, name, url, desc, author, orgName, price, currency, faqs, useGraph]);

  const jsonStr = JSON.stringify(jsonLdObj, null, 2);
  const fullSnippet =
    outputMode === "html"
      ? `<script type="application/ld+json">\n${jsonStr}\n</script>`
      : `<script\n  type="application/ld+json"\n  dangerouslySetInnerHTML={{ __html: JSON.stringify(${jsonStr}) }}\n/>`;

  const copyOut = () => {
    navigator.clipboard.writeText(fullSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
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
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-5 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-gray-300 transition-colors">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-300 transition-colors">Tools</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300 font-medium">Schema.org JSON-LD Generator</span>
        </nav>

        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🧩 Connected @graph Mode + Rich Results Validator + Next.js Export
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Schema.org JSON-LD Generator</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Build validated JSON-LD for Article, FAQPage, Product, SoftwareApplication, and LocalBusiness with connected @graph entities and instant HTML or Next.js export.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-3.5 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {(["Article", "FAQPage", "Product", "SoftwareApplication", "LocalBusiness"] as SchemaType[]).map((t) => (
                <button key={t} onClick={() => setType(t)} className={`px-3 py-1.5 rounded-lg font-bold transition ${type === t ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400 border border-white/10"}`}>
                  {t}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-[#00D4FF] font-semibold">
              <input type="checkbox" checked={useGraph} onChange={(e) => setUseGraph(e.target.checked)} className="accent-[#6C3AFF]" />
              Connected @graph Mode (Organization + WebPage + Entity)
            </label>

            <div>
              <label className="block text-gray-400 font-bold mb-1">Entity Name / Headline</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
            </div>
            <div>
              <label className="block text-gray-400 font-bold mb-1">Canonical URL</label>
              <input value={url} onChange={(e) => setUrl(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white font-mono" />
            </div>
            <div>
              <label className="block text-gray-400 font-bold mb-1">Description</label>
              <textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-gray-400 font-bold mb-1">Organization / Brand</label>
                <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
              </div>
              {type === "Article" ? (
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Author Name</label>
                  <input value={author} onChange={(e) => setAuthor(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                </div>
              ) : (type === "Product" || type === "SoftwareApplication") ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-gray-400 font-bold mb-1">Price</label>
                    <input value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-2.5 py-2 text-white" />
                  </div>
                  <div>
                    <label className="block text-gray-400 font-bold mb-1">Currency</label>
                    <input value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-2.5 py-2 text-white" />
                  </div>
                </div>
              ) : <div />}
            </div>

            {type === "FAQPage" && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-gray-300">FAQ Pairs ({faqs.length})</span>
                  <button onClick={() => setFaqs([...faqs, { q: "", a: "" }])} className="px-2.5 py-1 rounded bg-[#6C3AFF]/20 text-[#00D4FF] font-bold">+ Add Q&amp;A</button>
                </div>
                {faqs.map((item, idx) => (
                  <div key={idx} className="rounded-xl bg-[#0A0A14] border border-white/10 p-2.5 space-y-1.5">
                    <input value={item.q} onChange={(e) => setFaqs(faqs.map((f, i) => i === idx ? { ...f, q: e.target.value } : f))} placeholder="Question..." className="w-full bg-transparent border-b border-white/10 pb-1 text-white" />
                    <input value={item.a} onChange={(e) => setFaqs(faqs.map((f, i) => i === idx ? { ...f, a: e.target.value } : f))} placeholder="Answer..." className="w-full bg-transparent text-gray-300" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 bg-[#13131F] border border-white/10 rounded-2xl p-5 flex flex-col gap-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                <button onClick={() => setOutputMode("html")} className={`px-3 py-1 rounded-lg font-bold ${outputMode === "html" ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400"}`}>HTML Script Tag</button>
                <button onClick={() => setOutputMode("nextjs")} className={`px-3 py-1 rounded-lg font-bold ${outputMode === "nextjs" ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400"}`}>Next.js JSX</button>
              </div>
              <button onClick={copyOut} className="px-4 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-white font-bold">
                {copied ? "✓ Copied!" : "Copy JSON-LD"}
              </button>
            </div>

            <pre className="flex-1 rounded-xl bg-[#0A0A14] border border-white/10 p-4 font-mono text-[11px] text-[#00D4FF] overflow-x-auto max-h-[380px]">{fullSnippet}</pre>

            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-3.5 space-y-2">
              <div className="font-bold text-gray-300">Live Required-Property Rich Results Checklist</div>
              <div className="flex flex-wrap gap-2">
                {checks.map((c) => (
                  <span key={c.label} className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${c.ok ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-amber-500/10 border-amber-500/30 text-amber-300"}`}>
                    {c.ok ? "✓ " : "! "}{c.label}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-3 pt-1">
                <a href="https://search.google.com/test/rich-results" target="_blank" rel="noopener noreferrer" className="text-[#00D4FF] hover:underline font-semibold">Open Google Rich Results Test →</a>
                <a href="https://validator.schema.org/" target="_blank" rel="noopener noreferrer" className="text-[#00D4FF] hover:underline font-semibold">Open Schema.org Validator →</a>
              </div>
            </div>
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* 4-Step How-To Guide */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Select Schema Type</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Choose Article, FAQPage, Product, LocalBusiness, or SoftwareApplication.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Fill Entity Fields</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Enter your canonical URL, headline, author, pricing, or FAQ question/answer.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Inspect Live JSON-LD</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Review valid, properly escaped Schema.org JSON-LD generated in real time.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Copy &amp; Embed in &lt;head&gt;</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Paste the &lt;script type=&apos;application/ld+json&apos;&gt; tag into your page and validate in Google.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Google Rich Results & AI Overview JSON-LD Schema Matrix (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Schema Type</th><th className="py-2.5 px-3 text-left font-bold text-white">Primary Page Target</th><th className="py-2.5 px-3 text-left font-bold text-white">Key Required / Recommended Properties</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Article</td><td className="py-2.5 px-3 text-gray-300">Blog posts, guides, news</td><td className="py-2.5 px-3 text-gray-300">headline, author.name, datePublished, dateModified, url</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">FAQPage</td><td className="py-2.5 px-3 text-gray-300">Guides, tool pages, help centers</td><td className="py-2.5 px-3 text-gray-300">mainEntity[].name + acceptedAnswer.text (visible on page)</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">SoftwareApplication</td><td className="py-2.5 px-3 text-gray-300">Online tools, SaaS, web apps</td><td className="py-2.5 px-3 text-gray-300">name, applicationCategory, operatingSystem, offers.price</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Product</td><td className="py-2.5 px-3 text-gray-300">E-commerce & digital goods</td><td className="py-2.5 px-3 text-gray-300">name, description, offers.price, priceCurrency, availability</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">LocalBusiness</td><td className="py-2.5 px-3 text-gray-300">Agencies, studios, clinics</td><td className="py-2.5 px-3 text-gray-300">name, url, description, address, areaServed</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Why Clean JSON-LD Drives Both Google Rich Snippets & AI Citations</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Google explicitly recommends JSON-LD over legacy Microdata and RDFa because it keeps your machine-readable entity graph decoupled from visual CSS layouts. When Googlebot, Bingbot, PerplexityBot, or ChatGPT Search crawls a page, clean JSON-LD confirms who authored the page, whether a tool is free, and which questions are answered directly.</p>
          <p className="text-sm text-gray-400 leading-relaxed">PursTech Schema.org JSON-LD Builder generates strict, syntax-clean &lt;script type=&apos;application/ld+json&apos;&gt; blocks without trailing commas or invalid nesting. Every schema type follows Google Search Central's current 2026–2027 structured data guidelines.</p>
          <p className="text-sm text-gray-400 leading-relaxed">For maximum organic CTR, pair your JSON-LD markup with pixel-checked title tags in our Google SERP Previewer and an AI-ready directory in our llms.txt Generator.</p>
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


        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">Which Schema.org JSON-LD format does Google prefer for Rich Results and AI Overviews?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Google officially recommends JSON-LD over Microdata or RDFa because it separates structured entity data from HTML markup, making WebApplication, FAQPage, HowTo, Article, and Product entities cleanly machine-readable for Search and Generative AI.</p>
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
