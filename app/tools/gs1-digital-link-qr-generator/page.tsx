import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import Gs1DigitalLinkQrClient from "./client";

export const metadata: Metadata = {
  title: "Free GS1 Digital Link QR Generator — Sunrise 2027 (SVG)",
  description:
    "Generate GS1 Sunrise 2027 Digital Link QR codes with GTIN Modulo-10 auto-fix, POS X-dimension checks, and physical-mm vector SVG, PNG & PDF export.",
  alternates: { canonical: "/tools/gs1-digital-link-qr-generator" },
  keywords: [
    "gs1 digital link qr code generator",
    "sunrise 2027 qr code generator",
    "gs1 2d barcode generator free",
    "gtin qr code generator svg",
    "gs1 digital link uri builder",
    "gs1 check digit calculator",
    "retail pos 2d barcode generator",
    "gs1 qr code vector svg mm",
    "lot expiry serial qr code",
    "next gen retail barcode sunrise 2027",
  ],
  openGraph: {
    type: "website",
    url: "https://www.purstech.com/tools/gs1-digital-link-qr-generator",
    siteName: "PursTech",
    title: "Free GS1 Digital Link QR Generator — Sunrise 2027 (SVG)",
    description:
      "Create GS1 Sunrise 2027 compliant Digital Link QR codes with GTIN Modulo-10 check-digit auto-fix, X-dimension POS validator, print themes & vector SVG/PDF export.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "PursTech GS1 Digital Link Sunrise 2027 QR Studio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free GS1 Digital Link QR Generator — Sunrise 2027 (SVG)",
    description:
      "Generate Sunrise 2027 GS1 Digital Link QR codes with live Modulo-10 GTIN check-digit validation, X-dimension checks & physical-mm vector SVG/PDF.",
    images: ["/og-image.png"],
    creator: "@purstech",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const APP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web Browser",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  name: "GS1 Digital Link QR Generator (Sunrise 2027)",
  url: "https://www.purstech.com/tools/gs1-digital-link-qr-generator",
  description:
    "Free browser-based GS1 Digital Link 1.2+ QR code generator for Sunrise 2027 retail packaging. Encodes /01/GTIN, /22/CPV, /10/Batch-Lot, /21/Serial, and ?17=Expiry query attributes with real-time Modulo-10 GTIN check-digit validation, X-dimension POS compliance checks, recolor print themes, and physical-mm vector SVG, 300 DPI PNG, and PDF export.",
  inLanguage: "en-US",
  isAccessibleForFree: true,
  publisher: {
    "@type": "Organization",
    "@id": "https://www.purstech.com/#organization",
    name: "PursTech",
    logo: {
      "@type": "ImageObject",
      url: "https://www.purstech.com/og-image.png",
      width: 1200,
      height: 630,
    },
  },
  featureList: [
    "GS1 Digital Link 1.2+ URI builder (/01/GTIN, /22/CPV, /10/Lot, /21/Serial, ?17=Expiry)",
    "Real-time GS1 Modulo-10 check-digit validator for GTIN-8, 12, 13, 14 with 1-click Auto-Fix",
    "Live retail POS X-dimension (≥ 0.396 mm) and 4-module ISO/IEC 18004 quiet-zone compliance checks",
    "Custom HTTPS brand resolver domain or default https://id.gs1.org resolver",
    "Recolor & print theme studio with contrast ratio validator and 1-click Reset to GS1 Black",
    "Physical millimeter Vector SVG, 300 DPI PNG, and 1:1 print PDF export — 100% locally in browser",
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "GS1 Digital Link QR Generator", item: "https://www.purstech.com/tools/gs1-digital-link-qr-generator" },
  ],
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is GS1 Sunrise 2027 and why does it use a QR code?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "GS1 Sunrise 2027 is the global retail industry milestone by which point-of-sale (POS) checkout scanners are expected to read 2D barcodes carrying GS1 Digital Link URIs alongside legacy 1D UPC/EAN barcodes. A single GS1 Digital Link QR code works both at retail checkout (beeping the GTIN, lot, and expiry) and on consumer smartphones (opening product details, allergens, or sustainability pages).",
      },
    },
    {
      "@type": "Question",
      name: "What is the exact syntax of a GS1 Digital Link URI?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "A standard uncompressed GS1 Digital Link URI begins with an HTTPS domain followed by primary key /01/{GTIN}, optional key qualifiers in strict order (/22/{CPV}, /10/{Lot}, /21/{Serial}), and optional data attributes as query parameters such as ?17={YYMMDD} for expiration date or ?15={YYMMDD} for best-before date.",
      },
    },
    {
      "@type": "Question",
      name: "Should my GTIN in /01/ be zero-padded to 14 digits?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. While GS1 Digital Link parsers accept 8-, 12-, 13-, or 14-digit GTINs, GS1 strongly recommends normalizing /01/ to a 14-digit GTIN by prepending leading zeros (for example, 12-digit UPC 012345678905 becomes 00012345678905) so resolvers and POS systems map every scan to one canonical URI.",
      },
    },
    {
      "@type": "Question",
      name: "What is the minimum X-dimension and print size for a retail POS GS1 QR code?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "For general retail point-of-sale (POS) scanning, GS1 specifies a minimum X-dimension (single square module width) of 0.396 mm (nominal 0.495 mm) and a full 4-module blank quiet zone on all four sides. Keeping your URI concise (under 100 characters) reduces module count so the QR code stays compact (typically 20–28 mm square) while meeting the 0.396 mm X-dimension threshold.",
      },
    },
    {
      "@type": "Question",
      name: "Should I use my own brand domain or id.gs1.org in the GS1 Digital Link?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Commercial brands should use a short HTTPS domain they control (such as https://go.yourbrand.com) configured with a GS1-compliant resolver or redirect rules. Using a short domain keeps the QR matrix less dense and ensures consumer scans land directly on your own branded product experience.",
      },
    },
    {
      "@type": "Question",
      name: "Which QR Error Correction Level does GS1 recommend?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "GS1 recommends Error Correction Level M (15% recovery capacity) as the default balance between print compactness and scuff resilience. Use Level Q (25%) or H (30%) only on harsh curved/flexo surfaces when you have enough physical space to keep the X-dimension at or above 0.396 mm.",
      },
    },
    {
      "@type": "Question",
      name: "Can I invert or color a GS1 Digital Link QR code on dark packaging?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Legacy retail POS imagers and ISO/IEC 15415 verification grading strongly favor dark modules (100% K-only black) on a matte white or light neutral background. Inverted light-on-dark QR codes may scan on modern smartphones but can fail high-speed retail checkout scanners — always test with a physical verifier before printing.",
      },
    },
    {
      "@type": "Question",
      name: "Does PursTech send my GTINs, batch numbers, or serial numbers to a server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. URI construction, Modulo-10 check-digit math, QR matrix encoding, SVG assembly, 300 DPI PNG rendering, and PDF export run 100% locally in your browser. Your unreleased SKUs, lot numbers, and serial ranges never leave your device.",
      },
    },
  ],
};

