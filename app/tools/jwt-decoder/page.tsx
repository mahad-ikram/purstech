import type { Metadata } from "next";
import JwtDecoderClient from "./client";

export const metadata: Metadata = {
  title: "Free JWT Decoder, Claims Inspector & HS256 Verifier (100% Local)",
  description: "Decode JSON Web Tokens (JWT), inspect exp/iat timestamps, verify HS256 signatures with Web Crypto API, and generate signed test tokens 100% locally in your browser.",
  alternates: { canonical: "/tools/jwt-decoder" },
  keywords: ["jwt decoder online", "json web token inspector", "verify jwt hs256", "decode jwt safely locally", "jwt generator"],
  openGraph: {
    title: "Free JWT Decoder, Claims Inspector & HS256 Verifier (100% Local) | PursTech",
    description: "Decode JSON Web Tokens (JWT), inspect exp/iat timestamps, verify HS256 signatures with Web Crypto API, and generate signed test tokens 100% locally in your browser.",
    url: "https://www.purstech.com/tools/jwt-decoder",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free JWT Decoder, Claims Inspector & HS256 Verifier (100% Local) | PursTech",
    description: "Decode JSON Web Tokens (JWT), inspect exp/iat timestamps, verify HS256 signatures with Web Crypto API, and generate signed test tokens 100% locally in your browser.",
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

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use JWT Decoder & HS256 Verifier Free Online",
  "description": "Decode JSON Web Tokens (JWT), inspect exp/iat timestamps, verify HS256 signatures with Web Crypto API, and generate signed test tokens 100% locally in your browser.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Paste Your JWT",
      "text": "Drop any 3-part dot-separated JSON Web Token (header.payload.signature) into the decoder."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Inspect Header & Payload",
      "text": "Review decoded Base64URL JSON claims, algorithm (alg), and human-readable exp/iat timestamps."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Verify HS256 Signature Locally",
      "text": "Enter your HMAC secret to verify or re-sign the token via the browser Web Crypto API."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Audit Security Claims",
      "text": "Check expiration status and verify your server enforces an explicit algorithm allowlist."
    }
  ]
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <JwtDecoderClient />
    </>
  );
}
