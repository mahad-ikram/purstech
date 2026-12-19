import type { Metadata } from "next";
import AmazonBarcodeGeneratorClient from "./client";

const safeJsonLd = (obj: unknown) =>
  JSON.stringify(obj).replace(/</g, "\\u003c");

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
    "12 retail and logistics symbologies including UPC-A, UPC-E, EAN-13, EAN-8, and ITF-14",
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
    {
      "@type": "ListItem",
      position: 3,
      name: "Print & Packaging",
      item: "https://www.purstech.com/categories/print",
    },
    {
      "@type": "ListItem",
      position: 4,
      name: "Amazon FBA & Retail Barcode Studio",
      item: "https://www.purstech.com/tools/amazon-barcode-generator",
    },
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
        text: "Amazon FBA requires Code 128A (or Code 128 auto) for FNSKU labels, printed in pure black ink on a non-reflective white background with at least 6.35 mm (0.25 in) horizontal quiet zones and 3.175 mm (0.125 in) vertical quiet zones, plus the FNSKU string, product title, and condition.",
      },
    },
    {
      "@type": "Question",
      name: "What is the difference between FNSKU, UPC-A, EAN-13, and ITF-14?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "FNSKU (Code 128) tracks seller-specific units inside Amazon fulfillment centers. UPC-A (12 digits) and EAN-13 (13 digits) are GS1 retail point-of-sale barcodes printed on consumer packaging. ITF-14 (14 digits with bearer bars) is used on corrugated master shipping cartons.",
      },
    },
    {
      "@type": "Question",
      name: "Why do printed barcodes fail to scan at warehouses or retail POS?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "The top causes of barcode scan failures are cramped quiet zones (margins around the bars), low contrast (colored bars or glossy/metallic backgrounds), scaling raster PNGs below 300 DPI, or printing PDFs with Fit-to-Page enabled instead of 100% scale.",
      },
    },
    {
      "@type": "Question",
      name: "Can I print Avery 5160 30-up FNSKU sheets directly from this tool?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. Click Download 30-Up PDF (Avery 5160 US Letter) or 24-Up A4 PDF to generate an exact PostScript-point print sheet directly in your browser. Always set your printer dialog to Actual Size / 100% Scale.",
      },
    },
    {
      "@type": "Question",
      name: "Are my SKUs or FNSKU codes uploaded to a server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. Every barcode SVG, PNG, and multi-up PDF sheet is generated 100% locally inside your web browser. Your product identifiers and label text never leave your device.",
      },
    },
    {
      "@type": "Question",
      name: "How do supplemental +2 and +5 digits work on EAN-13 and UPC-A?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Supplemental add-ons append a small 2-digit (periodical issue number for ISSN magazines) or 5-digit (suggested retail price such as 51999 for $19.99 on ISBN books) barcode immediately to the right of an EAN-13 or UPC-A symbol.",
      },
    },
  ],
};

const BADGES = [
  "Amazon FBA FNSKU Ready",
  "12 Retail & Carton Symbologies",
  "Exact Millimeter Vector SVG",
  "Avery 5160 30-Up & A4 PDF",
  "100% Local & Private",
];

const FEATURES = [
  "Live traffic-light compliance validator for quiet zones, check digits & contrast",
  "One-click presets for Amazon FNSKU, UPC-A, EAN-13, ITF-14 & ISBN +5 books",
  "Explicit physical millimeter (mm) SVG dimensions for Illustrator & InDesign",
  "Ready-to-print Avery 5160 (30-up Letter) and A4 (24-up) PDF label sheets",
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
            <span className="text-4xl mt-1 flex-shrink-0" aria-hidden="true">
              🏷️
            </span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-white leading-tight">
                Amazon FBA &amp; Retail Barcode Studio (SVG &amp; 30-Up PDF)
              </h1>
              <p className="text-gray-400 mt-2 max-w-2xl leading-relaxed">
                Generate print-ready Amazon FBA FNSKU (Code 128), GS1 UPC-A, EAN-13,
                ITF-14 carton codes, and ISBN +5 book barcodes in exact physical
                millimeters. Validate quiet zones live and export vector SVG, 300 DPI
                PNG, or Avery 5160 30-up PDF label sheets—100% locally in your browser.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-4 mb-5">
            {BADGES.map((b) => (
              <span
                key={b}
                className="text-xs bg-[#6C3AFF]/10 text-[#A78BFA] border border-[#6C3AFF]/25 px-3 py-1 rounded-full font-medium"
              >
                ✓ {b}
              </span>
            ))}
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm text-gray-400">
                <span className="text-[#6C3AFF] flex-shrink-0 mt-0.5 font-bold">✓</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </div>
      </AmazonBarcodeGeneratorClient>
    </>
  );
}
