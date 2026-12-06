"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import AdSlot from "@/components/AdSlot";
import { useTrackTool } from "@/hooks/useTrackTool";

type Mode = "text-to-hex" | "hex-to-text";
type Delimiter = "space" | "none" | "colon" | "0x" | "\\x";

const RELATED_TOOLS = [
  { icon: "🔐", name: "Base64 Encoder", slug: "base64-encoder" },
  { icon: "🔗", name: "URL Encoder", slug: "url-encoder" },
  { icon: "🔒", name: "Hash Generator", slug: "hash-generator" },
  { icon: "🎨", name: "Color Code Converter", slug: "color-code-converter" },
  { icon: "🔀", name: "Data Format Converter", slug: "data-converter" },
];

const FAQS = [
  {
    q: "How does UTF-8 Text to Hex conversion work?",
    a: "Each character is encoded into UTF-8 bytes (1 byte for standard ASCII characters like A = 41, and 2–4 bytes for accented letters or emoji), then formatted as two-digit base-16 hexadecimal pairs.",
  },
  {
    q: "What hex formats can Hex to Text decode?",
    a: "Paste space-separated hex (48 65 6C 6C 6F), colon-separated bytes (48:65:6C), 0x-prefixed hex (0x48 0x65), C-style escapes (\\x48\\x65), or a continuous hex string (48656c6c6f).",
  },
  {
    q: "Is my input sent to a server?",
    a: "No. Encoding and decoding run 100% locally in your browser using native TextEncoder and TextDecoder APIs.",
  },
];

function bytesToHex(bytes: Uint8Array, delimiter: Delimiter, upper: boolean): string {
  const parts = Array.from(bytes, (b) => {
    const h = b.toString(16).padStart(2, "0");
    const cased = upper ? h.toUpperCase() : h;
    if (delimiter === "0x") return `0x${cased}`;
    if (delimiter === "\\x") return `\\x${cased}`;
    return cased;
  });
  if (delimiter === "none" || delimiter === "\\x") return parts.join("");
  if (delimiter === "colon") return parts.join(":");
  return parts.join(" ");
}

function parseHexToBytes(raw: string): { bytes: Uint8Array | null; error: string | null } {
  const cleaned = raw
    .replace(/0x/gi, " ")
    .replace(/\\x/gi, " ")
    .replace(/[^0-9a-fA-F]/g, "");
  if (!cleaned) return { bytes: new Uint8Array(), error: null };
  if (cleaned.length % 2 !== 0) {
    return { bytes: null, error: "Odd number of hex digits — each byte requires 2 hex characters (00–FF)." };
  }
  const arr = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < cleaned.length; i += 2) {
    arr[i / 2] = parseInt(cleaned.slice(i, i + 2), 16);
  }
  return { bytes: arr, error: null };
}

function bytesToBase64(bytes: Uint8Array): string {
  if (!bytes.length) return "";
  try {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) {
      bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return btoa(bin);
  } catch {
    return "";
  }
}

