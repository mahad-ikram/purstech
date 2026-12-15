"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Is it safe to paste production JWTs into PursTech JWT Decoder?",
    "a": "Yes. All Base64URL decoding and Web Crypto HS256/HS384/HS512 verification run strictly inside your local browser tab with zero network requests."
  },
  {
    "q": "Are JWT payloads encrypted?",
    "a": "No. Standard JWTs (JWS) are only Base64URL-encoded—anyone can read the payload, while the signature guarantees the claims were not tampered with."
  },
  {
    "q": "How does HS256/HS384/HS512 signature verification work in the browser?",
    "a": "PursTech calls the native browser Web Crypto API (crypto.subtle.importKey + sign) to compute the exact HMAC-SHA256, SHA-384, or SHA-512 signature of header.payload and compare it to the token's third segment."
  },
  {
    "q": "Why does my JWT show Expired even if the signature is valid?",
    "a": "The exp (expiration) claim is a Unix timestamp in seconds. Once current UTC time passes exp, compliant servers reject the token even when its cryptographic signature matches."
  },
  {
    "q": "How do I prevent the 'alg: none' JWT bypass vulnerability?",
    "a": "Always pass an explicit algorithm allowlist (e.g., algorithms: ['HS256']) to your server-side JWT verifier so unsigned tokens are rejected unconditionally."
  }
];

const SAMPLE_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfMjAyNiIsIm5hbWUiOiJNYWhhZCBJa3JhbSIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc5NjIwMDAwMCwiZXhwIjoxODk2MjAwMDAwfQ.signature_placeholder";

const HASH_MAP: Record<string, string> = {
  HS256: "SHA-256",
  HS384: "SHA-384",
  HS512: "SHA-512",
};

const CLAIM_LABELS: Record<string, string> = {
  iss: "Issuer",
  sub: "Subject",
  aud: "Audience",
  exp: "Expiration Time",
  nbf: "Not Before",
  iat: "Issued At",
  jti: "JWT ID",
};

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

function formatRelative(unixSec: number): string {
  const diffSec = unixSec - Math.floor(Date.now() / 1000);
  const absDays = Math.floor(Math.abs(diffSec) / 86400);
  const absHrs = Math.floor((Math.abs(diffSec) % 86400) / 3600);
  if (diffSec >= 0) return absDays > 0 ? `in ${absDays}d ${absHrs}h` : `in ${absHrs}h`;
  return absDays > 0 ? `${absDays}d ${absHrs}h ago` : `${absHrs}h ago`;
}

