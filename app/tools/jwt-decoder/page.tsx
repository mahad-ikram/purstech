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
    "name": "Is it safe to paste production JWTs into PursTech's JWT Decoder?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Base64URL decoding and Web Crypto HS256 HMAC verification execute 100% locally inside your browser tab\u2014no token or signing secret is ever transmitted over the network."
    }
  },
  {
    "@type": "Question",
    "name": "How does HS256 signature verification work in the browser?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "PursTech uses the native browser SubtleCrypto API (crypto.subtle.importKey + sign) to compute the exact HMAC-SHA256 digest of header.payload and compare it against your JWT signature."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <JwtDecoderClient />
    </>
  );
}
