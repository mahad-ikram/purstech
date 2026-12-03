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
  twitter: {
    card: "summary_large_image",
    title: "Organize PDF Online — Delete, Reorder, Rotate, Number & Watermark Pages | PursTech",
    description: "Reorder, rotate, delete PDF pages, add page numbers, and stamp custom diagonal watermarks 100% locally in your browser with zero file uploads.",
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
      "text": "Yes. Upload your PDF once to reorder pages, rotate sideways pages by 90°, remove unwanted pages, stamp page numbers, and add a diagonal text watermark in a single export."
    }
  },
  {
    "@type": "Question",
    "name": "Does organizing or rotating a PDF reduce text quality?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No. PursTech uses pdf-lib's native page-tree copy APIs instead of rasterizing pages, preserving 100% of vector fonts and graphics."
    }
  },
  {
    "@type": "Question",
    "name": "Can I reverse the page order of a backwards scanned PDF?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Click the 'Reverse Order' button once to flip the entire document from last page to first."
    }
  },
  {
    "@type": "Question",
    "name": "Are my PDFs uploaded to a server when watermarking?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Never. All page operations execute locally in your browser with zero server uploads."
    }
  },
  {
    "@type": "Question",
    "name": "Why won't my password-protected PDF open?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Encrypted PDFs require decryption before modifying page trees; unlock the PDF first, then drop the unlocked copy here."
    }
  }
],
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use Organize & Watermark PDF Free Online",
  "description": "Reorder, rotate, delete PDF pages, add page numbers, and stamp custom diagonal watermarks 100% locally in your browser with zero file uploads.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Load Your PDF",
      "text": "Open any multi-page PDF locally in your browser with instant page thumbnail previews."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Reorder, Rotate, or Delete Pages",
      "text": "Move pages up/down, rotate sideways scans 90°/180°, or remove blank pages."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Optional Text Watermark",
      "text": "Stamp custom diagonal text (e.g., CONFIDENTIAL or DRAFT) with adjustable opacity."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Export Clean PDF",
      "text": "Rebuild and download your reorganized PDF in seconds with zero watermarks or uploads."
    }
  ]
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    {
      "@type": "ListItem",
      "position": 1,
      "name": "Home",
      "item": "https://www.purstech.com"
    },
    {
      "@type": "ListItem",
      "position": 2,
      "name": "Free Online Tools",
      "item": "https://www.purstech.com/tools"
    },
    {
      "@type": "ListItem",
      "position": 3,
      "name": "Organize & Watermark PDF",
      "item": "https://www.purstech.com/tools/organize-pdf"
    }
  ]
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <OrganizePdfClient />
    </>
  );
}
