import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import PrintSheetImpositionClient from "./client";

const CANONICAL = "https://www.purstech.com/tools/print-sheet-imposition-calculator";

export const metadata: Metadata = {
  title: "Print Sheet Imposition Calculator (B1, B2, SRA3)",
  description:
    "Calculate press-sheet imposition yield across B1, B2, SRA3 & US sheets with grain lock, gripper margins, shared cuts, and 1:1 SVG/PDF export.",
  alternates: { canonical: CANONICAL },
  keywords: [
    "print sheet imposition calculator",
    "paper cutting calculator sra3 b1 b2",
    "imposition yield calculator",
    "grain direction imposition calculator",
    "shared cut line vs die cut imposition",
    "gripper margin sheet layout",
    "free svg pdf imposition template",
  ],
  openGraph: {
    title: "Free Print Sheet Imposition Calculator (B1, B2, SRA3 & Grain) | PursTech",
    description:
      "Compare sheet yield across B1, B2, SRA3, and US press sheets simultaneously with grain-direction lock, asymmetric gripper margins, and 1:1 SVG/PDF layout export.",
    url: CANONICAL,
    siteName: "PursTech",
    type: "website",
    images: [
      {
        url: "https://www.purstech.com/blog/print-sheet-imposition-yield-guide.webp",
        width: 1280,
        height: 720,
        alt: "PursTech Print Sheet Imposition Calculator — B1, B2 & SRA3 Yield",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["https://www.purstech.com/blog/print-sheet-imposition-yield-guide.webp"],
    title: "Free Print Sheet Imposition Calculator (B1, B2, SRA3 & Grain)",
    description:
      "Compute press-sheet yield, waste %, grain direction lock, and export 1:1 SVG & PDF imposition layouts 100% locally in your browser.",
  },
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PursTech Print Sheet Imposition Calculator",
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (Web Browser)",
  url: CANONICAL,
  isAccessibleForFree: true,
  dateModified: "2026-12-25",
  publisher: { "@type": "Organization", name: "PursTech", url: "https://www.purstech.com" },
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Simultaneous yield matrix across B1, B2, SRA3, SRA2, SRA4, US 12×18, US 13×19, and custom press sheets",
    "Asymmetric Gripper, Tail, Left, and Right press margins with bleed and gutter controls",
    "Shared Cut Line vs. Individual Trim (Die-Cut) yield toggle",
    "Paper Grain Direction Lock (Long Grain vs. Short Grain) with fold-violation alerts",
    "1:1 Vector SVG and Press-Ready PDF layout export — 100% client-side, zero uploads",
  ],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com/" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "Print Sheet Imposition Calculator", item: CANONICAL },
  ],
};

export default function PrintSheetImpositionPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />
      <PrintSheetImpositionClient>
        <section className="mb-6">
          <div className="inline-flex items-center gap-2 bg-[#6C3AFF]/15 border border-[#6C3AFF]/35 rounded-full px-3.5 py-1 text-xs text-[#C4B5FD] font-semibold mb-3">
            📐 Print &amp; Packaging Studio · Press-Sheet Yield &amp; Grain Engine
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-3">
            Print Sheet Imposition Calculator (B1, B2, SRA3 &amp; Grain Lock)
          </h1>
          <p className="text-gray-300 text-sm sm:text-base max-w-4xl leading-relaxed mb-3">
            <strong className="text-white">Quick Answer:</strong> Sheet imposition yield equals{" "}
            <code className="bg-white/10 px-1.5 py-0.5 rounded text-[#22D3EE] text-xs">
              floor((UsableW + Gutter) / (TrimW + BleedStep + Gutter)) × floor((UsableH + Gutter) / (TrimH + BleedStep + Gutter))
            </code>{" "}
            where <code className="bg-white/10 px-1 py-0.5 rounded text-xs">UsableW = SheetW − Left − Right</code>,{" "}
            <code className="bg-white/10 px-1 py-0.5 rounded text-xs">UsableH = SheetH − Gripper − Tail</code>, and{" "}
            <code className="bg-white/10 px-1 py-0.5 rounded text-xs">BleedStep</code> is <strong className="text-white">2×bleed</strong> for individual trim/die-cut or{" "}
            <strong className="text-white">0</strong> for shared guillotine cut lines. Compare B1, B2, SRA3, and US press sheets simultaneously and export 1:1 SVG/PDF layouts — 100% locally in your browser.
          </p>
        </section>
      </PrintSheetImpositionClient>
    </>
  );
}
