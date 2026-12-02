"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Is it safe to paste production JWTs into PursTech's JWT Decoder?",
    "a": "Yes. Base64URL decoding and Web Crypto HS256 HMAC verification execute 100% locally inside your browser tab\u2014no token or signing secret is ever transmitted over the network."
  },
  {
    "q": "How does HS256 signature verification work in the browser?",
    "a": "PursTech uses the native browser SubtleCrypto API (crypto.subtle.importKey + sign) to compute the exact HMAC-SHA256 digest of header.payload and compare it against your JWT signature."
  }
];

const SAMPLE_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfMjAyNiIsIm5hbWUiOiJNYWhhZCBJa3JhbSIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc5NjIwMDAwMCwiZXhwIjoxODk2MjAwMDAwfQ.signature_placeholder";

function b64UrlDecode(str: string): string {
  const pad = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  return decodeURIComponent(
    atob(pad)
      .split("")
      .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
      .join("")
  );
}

function b64UrlEncodeBytes(bytes: Uint8Array): string {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export default function JwtDecoderClient() {
  useTrackTool("jwt-decoder", "dev");

  const [token, setToken] = useState(SAMPLE_JWT);
  const [secret, setSecret] = useState("purstech-dev-secret");
  const [headerJson, setHeaderJson] = useState("");
  const [payloadJson, setPayloadJson] = useState("");
  const [expStatus, setExpStatus] = useState<string>("");
  const [sigMatch, setSigMatch] = useState<"idle" | "valid" | "invalid">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const parts = token.trim().split(".");
    if (parts.length !== 3) {
      setError("A valid JWT must have 3 dot-separated parts (header.payload.signature).");
      setHeaderJson("");
      setPayloadJson("");
      setExpStatus("");
      setSigMatch("idle");
      return;
    }
    try {
      const hObj = JSON.parse(b64UrlDecode(parts[0]));
      const pObj = JSON.parse(b64UrlDecode(parts[1]));
      setHeaderJson(JSON.stringify(hObj, null, 2));
      setPayloadJson(JSON.stringify(pObj, null, 2));
      setError("");

      if (typeof pObj.exp === "number") {
        const expDate = new Date(pObj.exp * 1000);
        const expired = Date.now() > pObj.exp * 1000;
        setExpStatus(
          expired
            ? `Expired on ${expDate.toISOString()}`
            : `Valid until ${expDate.toISOString()}`
        );
      } else {
        setExpStatus("No expiration (exp) claim set");
      }

      // Verify HS256 signature if secret provided
      if (secret.trim() && hObj.alg === "HS256" && typeof crypto !== "undefined" && crypto.subtle) {
        (async () => {
          try {
            const enc = new TextEncoder();
            const key = await crypto.subtle.importKey(
              "raw",
              enc.encode(secret),
              { name: "HMAC", hash: "SHA-256" },
              false,
              ["sign"]
            );
            const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${parts[0]}.${parts[1]}`));
            const computed = b64UrlEncodeBytes(new Uint8Array(sig));
            setSigMatch(computed === parts[2] ? "valid" : "invalid");
          } catch {
            setSigMatch("idle");
          }
        })();
      } else {
        setSigMatch("idle");
      }
    } catch {
      setError("Could not parse Base64URL header or payload JSON.");
    }
  }, [token, secret]);

  const signCurrentPayload = async () => {
    try {
      const enc = new TextEncoder();
      const hStr = b64UrlEncodeBytes(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
      const pObj = payloadJson ? JSON.parse(payloadJson) : { sub: "1234", iat: Math.floor(Date.now() / 1000) };
      const pStr = b64UrlEncodeBytes(enc.encode(JSON.stringify(pObj)));
      const key = await crypto.subtle.importKey(
        "raw",
        enc.encode(secret || "secret"),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"]
      );
      const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${hStr}.${pStr}`));
      const sigB64 = b64UrlEncodeBytes(new Uint8Array(sig));
      setToken(`${hStr}.${pStr}.${sigB64}`);
    } catch {
      setError("Ensure your payload JSON is valid before signing.");
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white flex flex-col overflow-x-hidden">
      <nav className="sticky top-0 z-40 h-16 border-b border-white/5 bg-[#0A0A14]/90 backdrop-blur-xl w-full">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <span className="text-xl font-black tracking-tight text-white">Purs<span className="text-[#6C3AFF]">Tech</span></span>
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30">60+ Tools</span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-semibold text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">← All Tools</Link>
            <Link href="/blog" className="px-3 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-white transition-colors">Guides 📖</Link>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-10 min-w-0">
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🔐 Security &amp; Auth Dev Studio · Web Crypto API
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">JWT Decoder &amp; HS256 Verifier</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Inspect JSON Web Token headers, payload claims, and expiration timestamps—and verify or sign HS256 tokens 100% locally in your browser.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400">Encoded JWT</label>
            <textarea
              rows={7}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full rounded-xl bg-[#0A0A14] border border-white/10 p-3 font-mono text-xs text-[#00D4FF] break-all"
            />

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">HS256 Verification / Signing Secret</label>
              <input
                type="text"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 font-mono text-xs text-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {sigMatch === "valid" && <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold">✓ HS256 Signature Verified</span>}
              {sigMatch === "invalid" && <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold">⚠ Signature Does Not Match Secret</span>}
              <button onClick={signCurrentPayload} className="ml-auto px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] font-bold text-white">
                Sign with Secret
              </button>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
          </div>

          <div className="lg:col-span-7 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
            {expStatus && (
              <div className={`text-xs font-bold px-3 py-2 rounded-xl border ${expStatus.startsWith("Expired") ? "bg-red-500/10 border-red-500/30 text-red-300" : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"}`}>
                ⏱️ {expStatus}
              </div>
            )}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">Decoded Header</span>
              <pre className="rounded-xl bg-[#0A0A14] border border-white/10 p-3.5 font-mono text-xs text-purple-300 overflow-x-auto">{headerJson || "{}"}</pre>
            </div>
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">Decoded Payload (Claims)</span>
              <pre className="rounded-xl bg-[#0A0A14] border border-white/10 p-3.5 font-mono text-xs text-emerald-300 overflow-x-auto">{payloadJson || "{}"}</pre>
            </div>
          </div>
        </div>

        <section className="mt-14 bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
          <h2 className="text-xl font-extrabold text-white">JWT Anatomy: Header, Claims &amp; HMAC-SHA256 Signatures</h2>
          <p className="text-sm text-gray-400 leading-relaxed">
            A JSON Web Token consists of three Base64URL-encoded segments separated by dots: the <strong>Header</strong> (algorithm and token type), the <strong>Payload</strong> (user claims like <code className="text-[#00D4FF]">sub</code>, <code className="text-[#00D4FF]">iat</code>, and <code className="text-[#00D4FF]">exp</code>), and the cryptographic <strong>Signature</strong>. Always remember that standard JWT payloads are encoded—not encrypted—so never store raw passwords inside JWT claims.
          </p>
          <div className="space-y-2.5 pt-2">
            {FAQS.map((f) => (
              <details key={f.q} className="rounded-xl border border-white/10 bg-[#0A0A14] px-4 py-3">
                <summary className="cursor-pointer text-sm font-bold text-white">{f.q}</summary>
                <p className="mt-2 text-xs text-gray-400 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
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
