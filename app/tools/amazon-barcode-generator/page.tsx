import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import AmazonBarcodeGeneratorClient from "./client";

export const metadata: Metadata = {
  title: "Free Amazon FBA & Retail Barcode Generator (SVG, PDF)",
  description:
    "Generate Amazon FBA FNSKU (Code 128), UPC-A, EAN-13, ITF-14 & ISBN +5 barcodes in exact mm. Export 300 DPI vector SVG, PNG & Avery 5160 30-up PDF free.",
  alternates: { canonical: "/tools/amazon-barcode-generator" },
  keywords: [
    "amazon barcode generator",
    "amazon fnsku barcode generator",
    "free upc barcode generator",
    "ean-13 barcode generator svg",
    "itf-14 carton barcode generator",
    "avery 5160 fnsku label sheet pdf",
    "code 128 barcode maker",
    "isbn supplemental 5 digit barcode",
    "gs1 retail barcode generator free",
    "print ready barcode vector svg",
  ],
  openGraph: {
    type: "website",
    url: "https://www.purstech.com/tools/amazon-barcode-generator",
    siteName: "PursTech",
    title: "Free Amazon FBA & Retail Barcode Generator (SVG, PDF)",
    description:
      "Create Amazon FBA FNSKU, UPC-A, EAN-13, ITF-14 & ISBN +5 barcodes with live quiet-zone checks and Avery 5160 30-up PDF export. 100% browser-based.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "PursTech Amazon FBA and Retail Barcode Generator",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Amazon FBA & Retail Barcode Generator (SVG, PDF)",
    description:
      "Generate FNSKU, UPC-A, EAN-13 & ITF-14 barcodes in exact mm with live compliance checks and 30-up PDF sheets.",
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
  name: "Amazon FBA & Retail Barcode Studio",
  url: "https://www.purstech.com/tools/amazon-barcode-generator",
  description:
    "Free client-side barcode generator for Amazon FBA FNSKU (Code 128), UPC-A, UPC-E, EAN-13, EAN-8, ISBN/ISSN +2/+5 supplemental add-ons, ITF-14, Code 39, Code 93, and MSI with exact millimeter SVG and Avery 5160 30-up PDF export.",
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
    "Amazon FBA FNSKU (Code 128) preset with product title and item condition",
    "11 retail and logistics symbologies including UPC-A, UPC-E, EAN-13, EAN-8, and ITF-14",
    "Supplemental +2 and +5 add-on digits for ISBN books and ISSN magazines",
    "Live traffic-light compliance validator for quiet zones, check digits, and contrast",
    "Print-ready vector SVG export with explicit physical millimeter dimensions",
    "300 DPI PNG and Avery 5160 30-up / A4 24-up printable PDF label sheet generator",
    "100% browser-based processing with zero server uploads",
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "Amazon FBA & Retail Barcode Studio", item: "https://www.purstech.com/tools/amazon-barcode-generator" },
  ],
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What barcode format does Amazon FBA require for FNSKU labels?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Amazon FBA requires Code 128A (standard Code 128) for all Fulfillment Network Stock Keeping Unit (FNSKU) labels starting with X00 or B00. Labels must sit on a non-reflective matte white background with at least 6.35 mm (0.25 in) left/right quiet zones, 3.175 mm (0.125 in) top/bottom margins, the human-readable FNSKU string, the product title, and the item condition such as New.",
      },
    },
    {
      "@type": "Question",
      name: "What is the exact physical size of a GS1 UPC-A or EAN-13 retail barcode?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "At 100% nominal magnification (X-dimension 0.33 mm), a standard GS1 UPC-A or EAN-13 barcode measures 37.29 mm wide by 25.93 mm tall including quiet zones. GS1 permits scaling between 80% minimum (29.83 × 20.74 mm) and 200% maximum (74.58 × 51.86 mm); shrinking below 80% risks retail POS checkout scanner failures.",
      },
    },
    {
      "@type": "Question",
      name: "How do I print Avery 5160 30-up FNSKU sheets without alignment drift?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Download the Avery 5160 (30-Up US Letter) PDF from this studio, open it in Adobe Acrobat or Chrome, and set Scale to 100% (Actual Size). Never enable Fit to Page or Shrink Oversized Pages, which shifts the 3 × 10 grid off the die-cut sticker edges. Print one test sheet on plain paper and hold it behind a label sheet against a light before mass printing.",
      },
    },
    {
      "@type": "Question",
      name: "Can I import the exported SVG directly into Adobe Illustrator or InDesign at 1:1 scale?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. Every vector SVG exported by PursTech embeds explicit width and height attributes in millimeters (mm) alongside a clean viewBox. When you File → Place the SVG into Adobe Illustrator, InDesign, or Affinity Designer, it lands at exact physical print dimensions with crisp vector paths.",
      },
    },
    {
      "@type": "Question",
      name: "Why should I use 100% K-only black instead of 4-color rich black for printed barcodes?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "In CMYK offset and flexographic printing, 4-color rich black (for example C60 M40 Y40 K100) prints across four separate plates. Even a ±0.10 mm plate registration shift blurs bar edges and narrows white spaces, failing ANSI/ISO barcode verification grades. Always convert barcode vector fills to 100% K (C0 M0 Y0 K100) in your prepress file.",
      },
    },
    {
      "@type": "Question",
      name: "When do I need +2 or +5 supplemental add-on digits on UPC-A or EAN-13?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Book publishers use EAN-13 (ISBN-13) with a 5-digit supplemental add-on (Bookland EAN) where the first digit indicates currency (5 for USD) and the next four encode the retail price (for example 51999 = $19.99). Magazine and periodical publishers use a 2-digit add-on to encode the issue number (01–99).",
      },
    },
    {
      "@type": "Question",
      name: "Does PursTech upload my FNSKU codes, SKU lists, or product titles to a server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Barcode encoding (bwip-js), SVG assembly, 300 DPI PNG rendering, and multi-up PDF sheet creation (pdf-lib) execute 100% locally in your browser memory. Your proprietary SKUs, unreleased product titles, and FNSKUs never leave your device.",
      },
    },
    {
      "@type": "Question",
      name: "Do I still need to register official GTINs with GS1 before selling in retail stores?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. This tool generates print-ready barcode artwork from numbers you already own. For commercial retail distribution (Amazon brand registry, Walmart, Target, global supermarkets), you must license your unique company prefix and GTIN/UPC/EAN numbers directly from GS1.",
      },
    },
  ],
};

