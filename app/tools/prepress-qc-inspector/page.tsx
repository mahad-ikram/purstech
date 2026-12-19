import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import PrepressQcClient from "./client";

const URL = "https://www.purstech.com/tools/prepress-qc-inspector";
const TITLE = "Prepress QC Inspector — Free TAC Ink Limit Heatmap, Registration & Dot Drop-Off Tool";
const DESC =
  "Inspect print artwork 100% locally in your browser: check Total Area Coverage (TAC 240%–320% ink limit heatmap), simulate CMYK plate registration error (±0.50 mm), detect 1–4% flexo breakout dots, and soft-proof dot gain.";

export const metadata: Metadata = {
  title: "Prepress QC Inspector — TAC Ink Limit Heatmap & CMYK Shift",
  description:
    "Inspect print artwork 100% locally: check TAC ink limits (240%–320%), simulate ±0.50mm CMYK plate registration shifts, 1–4% flexo breakout dots, and soft-proofs.",
  keywords: [
    "prepress qc inspector",
    "tac ink limit checker",
    "total area coverage calculator",
    "cmyk ink coverage heatmap",
    "registration error simulator",
    "flexo breakout dot checker",
    "print soft proof online",
    "iso 12647 ink limit",
    "fogra39 tac 300",
    "prepress preflight tool",
  ],
  alternates: { canonical: "/tools/prepress-qc-inspector" },
  openGraph: {
    title: TITLE,
    description: DESC,
    url: URL,
    siteName: "PursTech",
    type: "website",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "PursTech Prepress QC Inspector — TAC Heatmap and Registration Simulator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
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

const softwareAppSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PursTech Prepress QC Inspector",
  applicationCategory: "DesignApplication",
  operatingSystem: "Web Browser",
  url: URL,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  description: DESC,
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
    "Total Area Coverage (TAC) Ink Limit Heatmap for Flexo (240%), Uncoated (280%), Coated (300%), and Sheetfed (320%)",
    "Interactive CMYK Plate Registration Error Simulator (±0.50 mm X/Y plate shift)",
    "Flexo & Offset 1–4% Highlight Breakout Dot Drop-Off Detector",
    "Print Soft-Proof Preview with TVI Dot Gain, Paper Stock Simulation, and Out-of-Gamut Warning",
    "Live Cursor CMYK & TAC Pixel Loupe + Annotated QC Report PNG & JSON Export",
    "100% Client-Side Browser Processing — Zero File Uploads",
  ],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "Prepress QC Inspector", item: URL },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is Total Area Coverage (TAC) in prepress printing?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Total Area Coverage (TAC), also called Total Ink Limit (TIL), is the sum of Cyan, Magenta, Yellow, and Black ink percentages at any single point on a printed sheet (maximum 400%). Exceeding the press TAC limit causes ink set-off, smudging, slow drying, and cracked score lines.",
      },
    },
    {
      "@type": "Question",
      name: "What are the standard TAC ink limits for Flexo, Uncoated, and Coated Offset?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Standard industry TAC ceilings are 240% for flexographic and corrugated packaging (FIRST), 280% for uncoated offset (ISO 12647-2 uncoated), 300% for coated offset (FOGRA39 / GRACoL 2013 / SWOP), and up to 320% for high-end sheetfed gloss packaging presses.",
      },
    },
    {
      "@type": "Question",
      name: "Why should small black text never be set in 4-color rich black?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "4-color rich black prints across all four CMYK plates. Even a normal ±0.10 mm to ±0.15 mm press registration shift creates visible cyan or magenta halos around fine typography and blurs barcode edges. Keep all body copy under 12pt and barcodes at 100% K-only black (0C 0M 0Y 100K).",
      },
    },
    {
      "@type": "Question",
      name: "Why do 1% to 4% highlight dots break out on flexographic presses?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Flexographic photopolymer plates have a physical minimum printable dot (typically 1%–3%). Below that threshold, microscopic dots fail to hold on the plate or bridge with ink, creating an abrupt visible edge (breakout or hard vignette step) instead of a smooth fade to paper white.",
      },
    },
    {
      "@type": "Question",
      name: "How does TVI dot gain change printed artwork compared to a backlit screen?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Tone Value Increase (TVI), or dot gain, occurs when liquid ink spreads into paper fibers under press impression. Uncoated and kraft stocks exhibit 18%–28% dot gain at the 50% midtone, making shadows print noticeably darker and flatter than on an RGB monitor.",
      },
    },
    {
      "@type": "Question",
      name: "Are my client packaging proofs uploaded to a server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Every pixel calculation, TAC heatmap, plate shift simulation, and PNG/JSON QC report export runs 100% locally in your browser via HTML5 Canvas. Your unreleased packaging artwork never leaves your device.",
      },
    },
    {
      "@type": "Question",
      name: "Is a browser sRGB TAC estimate identical to an Adobe Acrobat or RIP CMYK separation?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Browser canvases read RGB pixels and estimate CMYK via a calibrated GCR conversion model for rapid visual preflight. Because exact plate percentages depend on your ICC output profile (such as ISO Coated v2 or GRACoL 2013) and RIP separation tables, always confirm final plate values in Adobe Acrobat Output Preview before platemaking.",
      },
    },
  ],
};

const BADGES = [
  "100% Free",
  "No Login",
  "TAC 240%–320% Heatmap",
  "±0.50 mm CMYK Shift",
  "100% Local Canvas",
];

const FEATURES = [
  "Total Area Coverage (TAC) heatmap for Flexo 240%, Uncoated 280%, Coated 300% & 320%",
  "Interactive ±0.50 mm C/M/Y/K plate registration shift simulator",
  "1%–4% flexo & offset highlight breakout dot drop-off detector",
  "TVI dot-gain soft-proof preview for Coated, Uncoated & Kraft stocks",
  "Live cursor CMYK + TAC pixel loupe with annotated PNG & JSON QC export",
  "Zero uploads — binary magic-byte validated locally in your browser",
];

export default function PrepressQcInspectorPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareAppSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }}
      />

      <PrepressQcClient>
        <div className="mb-8">
          <div className="flex items-start gap-3 mb-3">
            <span className="text-4xl mt-1 flex-shrink-0">🔬</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-white leading-tight">
                Prepress QC Inspector — TAC Ink Limit Heatmap, CMYK Shift &amp; Dot Studio
              </h1>
              <p className="text-gray-400 mt-2 max-w-3xl leading-relaxed">
                Catch costly press-room mistakes before sending packaging or print files to plate.
                Run real-time <strong className="text-white">Total Area Coverage (TAC) ink-limit heatmaps</strong>,
                stress-test <strong className="text-white">±0.50 mm CMYK plate registration shifts</strong>, flag{" "}
                <strong className="text-white">1–4% flexo highlight breakout dots</strong>, and preview{" "}
                <strong className="text-white">TVI dot-gain soft-proofs</strong> — 100% locally in your browser.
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
      </PrepressQcClient>
    </>
  );
}
