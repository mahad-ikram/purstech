"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import AdSlot from "@/components/AdSlot";
import { useTrackTool } from "@/hooks/useTrackTool";

type SecurityType = "WPA" | "WEP" | "nopass";

const RELATED_TOOLS = [
  { icon: "📱", name: "QR Code Generator", slug: "qr-code-generator" },
  { icon: "🔐", name: "Password Generator", slug: "password-generator" },
  { icon: "🌐", name: "IP Address Lookup", slug: "ip-lookup" },
  { icon: "🔒", name: "SSL Checker", slug: "ssl-checker" },
  { icon: "🔗", name: "URL Encoder", slug: "url-encoder" },
];

const FAQS = [
  {
    q: "Is my WiFi password sent to any server?",
    a: "Never. Your WiFi QR code is rendered 100% locally in your browser using JavaScript canvas and SVG. Zero network requests are made with your SSID or password.",
  },
  {
    q: "Does a WiFi QR code work on both iPhone (iOS) and Android?",
    a: "Yes. iPhone (iOS 11+) and Android (10+) natively recognize the standard WIFI:T:WPA;S:...;P:...;; format directly in the built-in Camera app—guests simply point their camera and tap Join.",
  },
  {
    q: "Which security mode should I choose for modern routers?",
    a: "Choose WPA / WPA2 / WPA3 (encoded as T:WPA in the QR specification). Virtually all home, office, and cafe routers manufactured in the last decade use WPA2 or WPA3.",
  },
  {
    q: "Can I print a guest WiFi card for my Airbnb, office, or cafe?",
    a: "Yes—click Print Guest Card to print a clean card showing the scannable QR code, network name, and optional password, or download a crisp SVG/PNG to drop into any poster.",
  },
];

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, "\\$1");
}

