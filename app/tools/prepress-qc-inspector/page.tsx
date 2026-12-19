import type { Metadata } from "next";
import Link from "next/link";
import { safeJsonLd } from "@/lib/blog-registry.server";
import PrepressQcClient from "./client";

const URL = "https://www.purstech.com/tools/prepress-qc-inspector";
const TITLE = "Prepress QC Inspector — Free TAC Ink Limit Heatmap, Registration & Dot Drop-Off Tool";
const DESC =
  "Inspect print artwork 100% locally in your browser: check Total Area Coverage (TAC 240%–320% ink limit heatmap), simulate CMYK plate registration error (±0.50 mm), detect 1–4% flexo breakout dots, and soft-proof dot gain.";

export const metadata: Metadata = {
  title: "Prepress QC Inspector — TAC Ink Limit Heatmap & CMYK Shift",
  description: "Inspect print artwork 100% locally: check TAC ink limits (240%–320%), simulate ±0.50mm CMYK plate registration shifts, 1–4% flexo breakout dots, and soft-proofs.",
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
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESC,
    url: URL,
    siteName: "PursTech",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
  },
};

const softwareAppSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PursTech Prepress QC Inspector",
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (Web Browser)",
  url: URL,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  description: DESC,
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
    { "@type": "ListItem", position: 2, name: "Print & Packaging Tools", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 3, name: "Prepress QC Inspector", item: URL },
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
        text: "Total Area Coverage (TAC), also called Total Ink Limit (TIL), is the sum of Cyan, Magenta, Yellow, and Black ink percentages at any single point on a printed sheet (maximum 400%). Exceeding the press TAC limit causes ink set-off, smudging, slow drying, and paper warping.",
      },
    },
    {
      "@type": "Question",
      name: "What are the standard TAC ink limits for Flexo, Uncoated, and Coated Offset?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Typical industry TAC limits are 240% for flexographic and corrugated packaging, 280% for uncoated offset (ISO 12647-2 uncoated), 300% for coated offset (FOGRA39 / GRACoL / SWOP), and up to 320% for high-end sheetfed coated presses.",
      },
    },
    {
      "@type": "Question",
      name: "Why do 1% to 4% highlight dots break out on flexographic presses?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Flexographic photopolymer plates have a minimum printable dot (often 1%–3%). Below that physical threshold, dots fail to hold on the plate or bridge with ink, creating an abrupt visible edge (breakout or hard step) instead of a smooth fade to paper white.",
      },
    },
    {
      "@type": "Question",
      name: "What does the CMYK Registration Error simulator check?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Multi-color presses align separate Cyan, Magenta, Yellow, and Black plates at high speed. Shifting plates by ±0.15 mm to ±0.30 mm reveals whether small reversed white text on rich black or thin multi-ink rules will blur, show color fringes, or require trapping and single-ink K-only black.",
      },
    },
    {
      "@type": "Question",
      name: "Does this tool upload my client artwork to a server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Every pixel calculation, TAC heatmap, plate shift, and PNG export runs 100% locally in your browser via HTML5 Canvas. Your packaging proofs and client designs never leave your device.",
      },
    },
    {
      "@type": "Question",
      name: "Is a browser sRGB TAC estimate identical to an Adobe Acrobat or RIP CMYK separation?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Browser canvases read RGB pixels and estimate CMYK via a calibrated GCR conversion model for rapid visual preflight. Because actual ink percentages depend on your exact ICC output profile (such as ISO Coated v2 or GRACoL 2013) and RIP separation tables, always confirm final plate values in Acrobat Output Preview or your press RIP before platemaking.",
      },
    },
  ],
};

export default function PrepressQcInspectorPage() {
  return (
    <main className="min-h-screen bg-[#070B14] text-slate-100">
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

      {/* Hero Header */}
      <section className="border-b border-slate-800/80 bg-gradient-to-b from-amber-950/25 via-[#070B14] to-[#070B14]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <Link href="/" className="hover:text-amber-300 transition">Home</Link>
            <span>/</span>
            <Link href="/categories/print" className="hover:text-amber-300 transition">Print &amp; Packaging</Link>
            <span>/</span>
            <span className="text-amber-300 font-medium">Prepress QC Inspector</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
              <span>🔬</span> Esko-Inspired Prepress Preflight
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <span>🔒</span> 100% Local Canvas — Zero Uploads
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
            Prepress QC Inspector{" "}
            <span className="bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
              TAC, Registration &amp; Dot Studio
            </span>
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base text-slate-300 leading-relaxed">
            Catch costly press-room mistakes before sending files to print. Run real-time{" "}
            <strong className="text-white">Total Area Coverage (TAC) ink-limit heatmaps</strong>, stress-test{" "}
            <strong className="text-white">±0.50 mm CMYK plate registration shifts</strong>, flag{" "}
            <strong className="text-white">1–4% flexo breakout highlight dots</strong>, and preview{" "}
            <strong className="text-white">TVI dot-gain soft-proofs</strong> directly in your browser.
          </p>
        </div>
      </section>

      <PrepressQcClient />
    </main>
  );
}
