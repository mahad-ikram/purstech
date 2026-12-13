import type { Metadata } from "next";
import HexTextClient from "./client";

export const metadata: Metadata = {
  title: "Hex to Text & Text to Hex Converter — UTF-8, Binary & ASCII",
  description:
    "Convert Hex to Text and Text to Hexadecimal instantly in your browser with UTF-8 support, Binary, Decimal ASCII, and Base64 views. 100% local, free, no login.",
  alternates: { canonical: "/tools/hex-text-converter" },
  keywords: [
    "hex to text", "text to hex", "hexadecimal to text converter",
    "string to hex online", "ascii to hex converter", "utf-8 hex decoder",
    "hex to ascii", "binary hex text converter",
  ],
  openGraph: {
    type: "website",
    url: "https://www.purstech.com/tools/hex-text-converter",
    siteName: "PursTech",
    title: "Hex to Text & Text to Hex Converter — UTF-8 & ASCII",
    description: "Bidirectional Hex to Text and Text to Hex converter with space, colon, 0x, and \\x delimiters plus live Binary and ASCII byte views.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Hex to Text Converter — PursTech" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Hex to Text & Text to Hex Converter — UTF-8 & ASCII",
    description: "Instant browser-local Hex ↔ Text, Binary, Decimal ASCII & Base64 converter. Free, no login.",
    images: ["/og-image.png"],
    creator: "@purstech",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
};

const APP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web Browser",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  name: "Hex to Text & Text to Hex Converter",
  url: "https://www.purstech.com/tools/hex-text-converter",
  description: "Free client-side UTF-8 Hex to Text and Text to Hex converter with parallel Binary, Decimal ASCII, and Base64 outputs.",
  inLanguage: "en-US",
  isAccessibleForFree: true,
  publisher: {
    "@type": "Organization",
    "@id": "https://www.purstech.com/#organization",
    name: "PursTech",
    logo: { "@type": "ImageObject", url: "https://www.purstech.com/og-image.png" },
  },
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com" },
    { "@type": "ListItem", position: 2, name: "All Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Hex ↔ Text Converter", item: "https://www.purstech.com/tools/hex-text-converter" },
  ],
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How does UTF-8 Text to Hex conversion work?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Each character is encoded into UTF-8 bytes (1 byte for standard ASCII characters like A = 41, and 2–4 bytes for accented letters or emoji), then formatted as two-digit base-16 hexadecimal pairs."
      }
    },
    {
      "@type": "Question",
      "name": "What hex formats can Hex to Text decode?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Paste space-separated hex (48 65 6C 6C 6F), colon-separated bytes (48:65:6C), 0x-prefixed hex (0x48 0x65), C-style escapes (\\x48\\x65), or a continuous hex string (48656c6c6f)."
      }
    },
    {
      "@type": "Question",
      "name": "Is my input sent to a server?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "No. Encoding and decoding run 100% locally in your browser using native TextEncoder and TextDecoder APIs."
      }
    }
  ]
};

export default function HexTextConverterPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_SCHEMA).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_SCHEMA).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA).replace(/</g, "\\u003c") }} />
      <HexTextClient />
    </>
  );
}
