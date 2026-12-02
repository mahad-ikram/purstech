import type { Metadata } from "next";
import OrganizePdfClient from "./client";

export const metadata: Metadata = {
  title: "Organize PDF Online — Delete, Reorder, Rotate, Number & Watermark Pages",
  description: "Reorder, rotate, delete PDF pages, add page numbers, and stamp custom diagonal watermarks 100% locally in your browser with zero file uploads.",
  alternates: { canonical: "/tools/organize-pdf" },
  keywords: ["delete pdf pages free", "reorder pdf pages online", "rotate pdf pages", "add watermark to pdf free", "add page numbers to pdf"],
  openGraph: {
    title: "Organize PDF Online — Delete, Reorder, Rotate, Number & Watermark Pages | PursTech",
    description: "Reorder, rotate, delete PDF pages, add page numbers, and stamp custom diagonal watermarks 100% locally in your browser with zero file uploads.",
    url: "https://www.purstech.com/tools/organize-pdf",
    type: "website",
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Organize PDF Online — Delete, Reorder, Rotate, Number & Watermark Pages",
  url: "https://www.purstech.com/tools/organize-pdf",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  creator: { "@type": "Person", name: "Mahad Ikram", url: "https://www.purstech.com/about" },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
  {
    "@type": "Question",
    "name": "Can I delete, reorder, rotate, and watermark PDF pages in one pass?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Upload any PDF to move pages up or down, rotate individual pages by 90\u00b0, delete unwanted blank pages, optionally stamp page numbers and a diagonal text watermark, and export cleanly in one step."
    }
  },
  {
    "@type": "Question",
    "name": "Does this preserve vector text and links inside my PDF?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Because PursTech uses pdf-lib's native page-tree copy APIs instead of rasterizing pages to images, all vector fonts and sharp graphics stay intact."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <OrganizePdfClient />
    </>
  );
}
