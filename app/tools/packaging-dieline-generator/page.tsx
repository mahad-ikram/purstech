import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import PackagingDielineClient from "./client";

const CANONICAL = "https://www.purstech.com/tools/packaging-dieline-generator";

export const metadata: Metadata = {
  title: "Free Packaging Dieline Generator (SVG & 1:1 PDF) | PursTech",
  description:
    "Build 7 ECMA & FEFCO packaging dielines with 3D fold preview, Bobst creasing math & 1:1 Vector SVG, ArtiosCAD DXF R12, CF2 & Print PDF export.",
  alternates: { canonical: CANONICAL },
  keywords: [
    "packaging dieline generator",
    "box dieline template generator",
    "fefco 0427 mailer box dieline",
    "reverse tuck end box template svg",
    "straight tuck end dieline pdf",
    "stand up pouch dieline generator",
    "auto lock bottom box dieline",
    "free packaging template maker",
  ],
  openGraph: {
    title: "Free Packaging Dieline & Box Template Studio | PursTech",
    description:
      "Parametric FEFCO & retail carton dielines with cut, crease, bleed, and flute caliper allowances. Export 1:1 Vector SVG, 300 DPI PNG, and Print PDF — 100% private in your browser.",
    url: CANONICAL,
    siteName: "PursTech",
    type: "website",
    images: [
      {
        url: "https://www.purstech.com/blog/packaging-dieline-design-guide-fefco-bleed-caliper.webp",
        width: 1280,
        height: 720,
        alt: "PursTech Packaging Dieline & Box Template Studio — 1:1 Vector SVG and Print PDF",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Packaging Dieline Generator (SVG & 1:1 PDF)",
    description:
      "Design exact-mm Tuck-End, Auto-Lock, FEFCO 0427 Mailer, and Stand-Up Pouch dielines free in your browser.",
    images: ["https://www.purstech.com/blog/packaging-dieline-design-guide-fefco-bleed-caliper.webp"],
  },
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PursTech Packaging Dieline & Box Template Studio",
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (Web Browser)",
  url: CANONICAL,
  isAccessibleForFree: true,
  dateModified: "2026-12-20",
  publisher: { "@type": "Organization", name: "PursTech", url: "https://www.purstech.com" },
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "7 parametric ECMA & FEFCO packaging styles: RTE, STE, Auto-Lock Bottom, FEFCO 0427 Mailer, ECMA Sleeve, FEFCO 0201 RSC & Stand-Up Pouch",
    "Exact millimeter and inch inputs with board/flute caliper compensation",
    "Color-coded Cut, Crease/Fold, Bleed, and Safety Zone layers",
    "Substrate & line recolor preview studio",
    "1:1 physical-mm Vector SVG, ArtiosCAD DXF R12, Die-Maker CFF2 (.cf2), 300 DPI PNG, Print PDF & interactive 3D fold preview",
  ],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com/" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "Packaging Dieline Generator", item: CANONICAL },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What do the cut, crease, and bleed lines mean on a packaging dieline?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Solid red or magenta lines mark outer die-cut edges where steel cutting rules slice through the board. Dashed cyan or green lines mark crease (score) folds where panels bend. Dotted outer lines represent the bleed margin (typically 3 mm for folding cartons and 5 mm for corrugated mailers) so artwork never leaves white edges after die-cutting.",
      },
    },
    {
      "@type": "Question",
      name: "How do I open an exported dieline SVG or PDF in Adobe Illustrator?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Download the 1:1 Vector SVG (mm) or Print PDF and open it directly in Adobe Illustrator, Esko ArtPro+, or CorelDRAW. All dimensions are embedded in exact physical millimeters with separate color-coded stroke styles for Cut, Crease, and Bleed lines—set the dieline layer to Overprint Stroke on a dedicated non-printing spot swatch before sending to press.",
      },
    },
    {
      "@type": "Question",
      name: "Why does board thickness (caliper / flute) matter when generating a box dieline?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Thicker substrates such as 1.5 mm E-Flute or 3.0 mm B-Flute corrugated board require wider fold allowances, deeper tuck-flap clearances, and larger glue tabs so the box closes smoothly without bulging or tearing along the score lines.",
      },
    },
    {
      "@type": "Question",
      name: "What is the difference between Reverse Tuck End (RTE) and Straight Tuck End (STE) boxes?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "In a Reverse Tuck End (RTE) carton, the top and bottom tuck flaps fold from opposite panels, allowing tighter sheet nesting and lower print cost. In a Straight Tuck End (STE) carton, both tuck flaps hinge from the back panel so raw cut edges never show on the front display face—ideal for premium retail and window boxes.",
      },
    },
  ],
};

export default function PackagingDielinePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }} />
      <PackagingDielineClient>
        <section className="mb-8">
          <div className="inline-flex items-center gap-2 bg-[#6C3AFF]/15 border border-[#6C3AFF]/35 rounded-full px-3.5 py-1 text-xs text-[#C4B5FD] font-semibold mb-3">
            📦 Print &amp; Packaging Studio · 1:1 Vector Dielines
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-3">
            Packaging Dieline &amp; Box Template Generator
          </h1>
          <p className="text-gray-400 text-sm sm:text-base max-w-3xl leading-relaxed mb-4">
            Build exact-millimeter structural dielines for 7 industry ECMA &amp; FEFCO styles (RTE, STE, Auto-Lock,
            FEFCO 0427 Mailer, Carton Sleeve, FEFCO 0201 Shipper &amp; Stand-Up Pouch). Inspect in interactive 3D,
            customize caliper &amp; bleed, and export 1:1 Vector SVG, ArtiosCAD DXF R12, Die-Maker CF2, 300 DPI PNG, or Print PDF
            privately in your browser.
          </p>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-300 max-w-3xl">
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
              7 parametric ECMA/FEFCO styles (RTE, STE, Auto-Lock, 0427, Sleeve, 0201, Pouch)
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
              Board caliper &amp; flute compensation (16pt SBS, 24pt, E-Flute, B-Flute)
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
              Color-coded Cut, Crease, Bleed &amp; Safety layers + Substrate Preview
            </li>
            <li className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" aria-hidden="true" />
              7 ECMA/FEFCO styles · Interactive 3D fold preview · 1:1 SVG, ArtiosCAD DXF R12, CF2 &amp; Print PDF
            </li>
          </ul>
        </section>
      </PackagingDielineClient>
    </>
  );
}
