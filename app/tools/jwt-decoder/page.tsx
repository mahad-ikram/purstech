import type { Metadata } from "next";
import JwtDecoderClient from "./client";

export const metadata: Metadata = {
  title: "Free JWT Decoder & HS256 Verifier (Local)",
  description: "Decode JSON Web Tokens (JWT), inspect exp/iat claims, verify HS256 signatures via Web Crypto API, and generate signed test tokens locally in your browser.",
  alternates: { canonical: "/tools/jwt-decoder" },
  keywords: ["jwt decoder online", "json web token inspector", "verify jwt hs256", "decode jwt safely locally", "jwt generator"],
  openGraph: {
    title: "Free JWT Decoder, Claims Inspector & HS256 Verifier (100% Local) | PursTech",
    description: "Decode JSON Web Tokens (JWT), inspect exp/iat timestamps, verify HS256 signatures with Web Crypto API, and generate signed test tokens 100% locally in your browser.",
    url: "https://www.purstech.com/tools/jwt-decoder",
    type: "website",
    images: [{ url: "https://www.purstech.com/og-image.png", width: 1200, height: 630, alt: "Free JWT Decoder & HS256 Verifier (Local) — PursTech" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free JWT Decoder, Claims Inspector & HS256 Verifier (100% Local) | PursTech",
    description: "Decode JSON Web Tokens (JWT), inspect exp/iat timestamps, verify HS256 signatures with Web Crypto API, and generate signed test tokens 100% locally in your browser.",
    images: ["https://www.purstech.com/og-image.png"],
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free JWT Decoder, Claims Inspector & HS256 Verifier (100% Local)",
  url: "https://www.purstech.com/tools/jwt-decoder",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  creator: { "@type": "Person", name: "Mahad Ikram", url: "https://www.purstech.com/about" },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
  {
    "@type": "Question",
    "name": "Is it safe to paste production JWTs into PursTech JWT Decoder?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. All Base64URL decoding and Web Crypto HS256 verification run strictly inside your local browser tab with zero network requests."
    }
  },
  {
    "@type": "Question",
    "name": "Are JWT payloads encrypted?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No. Standard JWTs (JWS) are only Base64URL-encoded—anyone can read the payload, while the signature guarantees the claims were not tampered with."
    }
  },
  {
    "@type": "Question",
    "name": "How does HS256 signature verification work in the browser?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "PursTech calls the native browser Web Crypto API (crypto.subtle.importKey + sign) to compute the exact HMAC-SHA256 signature of header.payload and compare it to the token's third segment."
    }
  },
  {
    "@type": "Question",
    "name": "Why does my JWT show Expired even if the signature is valid?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "The exp (expiration) claim is a Unix timestamp in seconds. Once current UTC time passes exp, compliant servers reject the token even when its cryptographic signature matches."
    }
  },
  {
    "@type": "Question",
    "name": "How do I prevent the 'alg: none' JWT bypass vulnerability?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Always pass an explicit algorithm allowlist (e.g., algorithms: ['HS256']) to your server-side JWT verifier so unsigned tokens are rejected unconditionally."
    }
  }
],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    {
      "@type": "ListItem",
      "position": 1,
      "name": "Home",
      "item": "https://www.purstech.com"
    },
    {
      "@type": "ListItem",
      "position": 2,
      "name": "Free Online Tools",
      "item": "https://www.purstech.com/tools"
    },
    {
      "@type": "ListItem",
      "position": 3,
      "name": "JWT Decoder & HS256 Verifier",
      "item": "https://www.purstech.com/tools/jwt-decoder"
    }
  ]
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <JwtDecoderClient />
    </>
  );
}