const BADGES = [
  "100% Free",
  "No Login",
  "GS1 Sunrise 2027 Ready",
  "GTIN Modulo-10 Auto-Fix",
  "Vector SVG + 300 DPI PNG + PDF",
];

const FEATURES = [
  "Canonical GS1 Digital Link 1.2+ URI builder (/01/GTIN, /22/CPV, /10/Lot, /21/Serial, ?17=Exp)",
  "Live Modulo-10 check-digit validator for GTIN-8/12/13/14 with 1-click Auto-Fix",
  "Real-time retail POS X-dimension (≥ 0.396 mm) & ISO 4-module quiet-zone audit",
  "Custom HTTPS brand resolver domain + GS1 linkType selector (pip, allergens, certs)",
  "Recolor & print theme studio with contrast ratio validator & 1-click GS1 Black reset",
  "100% client-side vector SVG (exact mm), 300 DPI PNG & print-ready 1:1 PDF export",
];

export default function Gs1DigitalLinkQrPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(APP_SCHEMA) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(BREADCRUMB_SCHEMA) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(FAQ_SCHEMA) }}
      />

      <Gs1DigitalLinkQrClient>
        <div className="mb-8">
          <div className="flex items-start gap-3 mb-3">
            <span className="text-4xl mt-1 flex-shrink-0">📱</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-white leading-tight">
                GS1 Digital Link QR Code Generator — Sunrise 2027 Retail Studio (SVG, PDF)
              </h1>
              <p className="text-gray-400 mt-2 max-w-3xl leading-relaxed">
                Generate GS1 Sunrise 2027 compliant 2D QR codes encoding your GTIN, batch/lot,
                serial number, and expiration date into a single web-enabled URI. Validate Modulo-10
                check digits and POS X-dimension limits live, then export physical-mm vector SVG,
                300 DPI PNG, or 1:1 PDF — 100% locally in your browser.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-4 mb-5">
            {BADGES.map((b) => (
              <span
                key={b}
                className="text-xs bg-[#6C3AFF]/10 text-[#A78BFA] border border-[#6C3AFF]/20 px-3 py-1 rounded-full font-medium"
              >
                ✓ {b}
              </span>
            ))}
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs text-gray-400">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2">
                <span className="text-emerald-400 mt-0.5 flex-shrink-0">●</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </Gs1DigitalLinkQrClient>
    </>
  );
}
