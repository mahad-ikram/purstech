"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Which Google Rich Results schemas can I generate here?",
    "a": "You can build valid JSON-LD for Article, FAQPage, Product, LocalBusiness, and SoftwareApplication schemas with 1-click copy."
  },
  {
    "q": "Where should I place the generated JSON-LD script?",
    "a": "Paste the &lt;script type=&apos;application/ld+json&apos;&gt; block inside your HTML <head> or Next.js Server Component so crawlers read it on initial HTML fetch."
  },
  {
    "q": "Can a single page include more than one JSON-LD schema?",
    "a": "Yes. Combining SoftwareApplication + FAQPage (for tools) or Article + FAQPage (for blogs) is standard best practice as long as all marked-up text is visible to users."
  },
  {
    "q": "Does JSON-LD help with Google AI Overviews and GEO?",
    "a": "Yes. Structured entities, authorship, pricing, and FAQ pairs make it much easier for AI search engines to extract and cite your site accurately."
  },
  {
    "q": "How do I test my schema after deploying?",
    "a": "Paste your live URL or generated snippet into Google's Rich Results Test or Schema.org Validator to confirm zero errors."
  }
];

type SchemaType = "Article" | "FAQPage" | "Product" | "LocalBusiness" | "SoftwareApplication";

export default function SchemaGeneratorClient() {
  useTrackTool("schema-generator", "seo");

  const [type, setType] = useState<SchemaType>("Article");
  const [name, setName] = useState("How to Optimize Core Web Vitals in 2026");
  const [url, setUrl] = useState("https://www.purstech.com/blog/example");
  const [desc, setDesc] = useState("A practical step-by-step guide to sub-second LCP and zero layout shift.");
  const [author, setAuthor] = useState("Mahad Ikram");
  const [price, setPrice] = useState("0");
  const [currency, setCurrency] = useState("USD");
  const [q1, setQ1] = useState("Is Schema.org JSON-LD required for AI Overviews?");
  const [a1, setA1] = useState("Structured JSON-LD helps Googlebot and AI answer engines extract verified entities, pricing, and FAQs cleanly.");
  const [copied, setCopied] = useState(false);

  const buildJsonLd = () => {
    if (type === "Article") {
      return {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: name,
        description: desc,
        url,
        author: { "@type": "Person", name: author },
        datePublished: "2026-12-02",
        dateModified: "2026-12-02",
      };
    }
    if (type === "FAQPage") {
      return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: [
          { "@type": "Question", name: q1, acceptedAnswer: { "@type": "Answer", text: a1 } },
        ],
      };
    }
    if (type === "Product") {
      return {
        "@context": "https://schema.org",
        "@type": "Product",
        name,
        description: desc,
        url,
        offers: {
          "@type": "Offer",
          price,
          priceCurrency: currency,
          availability: "https://schema.org/InStock",
        },
      };
    }
    if (type === "LocalBusiness") {
      return {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        name,
        description: desc,
        url,
      };
    }
    return {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name,
      description: desc,
      url,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price, priceCurrency: currency },
    };
  };

  const scriptSnippet = `<script type="application/ld+json">
${JSON.stringify(buildJsonLd(), null, 2)}
</script>`;

  const copyCode = () => {
    navigator.clipboard.writeText(scriptSnippet);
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
            📋 SEO &amp; AI Overviews Schema Studio
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Schema.org JSON-LD Generator</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Build clean, Google Rich Results-ready JSON-LD structured data for Articles, FAQPages, Products, Local Businesses, and Web Apps.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4 text-xs">
            <div>
              <label className="block text-gray-400 font-bold mb-1.5">Schema Type</label>
              <div className="flex flex-wrap gap-1.5">
                {(["Article", "FAQPage", "Product", "LocalBusiness", "SoftwareApplication"] as SchemaType[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition ${type === t ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-gray-400 border border-white/10"}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {type === "FAQPage" ? (
              <>
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Question</label>
                  <input value={q1} onChange={(e) => setQ1(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Answer</label>
                  <textarea rows={4} value={a1} onChange={(e) => setA1(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Title / Name</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Canonical URL</label>
                  <input value={url} onChange={(e) => setUrl(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Description</label>
                  <textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                </div>
                {type === "Article" && (
                  <div>
                    <label className="block text-gray-400 font-bold mb-1">Author Name</label>
                    <input value={author} onChange={(e) => setAuthor(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                  </div>
                )}
                {(type === "Product" || type === "SoftwareApplication") && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-gray-400 font-bold mb-1">Price</label>
                      <input value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                    </div>
                    <div>
                      <label className="block text-gray-400 font-bold mb-1">Currency</label>
                      <input value={currency} onChange={(e) => setCurrency(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="lg:col-span-7 bg-[#13131F] border border-white/10 rounded-2xl p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Generated JSON-LD Script</span>
              <button onClick={copyCode} className="px-4 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-xs font-bold text-white">
                {copied ? "✓ Copied!" : "Copy JSON-LD"}
              </button>
            </div>
            <pre className="flex-1 rounded-xl bg-[#0A0A14] border border-white/10 p-4 font-mono text-xs text-[#00D4FF] overflow-x-auto">{scriptSnippet}</pre>
          </div>
        </div>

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
        <AdSlot slot="1704266115" variant="display" />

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
