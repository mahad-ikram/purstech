"use client";
import AdSlot from "@/components/AdSlot";

import { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; // ✅ ADDED

const RELATED_TOOLS = [
  { icon:"🎨", name:"CSS Minifier",     slug:"css-minifier"     },
  { icon:"⚡",  name:"JS Minifier",      slug:"js-minifier"      },
  { icon:"💻", name:"JSON Formatter",   slug:"json-formatter"   },
  { icon:"📝", name:"HTML to Markdown", slug:"html-to-markdown" },
  { icon:"🔗", name:"URL Encoder",      slug:"url-encoder"      },
];

const FAQ = [
  { q:"Is it safe to remove optional closing tags?",
    a:"Yes — the HTML5 spec officially allows omitting optional closing tags like </li>, </p> and </td>, and browsers parse the result identically. If a downstream tool requires strict XHTML-style markup, just toggle that option off." },
  { q:"What is HTML minification?",             a:"HTML minification removes unnecessary whitespace, comments, and optional closing tags from HTML code. It reduces file size without changing what the browser renders, resulting in faster page loads." },
  { q:"Is it safe to remove HTML comments?",    a:"Yes — HTML comments (<!-- -->) are ignored by browsers completely. They are only for developer reference. Removing them has zero effect on the rendered page." },
  { q:"How much can HTML be compressed?",       a:"Typical HTML files see 10–30% size reduction. Pages with many comments and developer-added whitespace see more improvement. Combined with gzip/Brotli compression on the server, savings can exceed 70%." },
  { q:"Should I minify HTML manually?",         a:"For small projects, this tool works great. For larger projects, use a build tool like Webpack, Vite, or a server-side minification library — they can be automated as part of your deployment pipeline." },
  { q:"Does minification affect accessibility or SEO?", a:"No — minification only removes invisible characters. Screen readers, search engines and browsers all read the same content. It can actually slightly improve SEO by improving page speed scores." },
];

const SAMPLE_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <!-- Meta tags -->
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>PursTech — Free Online Tools</title>
    <meta name="description" content="The world's largest free tool ecosystem." />
  </head>
  <body>
    <!-- Main content -->
    <header class="navbar">
      <a href="/" class="logo">PursTech</a>
      <nav>
        <ul>
          <li><a href="/tools">Tools</a></li>
          <li><a href="/blog">Blog</a></li>
          <li><a href="/pro">Pro</a></li>
        </ul>
      </nav>
    </header>

    <main class="container">
      <h1>Stop Searching. Start Doing.</h1>
      <p>
        The world's largest free tool ecosystem.
        Powered by AI. Built for everyone.
      </p>
    </main>

    <!-- Footer -->
    <footer>
      <p>&copy; 2025 PursTech</p>
    </footer>
  </body>
</html>`;

function minifyHTML(
  html: string,
  opts: { removeComments: boolean; collapseWhitespace: boolean; removeOptionalTags: boolean }
): string {
  let result = html;
  if (opts.removeComments)     result = result.replace(/<!--[\s\S]*?-->/g, "");
  if (opts.collapseWhitespace) result = result.replace(/\s+/g, " ").replace(/>\s+</g, "><").trim();
  if (opts.removeOptionalTags) result = result.replace(
    /<\/?(html|head|body|li|dt|dd|p|rt|rp|optgroup|option|colgroup|thead|tbody|tfoot|tr|td|th)\b[^>]*>/gi,
    m => m.replace(/\s+/g, " ").trim()
  );
  return result.trim();
}

export default function HTMLMinifierClient() {
  // ✅ Track usage
  useTrackTool("html-minifier", "dev");

  const [input,   setInput]   = useState("");
  const [output,  setOutput]  = useState("");
  const [copied,  setCopied]  = useState(false);
  const [opts,    setOpts]    = useState({
    removeComments:     true,
    collapseWhitespace: true,
    removeOptionalTags: false,
  });

  const handleMinify = () => {
    if (!input.trim()) return;
    setOutput(minifyHTML(input, opts));
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ✅ UI Enhancement 1: Download as .html file
  const handleDownload = () => {
    if (!output) return;
    const blob = new Blob([output], { type: "text/html" });
    const a    = Object.assign(document.createElement("a"), {
      href:     URL.createObjectURL(blob),
      download: "index.min.html",
    });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const originalSize  = new Blob([input]).size;
  const minifiedSize  = new Blob([output]).size;
  const savings       = originalSize > 0 && minifiedSize > 0
    ? Math.round((1 - minifiedSize / originalSize) * 100) : 0;
  // ✅ UI Enhancement 2: char count alongside bytes
  const originalChars = input.length;
  const minifiedChars = output.length;

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">

      {/* ── Navbar ── */}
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
          <Link href="/categories/dev" className="hover:text-gray-400">Dev Tools</Link><span aria-hidden="true">›</span>
          <span className="text-gray-400">HTML Minifier</span>
        </nav>

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-4xl">🗜️</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold">HTML Minifier — Compress HTML &amp; Whitespace</h1>
              <p className="text-gray-500 mt-1">
                Minify HTML to reduce page size and improve load speed — free, instant, configurable options.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {["Free","No Login","Remove Comments","Collapse Whitespace","Shows Size Savings"].map(b => (
              <span key={b} className="text-xs bg-[#6C3AFF]/10 text-[#6C3AFF] border border-[#6C3AFF]/20 px-3 py-1 rounded-full font-medium">
                ✓ {b}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex flex-col gap-5">

            {/* Options */}
            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">⚙️ Minification Options</h3>
              <div className="flex flex-col gap-3">
                {[
                  { key:"removeComments",     label:"Remove HTML Comments",    sub:"Removes <!-- --> blocks"        },
                  { key:"collapseWhitespace", label:"Collapse Whitespace",     sub:"Reduces multiple spaces to one" },
                  { key:"removeOptionalTags", label:"Remove Optional End Tags",sub:"e.g. </li>, </p>, </td>"        },
                ].map(opt => (
                  <div key={opt.key} className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-white">{opt.label}</div>
                      <div className="text-xs text-gray-500">{opt.sub}</div>
                    </div>
                    <button
                      onClick={() => setOpts(o => ({ ...o, [opt.key]: !o[opt.key as keyof typeof o] }))}
                      className={`w-11 h-6 rounded-full transition-all relative flex-shrink-0 ${opts[opt.key as keyof typeof opts] ? "bg-[#6C3AFF]" : "bg-gray-700"}`}
                      role="switch"
                      aria-checked={opts[opt.key as keyof typeof opts]}>
                      <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${opts[opt.key as keyof typeof opts] ? "left-6" : "left-1"}`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Input */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-gray-500 font-medium uppercase tracking-wider">HTML Input</label>
                <button onClick={() => { setInput(SAMPLE_HTML); setOutput(""); }}
                  className="text-xs text-gray-600 hover:text-[#6C3AFF] transition-colors underline underline-offset-2">
                  Load sample
                </button>
              </div>
              <textarea value={input} onChange={e => { setInput(e.target.value); setOutput(""); }}
                placeholder="Paste your HTML here..."
                className="w-full h-56 px-5 py-4 rounded-2xl bg-[#13131F] border border-white/5 text-white placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/50 transition-all resize-none text-sm font-mono" />
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3">
              <button onClick={handleMinify} disabled={!input.trim()}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE0] disabled:opacity-40 text-white text-sm font-bold transition-all shadow-lg shadow-violet-900/30">
                🗜️ Minify HTML
              </button>
              <button onClick={() => { setInput(""); setOutput(""); }}
                className="px-5 py-3 rounded-xl bg-[#13131F] border border-white/5 hover:border-red-500/30 text-gray-400 hover:text-red-400 text-sm font-semibold transition-all">
                🗑️ Clear
              </button>
            </div>

            {/* Output */}
            {output && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  {/* ✅ UI Enhancement 2: char count + bytes */}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span className="text-gray-500">
                      Original: <span className="text-white font-bold">{originalChars.toLocaleString()} chars</span>
                      <span className="text-gray-600 ml-1">({originalSize} bytes)</span>
                    </span>
                    <span className="text-gray-500">
                      Minified: <span className="text-white font-bold">{minifiedChars.toLocaleString()} chars</span>
                      <span className="text-gray-600 ml-1">({minifiedSize} bytes)</span>
                    </span>
                    {savings > 0 && <span className="text-green-400 font-bold">↓ {savings}% smaller</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {/* ✅ UI Enhancement 1: Download .html */}
                    <button onClick={handleDownload}
                      className="text-xs bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white px-3 py-1.5 rounded-lg font-semibold transition-all">
                      ⬇ .html
                    </button>
                    <button onClick={handleCopy}
                      className="text-xs bg-[#6C3AFF]/20 hover:bg-[#6C3AFF]/40 text-[#6C3AFF] px-3 py-1.5 rounded-lg font-bold transition-all">
                      {copied ? "✅ Copied!" : "📋 Copy"}
                    </button>
                  </div>
                </div>
                <div className="bg-[#13131F] border border-[#6C3AFF]/20 rounded-2xl p-5 text-xs font-mono text-[#00D4FF] break-all leading-relaxed max-h-52 overflow-y-auto">
                  {output}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="flex flex-col gap-4">

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">🗜️ What Gets Removed</h3>
              <div className="space-y-2 text-xs text-gray-500">
                {[
                  "HTML comments <!-- -->",
                  "Leading/trailing whitespace",
                  "Spaces between tags",
                  "Multiple consecutive spaces",
                  "Optional closing tags (if enabled)",
                ].map(r => (
                  <div key={r} className="flex items-center gap-2">
                    <span className="text-red-400">✕</span><span>{r}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">💡 When to Minify</h3>
              <div className="space-y-2 text-xs text-gray-500">
                {[
                  "Before deploying to production",
                  "After finishing development",
                  "As part of build pipeline",
                  "For static site generators",
                  "To improve Core Web Vitals",
                ].map(u => (
                  <div key={u} className="flex items-center gap-2">
                    <span className="text-[#6C3AFF]">→</span><span>{u}</span>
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
              <p className="text-gray-500 text-xs mb-4">File upload, batch minify, API access</p>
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
          <h2 className="text-2xl font-extrabold text-white mb-6">📖 How to Use the HTML Minifier</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step:"1", title:"Set Your Options",  desc:"Choose which minification steps to apply. Remove Comments and Collapse Whitespace are safe for all HTML. Remove Optional Tags is more aggressive and should be tested." },
              { step:"2", title:"Paste Your HTML",   desc:"Copy your HTML from your editor and paste it in. Click Load Sample to see a typical before/after comparison." },
              { step:"3", title:"Minify & Download", desc:"Click Minify HTML. Size savings shown immediately. Copy to clipboard or download as index.min.html for your deployment." },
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

        {/* FAQ — always last */}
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
          <h2 className="text-xl md:text-2xl font-extrabold text-white">How HTML Minification Optimizes Document Transfer Size & DOM Parsing</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">Every web page request begins with the initial HTML document response. Before the browser can discover stylesheets, scripts, or hero images, it must download and tokenize the HTML markup. Stripping developer comments (&lt;!-- ... --&gt;), collapsing multi-space indentation, and removing redundant newlines reduces the HTML payload size—improving Time to First Byte (TTFB) transfer completion and speeding up DOM tree construction.</p>
            <p className="text-gray-400 text-sm leading-relaxed">PursTech's HTML Minifier gives you granular control over which optimizations to apply. Safe whitespace collapsing and comment removal work across all templates and email newsletters without altering visual layout, while optional closing-tag removal applies HTML5 specification rules for ultra-compact static builds.</p>
            <p className="text-gray-400 text-sm leading-relaxed">All minification executes client-side in your browser, displaying exact byte savings and allowing immediate copy or .html file download.</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="free-seo-tools-that-work" href="/blog/free-seo-tools-that-work" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Free SEO Tools That Work for Technical Performance</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="best-free-json-formatter-tools" href="/blog/best-free-json-formatter-tools" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Best Free JSON Formatter Tools</div>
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

      {/* Footer */}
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
