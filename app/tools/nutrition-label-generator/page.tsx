import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import NutritionLabelGeneratorClient from "./client";

export const metadata: Metadata = {
  title: "Free FDA Nutrition & Supplement Facts Label Maker (SVG)",
  description:
    "Create print-ready FDA Nutrition Facts (Vertical, Tabular, Linear) & Supplement Facts (21 CFR 101.36) labels in exact mm. Export vector SVG, 300 DPI PNG & PDF free.",
  alternates: { canonical: "/tools/nutrition-label-generator" },
  keywords: [
    "nutrition facts label generator",
    "fda nutrition label maker free",
    "supplement facts label generator",
    "21 cfr 101.36 supplement label",
    "tabular nutrition facts svg",
    "linear nutrition facts label",
    "print ready nutrition label vector svg",
    "fda daily value calculator",
    "food packaging nutrition panel pdf",
    "openfoodfacts barcode nutrition lookup",
  ],
  openGraph: {
    type: "website",
    url: "https://www.purstech.com/tools/nutrition-label-generator",
    siteName: "PursTech",
    title: "Free FDA Nutrition & Supplement Facts Label Maker (SVG)",
    description:
      "Design FDA 2020/2026 Nutrition Facts & Supplement Facts panels with auto % Daily Value, allergen declaration, substrate preview & exact-mm vector SVG/PDF export.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "PursTech FDA Nutrition & Supplement Facts Label Studio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free FDA Nutrition & Supplement Facts Label Maker (SVG)",
    description:
      "Build FDA Vertical, Tabular, Linear Nutrition Facts & Supplement Facts labels with vector SVG, 300 DPI PNG, and 1:1 print PDF export.",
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
  name: "Nutrition & Supplement Facts Label Studio",
  url: "https://www.purstech.com/tools/nutrition-label-generator",
  description:
    "Free client-side FDA Nutrition Facts (Standard Vertical, Tabular, Linear) and Supplement Facts (21 CFR 101.36) label studio with auto-computed 2020+ % Daily Values, FASTER Act 9-allergen builder, optional OpenFoodFacts barcode import, substrate recolor preview, and physical-mm vector SVG, 300 DPI PNG, and PDF export.",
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
    "FDA 2020/2026 Nutrition Facts in Standard Vertical, Tabular, and Linear formats",
    "Dietary Supplement Facts builder (21 CFR 101.36) with custom ingredient rows and daily value footnote",
    "Automatic % Daily Value calculation and optional FDA 21 CFR 101.9 rounding rules",
    "FASTER Act major 9 allergen declaration (including Sesame) and Ingredients footer",
    "Optional client-side OpenFoodFacts UPC/EAN barcode nutrition pre-fill",
    "Recolor & packaging substrate preview with live print contrast and macro-calorie sanity checks",
    "Physical millimeter Vector SVG, 300 DPI PNG, and 1:1 print PDF export — 100% in browser",
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "Nutrition & Supplement Facts Label Studio", item: "https://www.purstech.com/tools/nutrition-label-generator" },
  ],
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What are the key FDA 2020+ Nutrition Facts label requirements?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Under FDA 21 CFR 101.9, modern Nutrition Facts panels require bold, enlarged Calories and Serving Size typography, a mandatory Added Sugars line with % Daily Value, and updated mandatory micronutrients: Vitamin D (mcg), Calcium (mg), Iron (mg), and Potassium (mg) replacing older Vitamin A and Vitamin C declarations.",
      },
    },
    {
      "@type": "Question",
      name: "When can a food package use Tabular or Linear Nutrition Facts instead of Standard Vertical?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "FDA allows the Tabular (horizontal) format on packages with 40 square inches or less of total surface area available to bear labeling when vertical space cannot accommodate the standard column. The compact Linear (string) format is permitted on small packages with 12 square inches or less of available labeling area.",
      },
    },
    {
      "@type": "Question",
      name: "What is the difference between a Nutrition Facts panel and a Supplement Facts panel?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Conventional foods and beverages use Nutrition Facts (21 CFR 101.9) with fixed mandatory macronutrients and micronutrients. Dietary supplements (vitamins, minerals, herbs, amino acids, probiotics) use Supplement Facts (21 CFR 101.36), which lists custom dietary ingredients, supports units like mg, mcg, IU, and CFU, and marks ingredients without an established Daily Value using a dagger (†) footnote.",
      },
    },
    {
      "@type": "Question",
      name: "How does FDA rounding work for Calories, Fat, and Sodium?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Per 21 CFR 101.9(c), calories under 5 round to 0, 5 to 50 round to the nearest 5, and above 50 round to the nearest 10. Total Fat under 0.5 g rounds to 0, 0.5 to 5 g rounds to the nearest 0.5 g, and above 5 g rounds to the nearest 1 g. Sodium under 5 mg rounds to 0, 5 to 140 mg rounds to the nearest 5 mg, and above 140 mg rounds to the nearest 10 mg.",
      },
    },
    {
      "@type": "Question",
      name: "Why is Sesame included in the Major Allergens selector?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Under the federal FASTER Act (effective January 1, 2023), Sesame became the ninth major food allergen in the United States alongside Milk, Eggs, Fish, Crustacean Shellfish, Tree Nuts, Peanuts, Wheat, and Soybeans. Any packaged food containing sesame must declare it in plain language.",
      },
    },
    {
      "@type": "Question",
      name: "Can I import the exported SVG directly into Adobe Illustrator at exact physical millimeters?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. Every SVG generated by this studio sets explicit width and height attributes in millimeters (mm) with a clean coordinate viewBox. When you place or open it in Adobe Illustrator, InDesign, or Affinity Designer, it lands at exact physical print dimensions and can be converted to 100% K-only black before press output.",
      },
    },
    {
      "@type": "Question",
      name: "Can I print a Nutrition Facts label in brand colors or white ink on a dark pouch?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "FDA 21 CFR 101.9(d) recommends all-black or one dark color type printed on a white or other neutral contrasting background to maximize legibility. While high-contrast dark-on-kraft or reversed white-on-black panels are used on some specialty pouches when contrast is crisp, always confirm ink opacity, minimum type size, and compliance with your food regulatory specialist before mass printing.",
      },
    },
    {
      "@type": "Question",
      name: "Does this tool replace certified lab nutritional testing or FDA regulatory review?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "No. This studio is a precision print-layout and formatting utility that calculates standard FDA % Daily Values and generates print-ready vector artwork from your inputs. You are responsible for verifying laboratory nutrient values, rounding compliance, allergen accuracy, and all applicable federal or local labeling regulations prior to commercial sale.",
      },
    },
  ],
};

