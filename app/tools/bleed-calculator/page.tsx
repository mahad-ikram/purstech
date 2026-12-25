import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import BleedCalculatorClient from "./client";

const CANONICAL = "https://www.purstech.com/tools/bleed-calculator";

export const metadata: Metadata = {
  title: "Print Bleed Calculator (mm, Inches & 300 DPI)",
  description:
    "Calculate exact print bleed, trim, safe zone, and 300 DPI pixel sizes in mm, inches, or points with commercial/packaging presets and 1:1 SVG/PDF export.",
  alternates: { canonical: CANONICAL },
  keywords: [
    "print bleed calculator",
    "bleed size calculator mm inches pixels",
    "300 dpi bleed calculator",
    "safe zone trim bleed calculator",
    "packaging bleed calculator folding carton",
    "pdf bleedbox trimbox template generator",
    "free svg pdf bleed template",
  ],
  openGraph: {
    title: "Free Print Bleed Calculator (mm, Inches, 300 DPI Pixels & PDF) | PursTech",
    description:
      "Compute exact BleedBox, TrimBox, Safe Zone, and 300 DPI pixel sizes for business cards, flyers, posters, and packaging with 1:1 layered SVG and PDF export.",
    url: CANONICAL,
    siteName: "PursTech",
    type: "website",
    images: [
      {
        url: "https://www.purstech.com/blog/print-bleed-trim-safe-zone-guide.webp",
        width: 1280,
        height: 720,
        alt: "PursTech Print Bleed Calculator — Trim, Safe Zone & 300 DPI Pixels",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["https://www.purstech.com/blog/print-bleed-trim-safe-zone-guide.webp"],
    title: "Free Print Bleed Calculator (mm, Inches, 300 DPI & PDF)",
    description:
      "Calculate exact bleed, trim, safe zone, and pixel dimensions with unbranded layered SVG & PDF box-template export — 100% locally in your browser.",
  },
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PursTech Print Bleed & Safe Zone Calculator",
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (Web Browser)",
  url: CANONICAL,
  isAccessibleForFree: true,
  dateModified: "2026-12-25",
  publisher: { "@type": "Organization", name: "PursTech", url: "https://www.purstech.com" },
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Commercial print and packaging presets (Business Cards, A3–A6, US Letter, Tabloid, Folding Carton, Corrugated Mailer, Roll Labels, Rigid Box Turn-In)",
    "Exact native-unit math in mm, inches (with fractional inch parser), PostScript points, and DPI pixels",
    "Asymmetric 4-edge bleed support with inner safe zone and live 3-zone SVG diagram",
    "Unbranded layered SVG template export (bleed, trim, safe-zone, crop-marks groups)",
    "Pure-JS vector PDF template export with real /MediaBox, /BleedBox, and /TrimBox definitions",
  ],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com/" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "Print Bleed Calculator", item: CANONICAL },
  ],
};

export default function BleedCalculatorPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />
      <BleedCalculatorClient>
        <section className="mb-6">
          <div className="inline-flex items-center gap-2 bg-[#6C3AFF]/15 border border-[#6C3AFF]/35 rounded-full px-3.5 py-1 text-xs text-[#C4B5FD] font-semibold mb-3">
            ✂️ Print &amp; Packaging Studio · Bleed, Trim &amp; Safe-Zone Engine
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-3">
            Print Bleed Calculator (mm, Inches, 300 DPI Pixels &amp; PDF)
          </h1>
          <p className="text-gray-300 text-sm sm:text-base max-w-4xl leading-relaxed mb-3">
            <strong className="text-white">Quick Answer:</strong> Document size with bleed equals{" "}
            <code className="bg-white/10 px-1.5 py-0.5 rounded text-[#22D3EE] text-xs">
              BleedW = TrimW + 2×Bleed
            </code>{" "}
            and{" "}
            <code className="bg-white/10 px-1.5 py-0.5 rounded text-[#22D3EE] text-xs">
              BleedH = TrimH + 2×Bleed
            </code>
            ; safe area equals <code className="bg-white/10 px-1 py-0.5 rounded text-xs">Trim − 2×SafeMargin</code>. Standard commercial bleed is{" "}
            <strong className="text-white">3 mm</strong> in Europe/ISO regions and{" "}
            <strong className="text-white">0.125 in (3.175 mm)</strong> in North America — a{" "}
            <strong className="text-white">0.175 mm</strong> per-edge delta (0.35 mm total) that causes strict automated preflight rejections if mixed. Compute exact pixels at any DPI and export unbranded 1:1 layered SVG or PDF box templates locally.
          </p>
        </section>
      </BleedCalculatorClient>
    </>
  );
}
