"use client";
import AdSlot from "@/components/AdSlot";

import { useState } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool"; 

const RELATED_TOOLS = [
  { icon:"🔐", name:"Base64 Encoder",  slug:"base64-encoder"  },
  { icon:"🔗", name:"URL Encoder",     slug:"url-encoder"     },
  { icon:"💻", name:"HTML Minifier",   slug:"html-minifier"   },
  { icon:"🎨", name:"CSS Minifier",    slug:"css-minifier"    },
  { icon:"🔑", name:"UUID Generator",  slug:"uuid-generator"  },
];

const FAQ = [
  { q:"How do I open a JSON file?",
    a:"A .json file is plain text — any text editor or browser can open it, but it usually appears as one unreadable line. Paste or drop it here instead: you get it formatted with syntax highlighting, validated, and readable in one click." },
  { q:"Why is my JSON invalid (JSON.parse error)?",
    a:"The usual culprits: a trailing comma after the last item, single quotes instead of double quotes, unquoted property names, or a missing bracket. The validator here pinpoints the exact line and character of the first error, so the fix takes seconds." },
  { q:"What is JSON and why do I need to format it?",
    a:"JSON (JavaScript Object Notation) is a format for storing and exchanging data. Raw JSON is often minified (compressed) and very hard to read. Formatting adds indentation and line breaks so humans can read and debug it easily." },
  { q:"Does this tool validate my JSON?",
    a:"Yes! If your JSON has any errors — missing commas, unclosed brackets, wrong quotes — the tool will detect it and show you exactly what went wrong so you can fix it instantly." },
  { q:"What is JSON minifying?",
    a:"Minifying removes all whitespace and line breaks from JSON, making it as small as possible. This is useful when sending JSON over a network or storing it, as smaller files load faster." },
  { q:"Is my JSON data safe?",
    a:"Completely. All processing happens in your browser — your JSON is never sent to any server. It stays 100% private on your device." },
  { q:"Can I format very large JSON files?",
    a:"Yes. The tool handles large JSON files with thousands of lines. Simply paste the entire content and it formats instantly." },
];

// ── Syntax Highlighter ────────────────────────────────────────────────────────
function highlightJSON(json: string): string {
  return json
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
      (match) => {
        let cls = "text-[#00D4FF]";
        if (/^"/.test(match)) {
          cls = /:$/.test(match) ? "text-[#6C3AFF]" : "text-green-400";
        } else if (/true|false/.test(match)) {
          cls = "text-yellow-400";
        } else if (/null/.test(match)) {
          cls = "text-red-400";
        }
        return `<span class="${cls}">${match}</span>`;
      }
    );
}