const BADGES = [
  "100% Free",
  "No Login",
  "FDA 2020/2026 & 21 CFR 101.36",
  "Vector SVG + 300 DPI PNG + PDF",
  "OpenFoodFacts Barcode Lookup",
];

const FEATURES = [
  "FDA Nutrition Facts in Standard Vertical, Tabular, and compact Linear layouts",
  "Supplement Facts (21 CFR 101.36) builder with custom ingredients, units & † footnotes",
  "Auto-calculated 2020+ % Daily Values with optional FDA 21 CFR 101.9 rounding rules",
  "FASTER Act 9-allergen builder (including Sesame) & Ingredients declaration footer",
  "Live substrate recolor preview, contrast check & macro-to-calorie sanity validator",
  "100% client-side vector SVG (exact mm), 300 DPI PNG & print-ready PDF export",
];

export default function NutritionLabelGeneratorPage() {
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

      <NutritionLabelGeneratorClient>
        <div className="mb-8">
          <div className="flex items-start gap-3 mb-3">
            <span className="text-4xl mt-1 flex-shrink-0">🥗</span>
            <div>
              <h1 className="text-3xl md:text-4xl font-extrabold text-white leading-tight">
                FDA Nutrition &amp; Supplement Facts Label Generator — Vector SVG &amp; Print PDF
              </h1>
              <p className="text-gray-400 mt-2 max-w-3xl leading-relaxed">
                Build print-ready FDA Nutrition Facts (Standard Vertical, Tabular, Linear) and
                Dietary Supplement Facts (21 CFR 101.36) panels sized in exact millimeters. Auto-calculate
                % Daily Values, declare the 9 major allergens, preview on real packaging substrates, and
                export crisp vector SVG, 300 DPI PNG, or 1:1 PDF — 100% locally in your browser.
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
      </NutritionLabelGeneratorClient>
    </>
  );
}
