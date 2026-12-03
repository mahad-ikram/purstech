import type { Metadata } from "next";
import CompressToKbClient from "./client";

export const metadata: Metadata = {
  title: "Compress Image to Exact KB — 20KB, 50KB, 100KB, 200KB Online Free",
  description: "Shrink any JPG, PNG, or WebP photo to an exact target file size (20KB, 50KB, 100KB, or custom KB) using automated binary-search compression 100% inside your browser.",
  alternates: { canonical: "/tools/compress-image-to-kb" },
  keywords: ["compress image to 50kb", "resize image to 20kb", "compress image to 100kb", "exact kb image compressor", "passport photo 50kb"],
  openGraph: {
    title: "Compress Image to Exact KB — 20KB, 50KB, 100KB, 200KB Online Free | PursTech",
    description: "Shrink any JPG, PNG, or WebP photo to an exact target file size (20KB, 50KB, 100KB, or custom KB) using automated binary-search compression 100% inside your browser.",
    url: "https://www.purstech.com/tools/compress-image-to-kb",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Compress Image to Exact KB — 20KB, 50KB, 100KB, 200KB Online Free | PursTech",
    description: "Shrink any JPG, PNG, or WebP photo to an exact target file size (20KB, 50KB, 100KB, or custom KB) using automated binary-search compression 100% inside your browser.",
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Compress Image to Exact KB — 20KB, 50KB, 100KB, 200KB Online Free",
  url: "https://www.purstech.com/tools/compress-image-to-kb",
  applicationCategory: "MultimediaApplication",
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
    "name": "How does PursTech hit an exact 20KB, 50KB, or 100KB target?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Our browser engine runs an 8-step binary search over JPEG/WebP quality curves (and only scales dimensions when required) to land right beneath your exact KB limit at peak sharpness."
    }
  },
  {
    "@type": "Question",
    "name": "Should I pick JPG or WebP for university and visa portals?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Always pick JPG for government, exam, and scholarship portals since older validators often reject WebP. Use WebP for websites and blogs."
    }
  },
  {
    "@type": "Question",
    "name": "Does exact-KB compression strip hidden EXIF GPS metadata?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Re-encoding through the browser Canvas automatically strips camera EXIF, GPS location, and oversized ICC profiles."
    }
  },
  {
    "@type": "Question",
    "name": "Can I compress a scanned handwritten signature to under 20KB?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Select the 20 KB preset (or type 15 KB) and upload your tightly cropped signature photo for crisp, portal-ready output."
    }
  },
  {
    "@type": "Question",
    "name": "Are my ID cards or photos uploaded to any cloud server?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No. Every compression pass runs 100% locally inside your browser with zero file uploads."
    }
  }
],
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use Compress Image to Exact KB Free Online",
  "description": "Shrink any JPG, PNG, or WebP photo to an exact target file size (20KB, 50KB, 100KB, or custom KB) using automated binary-search compression 100% inside your browser.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Upload Your Photo",
      "text": "Drop any JPG, PNG, or WebP image into the browser-based compressor."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Pick Exact KB Target",
      "text": "Choose a 1-click preset (20 KB, 50 KB, 100 KB, 200 KB, 500 KB) or type any custom KB limit."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Run Binary-Search Compression",
      "text": "The engine automatically finds the highest visual quality that stays strictly under your KB cap."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Download Portal-Ready File",
      "text": "Save your verified JPG/WebP ready for government, university, or visa upload forms."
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
      "name": "Compress Image to Exact KB",
      "item": "https://www.purstech.com/tools/compress-image-to-kb"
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
      <CompressToKbClient />
    </>
  );
}