export default function HexTextClient() {
  useTrackTool("hex-text-converter", "dev");

  const [mode, setMode] = useState<Mode>("text-to-hex");
  const [input, setInput] = useState("Hello PursTech 2026!");
  const [delimiter, setDelimiter] = useState<Delimiter>("space");
  const [uppercase, setUppercase] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const result = useMemo(() => {
    if (mode === "text-to-hex") {
      const bytes = new TextEncoder().encode(input);
      const hex = bytesToHex(bytes, delimiter, uppercase);
      const binary = Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join(" ");
      const decimal = Array.from(bytes, (b) => b.toString(10)).join(" ");
      const b64 = bytesToBase64(bytes);
      return { output: hex, bytes, binary, decimal, b64, error: null };
    } else {
      const { bytes, error } = parseHexToBytes(input);
      if (error || !bytes) {
        return { output: "", bytes: new Uint8Array(), binary: "", decimal: "", b64: "", error };
      }
      const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      const binary = Array.from(bytes, (b) => b.toString(2).padStart(8, "0")).join(" ");
      const decimal = Array.from(bytes, (b) => b.toString(10)).join(" ");
      const b64 = bytesToBase64(bytes);
      return { output: text, bytes, binary, decimal, b64, error: null };
    }
  }, [mode, input, delimiter, uppercase]);

  const handleSwap = () => {
    const nextMode: Mode = mode === "text-to-hex" ? "hex-to-text" : "text-to-hex";
    if (!result.error && result.output) {
      setInput(result.output);
    }
    setMode(nextMode);
  };

  const copyText = async (val: string, key: string) => {
    if (!val) return;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white">
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full print:hidden">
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

      <main className="max-w-5xl mx-auto px-4 py-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-gray-500 mb-6 print:hidden">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span>›</span>
          <Link href="/tools" className="hover:text-white transition-colors">Tools</Link>
          <span>›</span>
          <Link href="/categories/dev" className="hover:text-white transition-colors">Dev Tools</Link>
          <span>›</span>
          <span className="text-gray-300">Hex ↔ Text Converter</span>
        </nav>

        <div className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C3AFF]/15 border border-[#6C3AFF]/30 text-xs text-[#00D4FF] font-semibold mb-3">
            UTF-8 Byte-Accurate · 100% Client-Side
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Hex to Text &amp; Text to Hex Converter
          </h1>
          <p className="text-gray-400 mt-2 max-w-2xl">
            Convert plain UTF-8 text to hexadecimal bytes or decode any hex string back to readable text—with live Binary, Decimal ASCII, and Base64 outputs.
          </p>
        </div>

        {/* Mode & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="inline-flex bg-[#13131F] border border-white/10 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setMode("text-to-hex")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                mode === "text-to-hex" ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              Text → Hex
            </button>
            <button
              type="button"
              onClick={() => setMode("hex-to-text")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                mode === "hex-to-text" ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              Hex → Text
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === "text-to-hex" && (
              <>
                <select
                  value={delimiter}
                  onChange={(e) => setDelimiter(e.target.value as Delimiter)}
                  className="bg-[#13131F] border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-[#6C3AFF]"
                >
                  <option value="space">Space (48 65)</option>
                  <option value="none">None (4865)</option>
                  <option value="colon">Colon (48:65)</option>
                  <option value="0x">0x Prefix (0x48 0x65)</option>
                  <option value="\x">\x Escape (\x48\x65)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setUppercase((u) => !u)}
                  className="px-3 py-2 rounded-xl bg-[#13131F] border border-white/10 text-xs font-semibold text-gray-200 hover:border-white/25"
                >
                  {uppercase ? "UPPERCASE" : "lowercase"}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleSwap}
              className="px-3 py-2 rounded-xl bg-[#00D4FF]/15 border border-[#00D4FF]/30 text-[#00D4FF] text-xs font-bold hover:bg-[#00D4FF]/25"
            >
              ⇄ Swap
            </button>
          </div>
        </div>

        {/* Input / Output Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                {mode === "text-to-hex" ? "Input Text (UTF-8)" : "Input Hexadecimal"}
              </span>
              <span className="text-xs text-gray-500">{result.bytes.length} bytes</span>
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={7}
              placeholder={mode === "text-to-hex" ? "Type or paste text here..." : "Paste hex bytes e.g. 48 65 6C 6C 6F"}
              className="w-full bg-[#0A0A14] border border-white/10 rounded-xl p-3.5 text-sm font-mono text-white focus:outline-none focus:border-[#6C3AFF] resize-y"
            />
          </div>

          <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                {mode === "text-to-hex" ? "Hexadecimal Output" : "Decoded Text Output"}
              </span>
              <button
                type="button"
                onClick={() => copyText(result.output, "main")}
                className="text-xs font-bold text-[#00D4FF] hover:underline"
              >
                {copiedKey === "main" ? "Copied!" : "Copy Output"}
              </button>
            </div>
            {result.error ? (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {result.error}
              </div>
            ) : (
              <textarea
                readOnly
                value={result.output}
                rows={7}
                className="w-full bg-[#0A0A14] border border-white/10 rounded-xl p-3.5 text-sm font-mono text-[#00D4FF] focus:outline-none resize-y"
              />
            )}
          </div>
        </div>

        {/* Parallel Byte Views */}
        {!result.error && result.bytes.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
            {[
              { key: "bin", label: "Binary (8-bit)", val: result.binary },
              { key: "dec", label: "Decimal (ASCII / UTF-8)", val: result.decimal },
              { key: "b64", label: "Base64", val: result.b64 },
            ].map((box) => (
              <div key={box.key} className="bg-[#13131F] border border-white/5 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{box.label}</span>
                  <button
                    type="button"
                    onClick={() => copyText(box.val, box.key)}
                    className="text-xs text-[#00D4FF] hover:underline"
                  >
                    {copiedKey === box.key ? "Copied!" : "Copy"}
                  </button>
                </div>
                <div className="text-xs font-mono text-gray-300 break-all max-h-24 overflow-y-auto">
                  {box.val || "—"}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-10">
          <AdSlot slot="1704266115" variant="display" />
        </div>

        {/* Section 4: How to Use This Tool (4 Quick Steps) */}
        <section className="mt-12 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { n: "1", t: "Pick Conversion Mode", d: "Choose Text → Hex to encode UTF-8 strings, or Hex → Text to decode raw hex bytes." },
              { n: "2", t: "Choose Delimiter & Case", d: "Format output with spaces, colons, 0x prefixes, or \\x C-escapes in upper or lower case." },
              { n: "3", t: "Inspect Parallel Bytes", d: "Review live Binary (8-bit), Decimal ASCII, and Base64 views simultaneously." },
              { n: "4", t: "Swap or Copy in 1 Click", d: "Click Swap to reverse-verify round-trip fidelity, or copy any encoding instantly." },
            ].map((s) => (
              <div key={s.n} className="bg-[#0A0A14] border border-white/5 rounded-xl p-4">
                <div className="w-7 h-7 rounded-lg bg-[#6C3AFF]/20 text-[#00D4FF] font-black text-xs flex items-center justify-center mb-2.5">{s.n}</div>
                <div className="text-sm font-bold text-white mb-1">{s.t}</div>
                <p className="text-xs text-gray-400 leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Encoding Comparison & Reference Table */}
        <section className="mt-10 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-3">Hex vs. Binary vs. ASCII vs. Base64 Byte Reference</h2>
          <p className="text-xs sm:text-sm text-gray-400 mb-4">
            How common UTF-8 characters and multi-byte symbols map across developer encodings:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-gray-300">
                  <th className="py-2.5 pr-4 font-semibold">Character</th>
                  <th className="py-2.5 pr-4 font-semibold">UTF-8 Bytes</th>
                  <th className="py-2.5 pr-4 font-semibold">Hexadecimal</th>
                  <th className="py-2.5 pr-4 font-semibold">Decimal</th>
                  <th className="py-2.5 font-semibold">Binary (8-bit)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-400 font-mono">
                <tr><td className="py-2.5 pr-4 text-white font-sans font-semibold">A (Uppercase)</td><td className="py-2.5 pr-4">1 byte</td><td className="py-2.5 pr-4 text-[#00D4FF]">41</td><td className="py-2.5 pr-4">65</td><td className="py-2.5">01000001</td></tr>
                <tr><td className="py-2.5 pr-4 text-white font-sans font-semibold">a (Lowercase)</td><td className="py-2.5 pr-4">1 byte</td><td className="py-2.5 pr-4 text-[#00D4FF]">61</td><td className="py-2.5 pr-4">97</td><td className="py-2.5">01100001</td></tr>
                <tr><td className="py-2.5 pr-4 text-white font-sans font-semibold">0 (Digit zero)</td><td className="py-2.5 pr-4">1 byte</td><td className="py-2.5 pr-4 text-[#00D4FF]">30</td><td className="py-2.5 pr-4">48</td><td className="py-2.5">00110000</td></tr>
                <tr><td className="py-2.5 pr-4 text-white font-sans font-semibold">€ (Euro sign)</td><td className="py-2.5 pr-4">3 bytes</td><td className="py-2.5 pr-4 text-[#00D4FF]">E2 82 AC</td><td className="py-2.5 pr-4">226 130 172</td><td className="py-2.5">11100010 10000010 10101100</td></tr>
                <tr><td className="py-2.5 pr-4 text-white font-sans font-semibold">🚀 (Emoji)</td><td className="py-2.5 pr-4">4 bytes</td><td className="py-2.5 pr-4 text-[#00D4FF]">F0 9F 9A 80</td><td className="py-2.5 pr-4">240 159 154 128</td><td className="py-2.5">11110000 10011111 10011010 10000000</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 6: Mini Editorial Guide */}
        <section className="mt-10 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8">
          <h2 className="text-xl font-bold text-white mb-3">Why Developers Use Hexadecimal Instead of Raw Binary</h2>
          <p className="text-sm text-gray-400 leading-relaxed mb-3">
            Every single hexadecimal digit (<code>0–9</code>, <code>A–F</code>) represents exactly <strong>4 bits</strong> (one nibble), so two hex characters cleanly represent one <strong>8-bit byte</strong>. That makes hexadecimal 4× shorter to read than binary while keeping byte boundaries obvious when inspecting network packets, TLS certificates, JWT headers, memory dumps, or file magic numbers (like <code>89 50 4E 47</code> for PNG).
          </p>
          <p className="text-sm text-gray-400 leading-relaxed">
            Unlike older ASCII-only converters that corrupt non-English text or emojis, PursTech uses the browser&#39;s native <code>TextEncoder</code> and <code>TextDecoder</code> UTF-8 pipeline with chunked Base64 encoding—handling large logs and multi-byte Unicode payloads locally with zero server round-trips.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-xl font-bold mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((item) => (
              <details key={item.q} className="bg-[#13131F] border border-white/5 rounded-xl p-4">
                <summary className="font-semibold text-sm cursor-pointer">{item.q}</summary>
                <p className="text-sm text-gray-400 mt-2 leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-lg font-bold mb-4">Related Free Tools</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {RELATED_TOOLS.map((t) => (
              <Link
                key={t.slug}
                href={`/tools/${t.slug}`}
                className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-xl p-3 text-center transition-all"
              >
                <div className="text-2xl mb-1">{t.icon}</div>
                <div className="text-xs font-semibold text-gray-200">{t.name}</div>
              </Link>
            ))}
          </div>
        </section>
        <section className="mt-10">
          <h2 className="text-lg font-bold mb-4">Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              href="/blog/base64-encoding-explained"
              className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors">
                  Binary, Hex &amp; Base64 Encoding Explained for Developers
                </div>
              </div>
              <span className="text-gray-500 group-hover:text-[#6C3AFF]">→</span>
            </Link>
            <Link
              href="/blog/url-encoding-developer-guide"
              className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">Developer Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors">
                  URL Percent-Encoding &amp; UTF-8 Byte Reference Guide
                </div>
              </div>
              <span className="text-gray-500 group-hover:text-[#6C3AFF]">→</span>
            </Link>
          </div>
        </section>

        {/* Editorial E-E-A-T & Verification Attribution */}
        <div className="mt-10 bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400 print:hidden">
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

      <footer className="border-t border-white/5 mt-16 py-10 text-center bg-[#0A0A14] w-full print:hidden">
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
