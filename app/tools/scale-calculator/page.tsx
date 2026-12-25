import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import ScaleCalculatorClient from "./client";

const CANONICAL = "https://www.purstech.com/tools/scale-calculator";

export const metadata: Metadata = {
  title: "Architectural & Print Scale Calculator (1:50)",
  description:
    "Convert ISO 5455 metric, US Architect ft-in & Engineer scales, calculate Scale-to-Scale Print %, find ratios, and export 1:1 SVG scale bars.",
  alternates: { canonical: CANONICAL },
  keywords: [
    "architectural scale calculator",
    "print scale calculator",
    "scale conversion calculator 1 50 1 100",
    "scale to scale print percentage calculator",
    "1/4 inch equals 1 foot scale calculator",
    "scale factor finder drawing to real",
    "svg graphic scale bar generator",
  ],
  openGraph: {
    title: "Free Architectural & Print Scale Calculator (Metric, Imperial & Print %) | PursTech",
    description:
      "Bidirectional Drawing ↔ Real conversion, Scale-to-Scale Print %, Scale Factor Finder, Area/Volume scaling, and 1:1 SVG Graphic Scale Bar export — 100% locally in your browser.",
    url: CANONICAL,
    siteName: "PursTech",
    type: "website",
    images: [
      {
        url: "https://www.purstech.com/blog/architectural-print-scale-conversion-guide.webp",
        width: 1280,
        height: 720,
        alt: "PursTech Architectural & Print Scale Calculator — Metric, Imperial & Print %",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["https://www.purstech.com/blog/architectural-print-scale-conversion-guide.webp"],
    title: "Free Architectural & Print Scale Calculator (1:50, 1/4\"=1', Print %)",
    description:
      "Convert metric & imperial architectural scales, calculate exact copier/plotter print percentages, and export 1:1 SVG graphic scale bars.",
  },
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PursTech Architectural & Print Scale Calculator",
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (Web Browser)",
  url: CANONICAL,
  isAccessibleForFree: true,
  dateModified: "2026-12-25",
  publisher: { "@type": "Organization", name: "PursTech", url: "https://www.purstech.com" },
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Bidirectional Drawing ↔ Real length, area (×k²), and volume (×k³) scale conversion",
    "ISO 5455 Metric (1:1 to 1:2500), US Architect Imperial (3\"=1' to 1/32\"=1'), US Engineer, and Custom A:B presets",
    "Native feet-and-inches fractional input (e.g. 12'-6\", 3 1/2) with simultaneous multi-unit output",
    "Scale-to-Scale converter with exact plotter/copier Print % (e.g. 1:100 → 1:50 = 200%)",
    "Scale Factor Finder with nearest standard architectural scale match and 1:1 SVG Graphic Scale Bar export",
  ],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com/" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "Architectural & Print Scale Calculator", item: CANONICAL },
  ],
};

export default function ScaleCalculatorPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />
      <ScaleCalculatorClient>
        <section className="mb-6">
          <div className="inline-flex items-center gap-2 bg-[#6C3AFF]/15 border border-[#6C3AFF]/35 rounded-full px-3.5 py-1 text-xs text-[#C4B5FD] font-semibold mb-3">
            📏 Print &amp; CAD Studio · ISO 5455 Metric &amp; US Architect Scale Engine
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-3">
            Architectural &amp; Print Scale Calculator (1:50, 1/4&quot;=1&apos; &amp; Print %)
          </h1>
          <p className="text-gray-300 text-sm sm:text-base max-w-4xl leading-relaxed mb-3">
            <strong className="text-white">Quick Answer:</strong> For a reduction scale{" "}
            <code className="bg-white/10 px-1.5 py-0.5 rounded text-[#22D3EE] text-xs">1:k</code>,{" "}
            <code className="bg-white/10 px-1.5 py-0.5 rounded text-[#22D3EE] text-xs">Real = Drawing × k</code>,{" "}
            <code className="bg-white/10 px-1 py-0.5 rounded text-xs">Area scales by k²</code>, and converting from{" "}
            <code className="bg-white/10 px-1 py-0.5 rounded text-xs">OldScale → NewScale</code> requires{" "}
            <strong className="text-white">Print % = (OldScale / NewScale) × 100%</strong> (e.g., 1:100 to 1:50 = 200%). Never confuse US{" "}
            <strong className="text-white">1/4&quot;=1&apos; (1:48)</strong> with metric{" "}
            <strong className="text-white">1:50</strong> (a ~4.17% error) and always print at{" "}
            <strong className="text-white">100% Actual Size</strong> — never &quot;Fit to page&quot;.
          </p>
        </section>
      </ScaleCalculatorClient>
    </>
  );
}