export default function JwtDecoderClient() {
  useTrackTool("jwt-decoder", "dev");

  const [token, setToken] = useState(SAMPLE_JWT);
  const [secret, setSecret] = useState("purstech-dev-secret");
  const [signAlg, setSignAlg] = useState<"HS256" | "HS384" | "HS512">("HS256");
  const [headerObj, setHeaderObj] = useState<Record<string, unknown> | null>(null);
  const [payloadObj, setPayloadObj] = useState<Record<string, unknown> | null>(null);
  const [sigMatch, setSigMatch] = useState<"idle" | "valid" | "invalid">("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const parts = token.trim().split(".");
    if (parts.length !== 3) {
      setError("A valid JWT must have 3 dot-separated parts (header.payload.signature).");
      setHeaderObj(null);
      setPayloadObj(null);
      setSigMatch("idle");
      return;
    }
    try {
      const hObj = JSON.parse(b64UrlDecode(parts[0])) as Record<string, unknown>;
      const pObj = JSON.parse(b64UrlDecode(parts[1])) as Record<string, unknown>;
      setHeaderObj(hObj);
      setPayloadObj(pObj);
      setError("");

      const alg = String(hObj.alg || "");
      const hashName = HASH_MAP[alg];
      if (secret.trim() && hashName && typeof crypto !== "undefined" && crypto.subtle) {
        (async () => {
          try {
            const enc = new TextEncoder();
            const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: hashName }, false, ["sign"]);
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
      setHeaderObj(null);
      setPayloadObj(null);
    }
  }, [token, secret]);

  const securityFindings = useMemo(() => {
    if (!headerObj || !payloadObj) return [];
    const items: { level: "ok" | "warn" | "danger"; text: string }[] = [];
    const alg = String(headerObj.alg || "").toLowerCase();
    if (!alg || alg === "none") {
      items.push({ level: "danger", text: "CRITICAL: Header uses alg: none (unsigned token vulnerability)." });
    } else {
      items.push({ level: "ok", text: `Algorithm declared: ${String(headerObj.alg)}` });
    }
    if (typeof payloadObj.exp === "number") {
      const expired = Date.now() > payloadObj.exp * 1000;
      items.push({
        level: expired ? "danger" : "ok",
        text: expired
          ? `Expired ${formatRelative(payloadObj.exp)} (${new Date(payloadObj.exp * 1000).toISOString()})`
          : `Valid — expires ${formatRelative(payloadObj.exp)} (${new Date(payloadObj.exp * 1000).toISOString()})`,
      });
    } else {
      items.push({ level: "warn", text: "No expiration (exp) claim — token never expires automatically." });
    }
    const sensitiveKeys = Object.keys(payloadObj).filter((k) => /pass|secret|ssn|card|private|api_?key/i.test(k));
    if (sensitiveKeys.length > 0) {
      items.push({ level: "danger", text: `Sensitive unencrypted keys detected in payload: ${sensitiveKeys.join(", ")}` });
    } else {
      items.push({ level: "ok", text: "No obvious secret/password keys exposed in Base64URL payload." });
    }
    return items;
  }, [headerObj, payloadObj]);

  const signCurrentPayload = async () => {
    try {
      const enc = new TextEncoder();
      const hStr = b64UrlEncodeBytes(enc.encode(JSON.stringify({ alg: signAlg, typ: "JWT" })));
      const pObj = payloadObj || { sub: "usr_2026", iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 86400 * 30 };
      const pStr = b64UrlEncodeBytes(enc.encode(JSON.stringify(pObj)));
      const key = await crypto.subtle.importKey("raw", enc.encode(secret || "secret"), { name: "HMAC", hash: HASH_MAP[signAlg] }, false, ["sign"]);
      const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${hStr}.${pStr}`));
      setToken(`${hStr}.${pStr}.${b64UrlEncodeBytes(new Uint8Array(sig))}`);
    } catch {
      setError("Could not sign token with Web Crypto API.");
    }
  };

  const copyToken = () => {
    navigator.clipboard.writeText(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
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
          <span className="text-gray-300 font-medium">JWT Decoder &amp; HS256/384/512 Verifier</span>
        </nav>

        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            🔐 100% Local WebCrypto HS256 / HS384 / HS512 + Security Auditor
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">JWT Decoder, Verifier &amp; Security Auditor</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Decode JSON Web Tokens locally, verify or re-sign HS256/HS384/HS512 signatures via Web Crypto API, and audit expiration and unencrypted PII leaks with zero server calls.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <label className="text-gray-400 font-bold uppercase tracking-wider">Encoded JWT</label>
              <button onClick={copyToken} className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[#00D4FF] font-bold">
                {copied ? "✓ Copied" : "Copy JWT"}
              </button>
            </div>
            <textarea rows={6} value={token} onChange={(e) => setToken(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 p-3 font-mono text-xs text-[#00D4FF] break-all" />

            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between">
                <label className="text-gray-400 font-bold">HMAC Secret Key</label>
                <select value={signAlg} onChange={(e) => setSignAlg(e.target.value as "HS256" | "HS384" | "HS512")} className="rounded-lg bg-[#0A0A14] border border-white/10 px-2 py-1 text-white font-mono">
                  <option value="HS256">HS256</option>
                  <option value="HS384">HS384</option>
                  <option value="HS512">HS512</option>
                </select>
              </div>
              <input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Enter shared HMAC secret..." className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2.5 text-white font-mono" />
              <div className="flex items-center justify-between gap-2">
                <span className={`px-3 py-1.5 rounded-lg font-bold ${sigMatch === "valid" ? "bg-emerald-500/20 text-emerald-300" : sigMatch === "invalid" ? "bg-red-500/20 text-red-300" : "bg-white/5 text-gray-400"}`}>
                  {sigMatch === "valid" ? "✓ Signature Verified" : sigMatch === "invalid" ? "✗ Invalid Signature" : "Enter HMAC Secret to Verify"}
                </span>
                <button onClick={signCurrentPayload} className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-white font-bold">
                  Re-Sign ({signAlg})
                </button>
              </div>
            </div>

            {error && <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-red-300">{error}</div>}
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-rose-400 mb-2">Header (Algorithm &amp; Type)</div>
                <pre className="rounded-xl bg-[#0A0A14] p-3 font-mono text-xs text-rose-200 overflow-x-auto min-h-[110px]">{headerObj ? JSON.stringify(headerObj, null, 2) : "—"}</pre>
              </div>
              <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-purple-400 mb-2">Payload (Claims Data)</div>
                <pre className="rounded-xl bg-[#0A0A14] p-3 font-mono text-xs text-purple-200 overflow-x-auto min-h-[110px]">{payloadObj ? JSON.stringify(payloadObj, null, 2) : "—"}</pre>
              </div>
            </div>

            {securityFindings.length > 0 && (
              <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4 space-y-2 text-xs">
                <div className="font-bold uppercase tracking-wider text-gray-400">Live JWT Security Auditor</div>
                {securityFindings.map((f, i) => (
                  <div key={i} className={`px-3 py-2 rounded-lg border ${f.level === "ok" ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300" : f.level === "warn" ? "bg-amber-500/10 border-amber-500/20 text-amber-300" : "bg-red-500/10 border-red-500/30 text-red-300"}`}>
                    {f.level === "ok" ? "✓ " : f.level === "warn" ? "⚠ " : "🚨 "}{f.text}
                  </div>
                ))}
              </div>
            )}

            {payloadObj && (
              <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4 text-xs">
                <div className="font-bold uppercase tracking-wider text-gray-400 mb-2">Registered Claims Breakdown</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {Object.entries(payloadObj).map(([k, v]) => {
                    const isTs = (k === "exp" || k === "iat" || k === "nbf") && typeof v === "number";
                    return (
                      <div key={k} className="rounded-lg bg-[#0A0A14] border border-white/5 px-3 py-2">
                        <div className="text-[11px] text-gray-500 font-semibold">{k} {CLAIM_LABELS[k] ? `(${CLAIM_LABELS[k]})` : ""}</div>
                        <div className="font-mono text-white truncate">{isTs ? `${new Date((v as number) * 1000).toISOString()} (${formatRelative(v as number)})` : String(v)}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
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
              <h3 className="text-sm font-bold text-white mb-1">Paste Encoded JWT</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Drop any 3-part header.payload.signature Bearer token locally in your tab.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Inspect Claims & Expiry</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Read formatted Header/Payload JSON and check the live Valid/Expired exp badge.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Verify HS256 Signature</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Enter your HMAC secret to validate the cryptographic signature via Web Crypto API.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Sign Fresh Test Tokens</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Edit payload claims or secret and click 'Sign with Secret' to mint a valid HS256 JWT.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">JWT Signing Algorithms & Security Properties Reference (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Algorithm</th><th className="py-2.5 px-3 text-left font-bold text-white">Cryptography Type</th><th className="py-2.5 px-3 text-left font-bold text-white">Key Setup</th><th className="py-2.5 px-3 text-left font-bold text-white">Best Architecture</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">HS256</td><td className="py-2.5 px-3 text-gray-300">Symmetric HMAC-SHA256</td><td className="py-2.5 px-3 text-gray-300">Single shared secret (256-bit+)</td><td className="py-2.5 px-3 text-gray-300">Internal backend services & monolithic apps</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">RS256</td><td className="py-2.5 px-3 text-gray-300">Asymmetric RSA-SHA256</td><td className="py-2.5 px-3 text-gray-300">Private signing key + Public JWKS</td><td className="py-2.5 px-3 text-gray-300">OAuth2 / OIDC identity providers & third-party APIs</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">ES256 / EdDSA</td><td className="py-2.5 px-3 text-gray-300">Elliptic Curve (ECDSA / Ed25519)</td><td className="py-2.5 px-3 text-gray-300">Compact Private/Public key pair</td><td className="py-2.5 px-3 text-gray-300">High-throughput edge auth & mobile APIs</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">none (UNSAFE)</td><td className="py-2.5 px-3 text-gray-300">No Signature</td><td className="py-2.5 px-3 text-gray-300">None — NEVER ACCEPT</td><td className="py-2.5 px-3 text-gray-300">Must be explicitly blocked in server allowlists</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Debugging Production JWTs Safely With Native Browser Web Crypto</h2>
          <p className="text-sm text-gray-400 leading-relaxed">JSON Web Tokens (RFC 7519) power authentication across modern Next.js, Node.js, Go, and Python APIs—yet pasting a live staging or production Bearer token into an unknown cloud debugger can leak user IDs, email addresses, admin roles, or HMAC signing secrets into server logs.</p>
          <p className="text-sm text-gray-400 leading-relaxed">PursTech JWT Decoder & HS256 Verifier runs 100% locally inside your browser tab with zero network requests. It decodes Base64URL header and payload JSON in real time, converts Unix exp timestamps into human-readable ISO dates, and uses window.crypto.subtle (SubtleCrypto) to verify or sign HS256 tokens directly in memory.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Remember that standard JWS payloads are Base64URL-encoded rather than encrypted: anyone holding the token can read its claims, so never store raw passwords or secret API keys inside JWT payloads, and always generate 256-bit signing secrets using a cryptographically secure generator.</p>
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
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">Is it safe to decode a production JWT in an online browser tool?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">Only when decoding runs 100% client-side with zero network calls. PursTech decodes Base64URL segments and verifies HS256 signatures via native browser crypto.subtle, so tokens and secrets never leave your device.</p>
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