export default function WifiQrClient() {
  useTrackTool("wifi-qr-generator", "security");

  const [ssid, setSsid] = useState("PursTech_Guest_5G");
  const [password, setPassword] = useState("Welcome2026!");
  const [security, setSecurity] = useState<SecurityType>("WPA");
  const [hidden, setHidden] = useState(false);
  const [showPasswordOnCard, setShowPasswordOnCard] = useState(true);
  const [cardTitle, setCardTitle] = useState("Guest WiFi Access");
  const [fgColor, setFgColor] = useState("#0A0A14");
  const [pngUrl, setPngUrl] = useState("");
  const [svgMarkup, setSvgMarkup] = useState("");
  const [copied, setCopied] = useState(false);

  const payload = `WIFI:T:${security};S:${escapeWifiField(ssid)};P:${
    security === "nopass" ? "" : escapeWifiField(password)
  };H:${hidden ? "true" : "false"};;`;

  const generate = useCallback(async () => {
    if (!ssid.trim()) {
      setPngUrl("");
      setSvgMarkup("");
      return;
    }
    try {
      const [dataUrl, svg] = await Promise.all([
        QRCode.toDataURL(payload, {
          width: 512,
          margin: 2,
          errorCorrectionLevel: "H",
          color: { dark: fgColor, light: "#FFFFFF" },
        }),
        QRCode.toString(payload, {
          type: "svg",
          margin: 2,
          errorCorrectionLevel: "H",
          color: { dark: fgColor, light: "#FFFFFF" },
        }),
      ]);
      setPngUrl(dataUrl);
      setSvgMarkup(svg);
    } catch {
      setPngUrl("");
      setSvgMarkup("");
    }
  }, [payload, ssid, fgColor]);

  useEffect(() => {
    generate();
  }, [generate]);

  const downloadPng = () => {
    if (!pngUrl) return;
    const a = document.createElement("a");
    a.href = pngUrl;
    a.download = `wifi-qr-${ssid.replace(/[^a-z0-9-_]+/gi, "_") || "network"}.png`;
    a.click();
  };

  const downloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wifi-qr-${ssid.replace(/[^a-z0-9-_]+/gi, "_") || "network"}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateStrongPass = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
    const arr = new Uint32Array(14);
    crypto.getRandomValues(arr);
    setPassword(Array.from(arr, (n) => chars[n % chars.length]).join(""));
  };

  const copyPayload = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white print:bg-white print:text-black">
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
          <Link href="/categories/security" className="hover:text-white transition-colors">Security Tools</Link>
          <span>›</span>
          <span className="text-gray-300">WiFi QR Code Generator</span>
        </nav>

        <div className="mb-8 print:hidden">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C3AFF]/15 border border-[#6C3AFF]/30 text-xs text-[#00D4FF] font-semibold mb-3">
            100% Browser-Local · Zero Password Uploads
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            WiFi QR Code Generator
          </h1>
          <p className="text-gray-400 mt-2 max-w-2xl">
            Create an instant scannable WiFi QR code and printable guest card for homes, offices, cafes, and Airbnbs. Guests scan with any iPhone or Android camera to connect automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Left Form */}
          <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 space-y-5 print:hidden">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                Network Name (SSID)
              </label>
              <input
                type="text"
                value={ssid}
                onChange={(e) => setSsid(e.target.value)}
                placeholder="e.g. Studio_Guest_5G"
                className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#6C3AFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                Encryption / Security
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "WPA", label: "WPA / WPA2 / WPA3" },
                    { id: "WEP", label: "WEP (Legacy)" },
                    { id: "nopass", label: "Open (None)" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSecurity(opt.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                      security === opt.id
                        ? "bg-[#6C3AFF] border-[#6C3AFF] text-white"
                        : "bg-[#0A0A14] border-white/10 text-gray-300 hover:border-white/25"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {security !== "nopass" && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                    WiFi Password
                  </label>
                  <button
                    type="button"
                    onClick={generateStrongPass}
                    className="text-[11px] font-semibold text-[#00D4FF] hover:underline"
                  >
                    ⚡ Generate Strong Password
                  </button>
                </div>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter network password"
                  className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-[#6C3AFF]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1.5">
                Printable Card Heading
              </label>
              <input
                type="text"
                value={cardTitle}
                onChange={(e) => setCardTitle(e.target.value)}
                className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#6C3AFF]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hidden}
                  onChange={(e) => setHidden(e.target.checked)}
                  className="accent-[#6C3AFF]"
                />
                Hidden SSID network
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showPasswordOnCard}
                  onChange={(e) => setShowPasswordOnCard(e.target.checked)}
                  className="accent-[#6C3AFF]"
                />
                Show password on card
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-gray-300">
                QR Color
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="w-6 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                />
              </label>
            </div>

            <div className="bg-[#0A0A14] border border-white/5 rounded-xl p-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">Standard QR Payload</span>
                <button
                  type="button"
                  onClick={copyPayload}
                  className="text-xs text-[#00D4FF] hover:underline"
                >
                  {copied ? "Copied!" : "Copy string"}
                </button>
              </div>
              <code className="text-xs text-gray-300 break-all">{payload}</code>
            </div>
          </div>

          {/* Right Live Printable Card */}
          <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 flex flex-col items-center print:bg-white print:border-0 print:p-0">
            <div className="w-full max-w-sm bg-white text-[#0A0A14] rounded-2xl p-6 text-center shadow-2xl border border-gray-200">
              <div className="text-xs font-bold uppercase tracking-widest text-[#6C3AFF] mb-1">
                Scan to Connect
              </div>
              <h2 className="text-xl font-black text-gray-900 mb-4">{cardTitle || "WiFi Access"}</h2>
              <div className="flex justify-center mb-4">
                {pngUrl ? (
                  <img
                    src={pngUrl}
                    alt={`WiFi QR code for ${ssid}`}
                    className="w-56 h-56 rounded-xl border border-gray-200"
                  />
                ) : (
                  <div className="w-56 h-56 rounded-xl bg-gray-100 flex items-center justify-center text-xs text-gray-500">
                    Enter Network Name (SSID)
                  </div>
                )}
              </div>
              <div className="text-left bg-gray-50 rounded-xl p-3 border border-gray-200 space-y-1 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500 font-semibold">Network:</span>
                  <span className="font-mono font-bold text-gray-900 truncate">{ssid || "—"}</span>
                </div>
                {security !== "nopass" && showPasswordOnCard && (
                  <div className="flex justify-between gap-2">
                    <span className="text-gray-500 font-semibold">Password:</span>
                    <span className="font-mono font-bold text-gray-900 truncate">{password || "—"}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span className="text-gray-500 font-semibold">Security:</span>
                  <span className="font-semibold text-gray-700">{security === "nopass" ? "Open" : security}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 w-full max-w-sm mt-5 print:hidden">
              <button
                type="button"
                onClick={downloadPng}
                disabled={!pngUrl}
                className="px-3 py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2AEF] disabled:opacity-40 text-xs font-bold transition-colors"
              >
                Download PNG
              </button>
              <button
                type="button"
                onClick={downloadSvg}
                disabled={!svgMarkup}
                className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold transition-colors"
              >
                Download SVG
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={!pngUrl}
                className="px-3 py-2.5 rounded-xl bg-[#00D4FF]/15 border border-[#00D4FF]/30 text-[#00D4FF] hover:bg-[#00D4FF]/25 disabled:opacity-40 text-xs font-bold transition-colors"
              >
                Print Card
              </button>
            </div>
          </div>
        </div>

        <div className="mt-10 print:hidden">
          <AdSlot slot="1704266115" variant="display" />
        </div>

        {/* Section 4: How to Use This Tool (4 Quick Steps) */}
        <section className="mt-12 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8 print:hidden">
          <h2 className="text-xl font-bold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { n: "1", t: "Enter Network SSID", d: "Type your exact WiFi name (case-sensitive) as broadcast by your router." },
              { n: "2", t: "Select Security & Password", d: "Pick WPA/WPA2/WPA3 (recommended) and enter or generate a strong guest password." },
              { n: "3", t: "Customize Guest Card", d: "Set a heading, toggle password visibility, and choose a high-contrast QR color." },
              { n: "4", t: "Download or Print", d: "Export a crisp PNG/SVG or click Print Card to frame at your desk, cafe, or Airbnb." },
            ].map((s) => (
              <div key={s.n} className="bg-[#0A0A14] border border-white/5 rounded-xl p-4">
                <div className="w-7 h-7 rounded-lg bg-[#6C3AFF]/20 text-[#00D4FF] font-black text-xs flex items-center justify-center mb-2.5">{s.n}</div>
                <div className="text-sm font-bold text-white mb-1">{s.t}</div>
                <p className="text-xs text-gray-400 leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Reference & Compatibility Comparison Table */}
        <section className="mt-10 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8 print:hidden">
          <h2 className="text-xl font-bold text-white mb-3">WiFi QR Security &amp; Device Compatibility Matrix (2026)</h2>
          <p className="text-xs sm:text-sm text-gray-400 mb-4">
            Compare the three standard WiFi QR encryption types supported by native iOS and Android camera scanners:
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-gray-300">
                  <th className="py-2.5 pr-4 font-semibold">Security Mode</th>
                  <th className="py-2.5 pr-4 font-semibold">QR Spec Tag</th>
                  <th className="py-2.5 pr-4 font-semibold">iOS / Android Camera</th>
                  <th className="py-2.5 font-semibold">Recommended Use</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-400">
                <tr><td className="py-2.5 pr-4 text-emerald-400 font-semibold">WPA / WPA2 / WPA3</td><td className="py-2.5 pr-4 font-mono">T:WPA</td><td className="py-2.5 pr-4">Native (iOS 11+, Android 10+)</td><td className="py-2.5">All modern home, office, cafe &amp; Airbnb networks</td></tr>
                <tr><td className="py-2.5 pr-4 text-amber-400 font-semibold">WEP (Legacy)</td><td className="py-2.5 pr-4 font-mono">T:WEP</td><td className="py-2.5 pr-4">Supported (legacy routers)</td><td className="py-2.5">Older hardware only—upgrade router to WPA2/WPA3</td></tr>
                <tr><td className="py-2.5 pr-4 text-sky-400 font-semibold">Open (No Password)</td><td className="py-2.5 pr-4 font-mono">T:nopass</td><td className="py-2.5 pr-4">Native</td><td className="py-2.5">Public lobbies or captive-portal guest hotspots</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 6: Mini Editorial Guide */}
        <section className="mt-10 bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8 print:hidden">
          <h2 className="text-xl font-bold text-white mb-3">Why Guest WiFi QR Cards Improve Security &amp; Onboarding</h2>
          <p className="text-sm text-gray-400 leading-relaxed mb-3">
            Sharing a 16-character random WiFi password out loud leads to typos and pushes hosts toward weak passwords like <code>guest1234</code>. A QR code encodes the exact ZXing WiFi payload (<code>WIFI:T:WPA;S:Network;P:Password;;</code>) with automatic escaping for special characters like semicolons, colons, and backslashes—letting visitors join a strong WPA2/WPA3 guest VLAN in two seconds.
          </p>
          <p className="text-sm text-gray-400 leading-relaxed">
            For hospitality, coworking spaces, and home offices, always point your guest QR code to an isolated <strong>Guest Network</strong> rather than your primary LAN so smart-home devices and work laptops stay segmented. Because PursTech renders the QR code locally in your browser with Error Correction Level <strong>H (30%)</strong>, your credentials never touch a remote server and the printed card stays scannable even under dim lighting.
          </p>
        </section>

        <section className="mt-12 print:hidden">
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

        <section className="mt-12 print:hidden">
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
        <section className="mt-10 print:hidden">
          <h2 className="text-lg font-bold mb-4">Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              href="/blog/qr-codes-for-business-complete-guide"
              className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors">
                  QR Codes for Business: Complete Setup, Print &amp; Security Guide
                </div>
              </div>
              <span className="text-gray-500 group-hover:text-[#6C3AFF]">→</span>
            </Link>
            <Link
              href="/blog/strong-password-guide"
              className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">Security Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors">
                  What Makes a Password Strong? Entropy &amp; GPU Crack-Time Guide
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
