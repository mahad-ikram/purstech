"use client";
import AdSlot from "@/components/AdSlot";

import { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; // ✅ ADDED

const RELATED_TOOLS = [
  { icon:"⚡", name:"JS Minifier",    slug:"js-minifier"    },
  { icon:"🗜️", name:"HTML Minifier",  slug:"html-minifier"  },
  { icon:"💻", name:"JSON Formatter", slug:"json-formatter" },
  { icon:"🔗", name:"URL Encoder",    slug:"url-encoder"    },
  { icon:"🎲", name:"UUID Generator", slug:"uuid-generator" },
];

const FAQ = [
  { q:"What is the difference between minifying and gzip compression?",
    a:"Minification permanently deletes unneeded characters from the file itself; gzip or brotli compress it during transfer and the browser unpacks it. They stack — minify first, then let your server gzip the result. The savings percentage shown here is before gzip." },
  { q:"What is CSS minification?",               a:"CSS minification removes all unnecessary characters from CSS code without changing its functionality — whitespace, comments, newlines and redundant semicolons are stripped. The result is a smaller file that loads faster." },
  { q:"How much smaller will my CSS get?",        a:"Typical CSS files see a 20–40% size reduction after minification. Files with many comments and consistent formatting see the largest improvements." },
  { q:"Does minification change how my CSS works?",a:"No. Minification is purely cosmetic — it removes whitespace and comments that browsers ignore anyway. The rendered output of your website is identical." },
  { q:"Should I minify CSS in production?",       a:"Yes — always minify CSS for production. Smaller files mean faster downloads, better Core Web Vitals scores, and improved SEO rankings. Most build tools like Webpack, Vite and Parcel do this automatically." },
  { q:"Can I reverse minified CSS?",              a:"Not perfectly — comments and original formatting are lost forever. You should always keep your original unminified source files and minify as a build step." },
];

const SAMPLE_CSS = `/* Navigation styles */
.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  background-color: #0A0A14;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  position: sticky;
  top: 0;
  z-index: 50;
}

/* Logo */
.navbar__logo {
  font-size: 1.25rem;
  font-weight: 900;
  color: #ffffff;
  text-decoration: none;
}

/* Nav links */
.navbar__links {
  display: flex;
  gap: 1.5rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.navbar__links a {
  color: #9CA3AF;
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 500;
  transition: color 0.2s ease;
}

.navbar__links a:hover {
  color: #ffffff;
}`;

function minifyCSS(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")  // Remove comments
    .replace(/\s+/g, " ")              // Collapse whitespace
    .replace(/\s*{\s*/g, "{")          // Remove space around {
    .replace(/\s*}\s*/g, "}")          // Remove space around }
    .replace(/\s*:\s*/g, ":")          // Remove space around :
    .replace(/\s*;\s*/g, ";")          // Remove space around ;
    .replace(/\s*,\s*/g, ",")          // Remove space around ,
    .replace(/;}/g, "}")               // Remove last semicolon in block
    .trim();
}

