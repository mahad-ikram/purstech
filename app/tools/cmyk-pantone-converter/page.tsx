import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import CmykPantoneClient from "./client";

const CANONICAL = "https://www.purstech.com/tools/cmyk-pantone-converter";

export const metadata: Metadata = {
  title: "Free Pantone to CMYK & HEX Converter (ΔE2000) | PursTech",
  description:
    "Convert HEX, RGB & CMYK to closest Pantone PMS spot colors with CIELAB ΔE2000 matching, TAC ink-limit checks, and Vector SVG & PDF swatch cards.",
  alternates: { canonical: CANONICAL },
  keywords: [
    "pantone to cmyk converter",
    "hex to pantone converter",
    "cmyk to pantone match",
    "delta e 2000 color calculator",
    "pantone coated vs uncoated print",
    "cmyk total area coverage tac checker",
    "rich black cmyk values",
    "free pantone swatch card generator",
  ],
  openGraph: {
    title: "Free Pantone PMS ↔ CMYK, RGB & HEX Print Color Studio | PursTech",
    description:
      "Instant CIELAB ΔE2000 Pantone spot matching, CMYK TAC ink-limit validation, substrate simulation, and press-ready Vector SVG & Print PDF brand swatch cards.",
    url: CANONICAL,
    siteName: "PursTech",
    type: "website",
    images: [
      {
        url: "https://www.purstech.com/blog/pantone-to-cmyk-conversion-delta-e-print-guide.webp",
        width: 1280,
        height: 720,
        alt: "PursTech Pantone PMS to CMYK & HEX Converter with CIELAB ΔE2000 Matching",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Pantone to CMYK & HEX Converter (ΔE2000)",
    description:
      "Find the closest Pantone PMS spot match, check CMYK TAC ink limits, and export Vector SVG & Print PDF swatch cards privately in your browser.",
    images: ["https://www.purstech.com/blog/pantone-to-cmyk-conversion-delta-e-print-guide.webp"],
  },
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PursTech Pantone PMS ↔ CMYK & ΔE2000 Print Color Studio",
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (Web Browser)",
  url: CANONICAL,
  isAccessibleForFree: true,
  dateModified: "2026-12-20",
  publisher: { "@type": "Organization", name: "PursTech", url: "https://www.purstech.com" },
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Bidirectional HEX, RGB, CMYK, and CIELAB conversion",
    "Exact CIEDE2000 (ΔE2000) D50 perceptual matching across 5,145 Pantone PMS colors (Solid Coated V4, Uncoated V4, Metallics & Pastels/Neons)",
    "Live CMYK Total Area Coverage (TAC %) ink limit & out-of-gamut print warnings",
    "Coated, Matte, Uncoated Offset, and Natural Kraft paper simulation",
    "Vector SVG, Copy Color Tokens, 300 DPI PNG, and 1:1 Print PDF brand swatch export",
  ],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com/" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print-packaging" },
    { "@type": "ListItem", position: 4, name: "Pantone & CMYK Converter", item: CANONICAL },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What ΔE2000 value is considered a commercial print match?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "In ISO 12647 commercial offset and packaging printing, a ΔE2000 under 1.0 is imperceptible to the human eye, 1.0 to 2.0 is a tight commercial press match, 2.0 to 3.5 is acceptable for general marketing print, and above 3.5 indicates a noticeable shift where a dedicated Pantone spot ink plate is recommended.",
      },
    },
    {
      "@type": "Question",
      name: "Why do bright RGB or neon HEX colors look duller when converted to CMYK?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Screens emit additive RGB light across a wider color gamut than subtractive CMYK process inks can reflect on paper. Saturated electric blues, neon greens, and bright oranges fall outside the CMYK gamut and shift toward muted tones unless printed with a dedicated Pantone spot ink.",
      },
    },
    {
      "@type": "Question",
      name: "What is the safe CMYK Total Area Coverage (TAC) limit for offset printing?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "For coated offset stock (FOGRA39 / GRACoL), keep C+M+Y+K Total Area Coverage at or below 300%. For uncoated offset paper, keep TAC at or below 240–260% to prevent ink set-off, smudging, and slow drying on press.",
      },
    },
    {
      "@type": "Question",
      name: "What is the best Rich Black CMYK formula for packaging and print?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "For large solid black backgrounds, use C40 M30 Y30 K100 (200% TAC) for neutral rich black or C60 M40 Y40 K100 (240% TAC) for deep cool black on coated stock. For small body text and barcodes under 12 pt, always use 100% K-only (C0 M0 Y0 K100) to avoid registration halos.",
      },
    },
  ],
};

export default function CmykPantonePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }} />
      <CmykPantoneClient>
        <section className="mb-8">
          <div className="inline-flex items-center gap-2 bg-[#6C3AFF]/15 border border-[#6C3AFF]/35 rounded-full px-3.5 py-1 text-xs text-[#C4B5FD] font-semibold mb-3">
            🎨 Print &amp; Packaging Studio · CIELAB ΔE2000 Engine
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-3">
            Pantone PMS ↔ CMYK, RGB &amp; HEX Print Color Studio
          </h1>
          <p className="text-gray-400 text-sm sm:text-base max-w-3xl leading-relaxed mb-4">
            Convert any HEX, RGB, or CMYK color to its closest Pantone spot match using true perceptual CIELAB
            ΔE2000 math. Audit CMYK Total Area Coverage (TAC %), simulate Coated vs. Uncoated vs. Kraft paper
            shift, and export press-ready Vector SVG or 1:1 Print PDF brand swatch cards — 100% privately in your
            browser.
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-300 max-w-3xl">
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
              True CIEDE2000 (ΔE2000) matching against 60+ Pantone Coated references
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
              Live CMYK TAC % ink-limit check, Rich Black presets &amp; out-of-gamut alert
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
              Coated, Matte, Uncoated Offset &amp; Kraft paper substrate simulator
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
              Export press-ready Vector SVG, 300 DPI PNG &amp; Print PDF swatch cards
            </li>
          </ul>
        </section>
      </CmykPantoneClient>
    </>
  );
}
