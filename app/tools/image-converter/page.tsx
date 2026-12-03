import type { Metadata } from "next";
import ImageConverterClient from "./client";

export const metadata: Metadata = {
  title: "Free Batch Image Converter — WEBP to JPG, PNG to JPG, JPG to PNG",
  description: "Convert multiple WEBP, PNG, JPG, and BMP images in batch 100% locally in your browser with custom background fill and 1-click ZIP download.",
  alternates: { canonical: "/tools/image-converter" },
  keywords: ["webp to jpg converter", "png to jpg batch", "jpg to png converter", "free image format converter", "convert images online locally"],
  openGraph: {
    title: "Free Batch Image Converter — WEBP to JPG, PNG to JPG, JPG to PNG | PursTech",
    description: "Convert multiple WEBP, PNG, JPG, and BMP images in batch 100% locally in your browser with custom background fill and 1-click ZIP download.",
    url: "https://www.purstech.com/tools/image-converter",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Batch Image Converter — WEBP to JPG, PNG to JPG, JPG to PNG | PursTech",
    description: "Convert multiple WEBP, PNG, JPG, and BMP images in batch 100% locally in your browser with custom background fill and 1-click ZIP download.",
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free Batch Image Converter — WEBP to JPG, PNG to JPG, JPG to PNG",
  url: "https://www.purstech.com/tools/image-converter",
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
    "name": "Which image formats can I convert in batch?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "You can convert WEBP, PNG, JPG/JPEG, BMP, and GIF images into JPG, PNG, or WebP in bulk right inside your browser."
    }
  },
  {
    "@type": "Question",
    "name": "Why do transparent PNGs turn black in other JPG converters?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "JPG does not support alpha transparency, so naive encoders fill transparent pixels with 0 (black). PursTech lets you pick Pure White or any custom background fill color."
    }
  },
  {
    "@type": "Question",
    "name": "Can I download 20 converted images at once?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Whenever you convert 2 or more files, a 'Download All as ZIP' button bundles them locally via JSZip."
    }
  },
  {
    "@type": "Question",
    "name": "Does converting PNG to WebP reduce quality?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "At 90–92% quality, WebP preserves near-identical visual sharpness while cutting file weight by 25–35% for faster web loading."
    }
  },
  {
    "@type": "Question",
    "name": "Is there a file count or file size limit?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No artificial server limits—everything runs locally using your device's browser memory."
    }
  }
],
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use Batch Image Converter Free Online",
  "description": "Convert multiple WEBP, PNG, JPG, and BMP images in batch 100% locally in your browser with custom background fill and 1-click ZIP download.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Drop Multiple Images",
      "text": "Add one or dozens of PNG, JPG, WebP, AVIF, or BMP files at once."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Select Output Format",
      "text": "Pick WebP for Core Web Vitals speed, JPG for universal compatibility, or lossless PNG."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Tune Quality & Background",
      "text": "Adjust compression quality (1–100%) and transparent-to-white matte fill for JPG exports."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Convert & Download Locally",
      "text": "Export every converted image directly from browser Canvas with zero file-size caps."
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
      "name": "Batch Image Converter",
      "item": "https://www.purstech.com/tools/image-converter"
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
      <ImageConverterClient />
    </>
  );
}