const BADGES = [
  "100% Free",
  "No Login",
  "11 Retail & FBA Symbologies",
  "Physical-mm Vector SVG",
  "Avery 5160 30-Up PDF",
];

const FEATURES = [
  "Amazon FBA FNSKU (Code 128) with product title & condition footer",
  "UPC-A, UPC-E, EAN-13, EAN-8, ISBN/ISSN +2/+5 add-ons & ITF-14 cartons",
  "Live traffic-light validator for quiet zones, check digits & contrast",
  "Print-ready vector SVG with explicit millimeter dimensions for Illustrator",
  "One-click Avery 5160 (30-up Letter) & A4 (24-up) printable PDF sheets",
  "100% client-side browser execution — zero server uploads or watermarks",
];

export default function AmazonBarcodeGeneratorPage() {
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

      <AmazonBarcodeGeneratorClient>
        <div className="mb-8">
          <div className="flex items-start gap-3 mb-3">
            <span className="text-4xl mt-1 flex-shrink-0">📦</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-white leading-tight">
                Amazon FBA &amp; Retail Barcode Generator — Vector SVG &amp; Avery 5160 PDF
              </h1>
              <p className="text-gray-400 mt-2 max-w-3xl leading-relaxed">
                Generate print-ready Amazon FBA FNSKU (Code 128), GS1 UPC-A, EAN-13, ITF-14
                master carton, and ISBN/ISSN +2/+5 barcodes sized in exact millimeters. Verify
                quiet zones and contrast live, then export crisp vector SVG for Adobe Illustrator
                or 30-up Avery 5160 PDF label sheets — 100% locally in your browser.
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
      </AmazonBarcodeGeneratorClient>
    </>
  );
}