export default function JSONFormatterClient() {
  useTrackTool("json-formatter", "dev");

  const [input,   setInput]   = useState("");
  const [output,  setOutput]  = useState("");
  const [error,   setError]   = useState("");
  const [indent,  setIndent]  = useState(2);
  const [copied,  setCopied]  = useState(false);
  const [mode,    setMode]    = useState<"format"|"minify"|"validate">("format");

  const handleFormat = () => {
    if (!input.trim()) { setError("Please paste some JSON first."); return; }
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed, null, indent));
      setError(""); setMode("format");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`❌ Invalid JSON: ${msg}`); setOutput("");
    }
  };

  const handleMinify = () => {
    if (!input.trim()) { setError("Please paste some JSON first."); return; }
    try {
      setOutput(JSON.stringify(JSON.parse(input)));
      setError(""); setMode("minify");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`❌ Invalid JSON: ${msg}`); setOutput("");
    }
  };

  const handleValidate = () => {
    if (!input.trim()) { setError("Please paste some JSON first."); return; }
    try {
      JSON.parse(input);
      setError(""); setMode("validate");
      setOutput("✅ Valid JSON! No errors found.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(`❌ Invalid JSON: ${msg}`); setOutput("");
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!output || mode === "validate") return;
    const ext  = mode === "minify" ? "min.json" : "formatted.json";
    const blob = new Blob([output], { type: "application/json" });
    Object.assign(document.createElement("a"), {
      href:     URL.createObjectURL(blob),
      download: ext,
    }).click();
  };

  const handleClear = () => { setInput(""); setOutput(""); setError(""); };

  const loadSample = () => {
    setInput(`{"name":"PursTech","version":"1.0.0","description":"World's largest free tool ecosystem","tools":{"text":48,"image":36,"dev":54,"seo":29},"features":["free","no-login","ai-powered","instant"],"active":true,"users":null}`);
    setError(""); setOutput("");
  };

  const inputSize  = new Blob([input]).size;
  const outputSize = new Blob([output]).size;
  const savings    = inputSize > 0 && outputSize > 0
    ? Math.round(((inputSize - outputSize) / inputSize) * 100) : 0;

  return (
    // ✅ CRITICAL QA FIX: Mobile Fortification to prevent blowout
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

      {/* ✅ CRITICAL QA FIX: flex-grow w-full ensures footer behaves */}
      <main className="max-w-6xl mx-auto px-4 py-10 flex-grow w-full min-w-0">

        <nav aria-label="Breadcrumb" className="text-xs text-gray-600 mb-6 flex flex-wrap items-center gap-2">
          <Link href="/" className="hover:text-gray-400 transition-colors">Home</Link><span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-400 transition-colors">Tools</Link><span aria-hidden="true">›</span>
          <Link href="/categories/dev" className="hover:text-gray-400 transition-colors">Dev Tools</Link><span aria-hidden="true">›</span>
          <span className="text-gray-400">JSON Formatter</span>
        </nav>

        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-4xl">💻</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-white">
                JSON Formatter, Beautifier &amp; Validator
              </h1>
              <p className="text-gray-500 mt-1">
                Format, validate, minify and beautify JSON data — instantly, free, no login.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-3">
            {["Free","No Login","Syntax Highlighting","Validates Errors","Private"].map(b => (
              <span key={b} className="text-xs bg-[#6C3AFF]/10 text-[#6C3AFF] border border-[#6C3AFF]/20 px-3 py-1 rounded-full font-medium">
                ✓ {b}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── LEFT: Editor ── */}
          {/* ✅ CRITICAL QA FIX: min-w-0 prevents flex blowout */}
          <div className="lg:col-span-2 flex flex-col gap-4 min-w-0">

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 bg-[#13131F] border border-white/5 rounded-xl px-4 py-2">
                <span className="text-xs text-gray-500">Indent:</span>
                {[2, 4].map(n => (
                  <button key={n} onClick={() => setIndent(n)}
                    className={`w-8 h-7 rounded-lg text-xs font-bold transition-all ${
                      indent === n ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
                    }`}>{n}</button>
                ))}
              </div>
              <button onClick={loadSample}
                className="text-xs text-gray-500 hover:text-[#6C3AFF] transition-colors underline underline-offset-2">
                Load sample JSON
              </button>
            </div>

            <div>
              <label className="text-xs text-gray-600 mb-2 block font-medium uppercase tracking-wider">
                Input — Paste your JSON here
              </label>
              <textarea value={input} onChange={e => { setInput(e.target.value); setError(""); }}
                placeholder='{"paste": "your JSON here", "example": true}'
                className="w-full h-56 px-5 py-4 rounded-2xl bg-[#13131F] border border-white/5 text-white placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]/50 transition-all resize-none text-sm font-mono leading-relaxed" />
            </div>

            <div className="flex flex-wrap gap-3">
              <button onClick={handleFormat}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-sm font-bold transition-all shadow-lg shadow-violet-900/30">
                ✨ Format / Beautify
              </button>
              <button onClick={handleMinify}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#13131F] hover:bg-[#1a1a2e] border border-white/5 hover:border-[#6C3AFF]/30 text-white text-sm font-semibold transition-all">
                📦 Minify
              </button>
              <button onClick={handleValidate}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#13131F] hover:bg-[#1a1a2e] border border-white/5 hover:border-green-500/30 text-white text-sm font-semibold transition-all">
                ✅ Validate
              </button>
              <button onClick={handleClear}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-[#13131F] hover:bg-[#1a1a2e] border border-white/5 hover:border-red-500/30 text-gray-400 hover:text-red-400 text-sm font-semibold transition-all">
                🗑️ Clear
              </button>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-5 py-3 text-red-400 text-sm font-mono break-words">
                {error}
              </div>
            )}

            {output && (
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between mb-2 gap-3">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">
                    {mode === "format" ? "Formatted JSON" : mode === "minify" ? "Minified JSON" : "Result"}
                  </label>
                  <div className="flex items-center gap-2">
                    {mode === "minify" && savings > 0 && (
                      <span className="text-xs text-green-400 font-semibold">{savings}% smaller</span>
                    )}
                    {mode !== "validate" && (
                      <button onClick={handleDownload}
                        className="text-xs bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white px-3 py-1.5 rounded-lg font-semibold transition-all">
                        ⬇ .json
                      </button>
                    )}
                    <button onClick={handleCopy}
                      className="text-xs bg-[#6C3AFF]/20 hover:bg-[#6C3AFF]/40 text-[#6C3AFF] px-3 py-1.5 rounded-lg font-bold transition-all">
                      {copied ? "✅ Copied!" : "📋 Copy"}
                    </button>
                  </div>
                </div>
                <div className="relative bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden min-w-0">
                  <pre className="p-5 text-sm font-mono leading-relaxed overflow-auto max-h-96 text-gray-300 whitespace-pre-wrap break-all"
                    dangerouslySetInnerHTML={{ __html: highlightJSON(output) }} />
                </div>
              </div>
            )}

            {(input || output) && (
              <div className="flex flex-wrap gap-4 text-xs text-gray-600">
                {input && (
                  <span>Input size: <span className="text-gray-400 font-semibold">
                    {inputSize > 1024 ? `${(inputSize/1024).toFixed(1)} KB` : `${inputSize} bytes`}
                  </span></span>
                )}
                {output && mode !== "validate" && (
                  <span>Output size: <span className="text-gray-400 font-semibold">
                    {outputSize > 1024 ? `${(outputSize/1024).toFixed(1)} KB` : `${outputSize} bytes`}
                  </span></span>
                )}
              </div>
            )}
          </div>

          {/* ── RIGHT: Sidebar ── */}
          <div className="flex flex-col gap-4">

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">📚 JSON Quick Reference</h3>
              <div className="space-y-3 text-xs font-mono">
                {[
                  { type:"String",  example:'"hello world"',   color:"text-green-400"  },
                  { type:"Number",  example:"42 / 3.14",        color:"text-[#00D4FF]"  },
                  { type:"Boolean", example:"true / false",     color:"text-yellow-400" },
                  { type:"Null",    example:"null",             color:"text-red-400"    },
                  { type:"Array",   example:"[1, 2, 3]",        color:"text-pink-400"   },
                  { type:"Object",  example:'{"key": "value"}', color:"text-[#6C3AFF]"  },
                ].map(item => (
                  <div key={item.type} className="flex justify-between items-center">
                    <span className="text-gray-500">{item.type}</span>
                    <span className={item.color}>{item.example}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#13131F] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-4">⚠️ Common JSON Errors</h3>
              <div className="space-y-3 text-xs text-gray-500">
                {[
                  "Trailing comma after last item",
                  "Single quotes instead of double quotes",
                  "Missing comma between items",
                  "Unquoted key names",
                  "Unclosed bracket or brace",
                ].map(err => (
                  <div key={err} className="flex items-start gap-2">
                    <span className="text-red-500 mt-0.5">✕</span><span>{err}</span>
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
              <p className="text-gray-500 text-xs mb-4">Unlimited usage, zero ads, API access</p>
              <Link href="/pro"
                className="block w-full py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#FF3A6C] text-white text-sm font-bold transition-all text-center">
                Get Pro — $7/mo
              </Link>
            </div>
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-16">
          <h2 className="text-2xl font-extrabold text-white mb-6">📖 How to Use the JSON Formatter</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step:"1", title:"Paste Your JSON",  desc:"Copy your raw or minified JSON and paste it into the input box. You can also click 'Load sample JSON' to try it out." },
              { step:"2", title:"Choose an Action", desc:"Click Format to beautify with proper indentation, Minify to compress it, or Validate to check for errors without changing anything." },
              { step:"3", title:"Copy or Download", desc:"Your formatted JSON appears with colour syntax highlighting. Click Copy to use it anywhere, or ⬇ .json to save it as a file." },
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

        {/* ✅ CRITICAL QA FIX: Replaced React state buttons with AdSense-compliant <details> tags */}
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
          <h2 className="text-xl md:text-2xl font-extrabold text-white">RFC 8259 JSON Syntax Rules, Common Parse Errors & Pretty-Printing</h2>
          <div className="space-y-3">
            <p className="text-gray-400 text-sm leading-relaxed">JavaScript Object Notation (JSON), standardized in RFC 8259 and ECMA-404, is the universal data-interchange format for REST APIs, configuration files (package.json, tsconfig.json), NoSQL document databases, and webhook payloads. While JSON borrows its syntax from JavaScript object literals, its specification is much stricter: all object keys and string values must be wrapped in double quotes ("key"), trailing commas after the last item in an object or array are illegal, and comments (// or /* */), undefined, NaN, and single-quoted strings are forbidden.</p>
            <p className="text-gray-400 text-sm leading-relaxed">When a production API returns a minified 50 KB single-line JSON response, spotting a missing closing brace or an unescaped quotation mark by eye is nearly impossible. PursTech's JSON Formatter parses your payload using the browser's native JSON engine, immediately pinpointing syntax errors or pretty-printing the tree with clean 2-space or 4-space indentation—or minifying it back into a compact single-line string for HTTP transmission.</p>
            <p className="text-gray-400 text-sm leading-relaxed">Because API responses and configuration payloads often contain customer records, JWT tokens, or internal endpoints, our JSON Formatter runs 100% locally in your browser with zero server logging.</p>
          </div>
        </section>

        {/* ── Related PursTech Blog Guides ── */}
        <section className="mt-10 min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0 w-full">
            <Link key="best-free-json-formatter-tools" href="/blog/best-free-json-formatter-tools" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Best Free JSON Formatter & Validator Tools Tested</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="base64-encoding-explained" href="/blog/base64-encoding-explained" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">Base64 Encoding Explained for Developers</div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link key="url-encoding-developer-guide" href="/blog/url-encoding-developer-guide" className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">URL Encoding Developer Guide</div>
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
