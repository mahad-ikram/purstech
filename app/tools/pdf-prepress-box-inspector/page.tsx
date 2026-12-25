import type { Metadata } from "next";
import { safeJsonLd } from "@/lib/blog-registry.server";
import PdfPrepressBoxClient from "./client";

const CANONICAL = "https://www.purstech.com/tools/pdf-prepress-box-inspector";

export const metadata: Metadata = {
  title: "PDF Prepress Box Inspector (TrimBox & BleedBox)",
  description:
    "Inspect PDF MediaBox, CropBox, TrimBox, BleedBox & ArtBox locally with ISO 15930 PDF/X checks, per-edge bleed deltas, and CSV export.",
  alternates: { canonical: CANONICAL },
  keywords: [
    "pdf prepress box inspector",
    "check pdf trimbox bleedbox online",
    "pdf mediabox cropbox trimbox bleedbox artbox",
    "iso 15930 pdf x box checker",
    "free local pdf bleed checker no upload",
    "pdf page boxes viewer",
  ],
  openGraph: {
    title: "Free PDF Prepress Box Inspector (TrimBox, BleedBox, MediaBox) | PursTech",
    description:
      "Audit PDF MediaBox, CropBox, TrimBox, BleedBox, and ArtBox locally with zero uploads. Detect inherited fallbacks, per-edge bleed deltas, and ISO 15930 PDF/X rule violations.",
    url: CANONICAL,
    siteName: "PursTech",
    type: "website",
    images: [
      {
        url: "https://www.purstech.com/blog/pdf-trimbox-bleedbox-prepress-guide.webp",
        width: 1280,
        height: 720,
        alt: "PursTech PDF Prepress Box Inspector — TrimBox, BleedBox & ISO 15930 Audit",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["https://www.purstech.com/blog/pdf-trimbox-bleedbox-prepress-guide.webp"],
    title: "Free PDF Prepress Box Inspector (TrimBox & BleedBox)",
    description:
      "Inspect all 5 PDF page boxes, detect Explicit vs. Inherited fallbacks, and export CSV/JSON prepress reports 100% locally in your browser.",
  },
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "PursTech PDF Prepress Box Inspector",
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (Web Browser)",
  url: CANONICAL,
  isAccessibleForFree: true,
  dateModified: "2026-12-25",
  publisher: { "@type": "Organization", name: "PursTech", url: "https://www.purstech.com" },
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "100% browser-local PDF parsing via pdf-lib (0 bytes uploaded to any server)",
    "Inspects all 5 PDF page boxes: MediaBox, CropBox, TrimBox, BleedBox, and ArtBox",
    "Detects Explicit vs. Inherited dictionary box flags per page",
    "Per-edge bleed delta calculation in pt, mm, and inches with ISO 15930 PDF/X nesting checks",
    "Color-coded 2D nested SVG wireframe and zero-login CSV/JSON + SHA-256 report export",
  ],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com/" },
    { "@type": "ListItem", position: 2, name: "Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Print & Packaging", item: "https://www.purstech.com/categories/print" },
    { "@type": "ListItem", position: 4, name: "PDF Prepress Box Inspector", item: CANONICAL },
  ],
};

export default function PdfPrepressBoxInspectorPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(softwareSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }} />
      <PdfPrepressBoxClient>
        <section className="mb-6">
          <div className="inline-flex items-center gap-2 bg-[#6C3AFF]/15 border border-[#6C3AFF]/35 rounded-full px-3.5 py-1 text-xs text-[#C4B5FD] font-semibold mb-3">
            🔬 Print &amp; Packaging Studio · 100% Local pdf-lib Box Auditor
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-3">
            PDF Prepress Box Inspector (TrimBox, BleedBox &amp; MediaBox)
          </h1>
          <p className="text-gray-300 text-sm sm:text-base max-w-4xl leading-relaxed mb-3">
            <strong className="text-white">Quick Answer:</strong> Commercial RIPs and ISO 15930 (PDF/X) workflows require{" "}
            <strong className="text-white">MediaBox ≥ BleedBox ≥ TrimBox</strong>, with explicit TrimBox and BleedBox dictionaries (1 pt = 0.352778 mm; 3 mm bleed ≈ 8.50 pt; 0.125 in = 9 pt). Drop any PDF below to inspect all 5 page boxes, flag silent inherited fallbacks, and verify per-edge bleed — <strong className="text-emerald-400">0 bytes ever leave your browser</strong>.
          </p>
        </section>
      </PdfPrepressBoxClient>
    </>
  );
}