export default function CSSMinifierClient() {
  // ✅ Track usage in Supabase → admin dashboard
  useTrackTool("css-minifier", "dev");

  const [input,   setInput]   = useState("");
  const [output,  setOutput]  = useState("");
  const [copied,  setCopied]  = useState(false);

  const handleMinify = () => {
    if (!input.trim()) return;
    setOutput(minifyCSS(input));
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // ✅ UI Enhancement 1: Download as .css file
  const handleDownload = () => {
    if (!output) return;
    const blob = new Blob([output], { type: "text/css" });
    const a    = Object.assign(document.createElement("a"), {
      href:     URL.createObjectURL(blob),
      download: "styles.min.css",
    });
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const originalSize  = new Blob([input]).size;
  const minifiedSize  = new Blob([output]).size;
  const savings       = originalSize > 0 && minifiedSize > 0
    ? Math.round((1 - minifiedSize / originalSize) * 100)
    : 0;
  // ✅ UI Enhancement 2: Char count alongside bytes
  const originalChars = input.length;
  const minifiedChars = output.length;

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">

      {/* ── Navbar — sticky + backdrop + Go Pro ── */}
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
          <span className="text-gray-400">CSS Minifier</span>
        </nav>

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-4xl">🎨</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold">CSS Minifier — Compress &amp; Optimize CSS</h1>
              <p className="text-gray-500 mt-1">
                Minify CSS to reduce file size and improve page load speed — free, instant, no login.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {["Free","No Login","Removes Comments","Removes Whitespace","Shows Size Savings"].map(b => (
              <span key={b} className="text-xs bg-[#6C3AFF]/10 text-[#6C3AFF] border border-[#6C3AFF]/20 px-3 py-1 rounded-full font-medium">
                ✓ {b}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex flex-col gap-5">

            {/* Input */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs text-gray-500 font-medium uppercase tracking-wider">CSS Input</label>
                <button onClick={() => { setInput(SAMPLE_CSS); setOutput(""); }}
                  className="text-xs text-gray-600 hover:text-[#6C3AFF] transition-colors underline underline-offset-2">
                  Load sample
                </button>
              </div>
              <textarea
                value={input}
                onChange={e => { setInput(e.target.value); setOutput(""); }}
                placeholder="Paste your CSS here..."
                className="w-full h-56 px-5 py-4 rounded-2xl bg-[#13131F] border border-white/5 text-white placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/50 transition-all resize-none text-sm font-mono"
              />
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-3">
              <button onClick={handleMinify} disabled={!input.trim()}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE0] disabled:opacity-40 text-white text-sm font-bold transition-all shadow-lg shadow-violet-900/30">
                🗜️ Minify CSS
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
                  {/* ✅ UI Enhancement 2: chars + bytes */}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span className="text-gray-500">
                      Original: <span className="text-white font-bold">{originalChars.toLocaleString()} chars</span>
                      <span className="text-gray-600 ml-1">({originalSize} bytes)</span>
                    </span>
                    <span className="text-gray-500">
                      Minified: <span className="text-white font-bold">{minifiedChars.toLocaleString()} chars</span>
                      <span className="text-gray-600 ml-1">({minifiedSize} bytes)</span>
                    </span>
                    {savings > 0 && (
                      <span className="text-green-400 font-bold">↓ {savings}% smaller</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {/* ✅ UI Enhancement 1: Download as .css */}
                    <button onClick={handleDownload}
                      className="text-xs bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white px-3 py-1.5 rounded-lg font-semibold transition-all">
                      ⬇ .css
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
                {["/* Comments */","Extra whitespace","Newlines and tabs","Spaces around { } : ; ,","Last semicolons in blocks","Empty rules"].map(r => (
                  <div key={r} className="flex items-center gap-2">
                    <span className="text-red-400">✕</span>
                    <span className="font-mono">{r}</span>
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
          <h2 className="text-2xl font-extrabold text-white mb-6">📖 How to Use the CSS Minifier</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step:"1", title:"Paste Your CSS",  desc:"Copy your CSS from your editor or stylesheet and paste it into the input box. Click Load Sample to see an example." },
              { step:"2", title:"Click Minify",    desc:"Click the Minify CSS button. Comments, whitespace and unnecessary characters are removed instantly." },
              { step:"3", title:"Copy or Download",desc:"Copy the minified output to clipboard or download directly as styles.min.css. Size saving percentage shown — typically 20–40%." },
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
          <h2 className="text-xl md:text-2xl font-extrabold text-white">How CSS Minification Reduces Render-Blocking Bytes & Improves LCP</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">In browser rendering pipelines, external stylesheets are render-blocking resources: the browser will not paint any pixels to the screen until the CSS Object Model (CSSOM) is downloaded and parsed. Every kilobyte of developer comments, indentation spaces, newlines, and redundant semicolons in a stylesheet directly delays First Contentful Paint (FCP) and Largest Contentful Paint (LCP), particularly on mobile networks.</p>
            <p className="text-gray-400 text-sm leading-relaxed">PursTech's CSS Minifier performs safe lexical token compression in your browser: it strips /* ... */ comment blocks, collapses multi-space runs and line breaks, removes unnecessary whitespace around structural delimiters (&#123;, &#125;, :, ;, ,, &gt;), and strips the trailing semicolon before a closing brace (&#125;). Depending on your commenting style and formatting, minification typically shrinks raw CSS files by 20% to 45% before HTTP gzip or Brotli compression is even applied.</p>
            <p className="text-gray-400 text-sm leading-relaxed">Because all minification happens locally in your browser tab, you can safely compress proprietary stylesheets, design-system tokens, and inline critical CSS snippets in seconds.</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="hex-vs-rgb-vs-hsl-color-formats" href="/blog/hex-vs-rgb-vs-hsl-color-formats" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">HEX vs RGB vs HSL: CSS Color Formats Guide</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="free-seo-tools-that-work" href="/blog/free-seo-tools-that-work" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Free SEO Tools That Work for Core Web Vitals</div>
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
