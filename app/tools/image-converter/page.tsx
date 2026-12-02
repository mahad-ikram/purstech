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
      "text": "You can convert PNG, JPG/JPEG, WebP, GIF, BMP, and SVG files into JPG, PNG, or WebP in bulk right inside your browser, and download all results in one ZIP archive."
    }
  },
  {
    "@type": "Question",
    "name": "What happens to transparent PNG backgrounds when converting to JPG?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Because JPG does not support transparency, PursTech lets you pick a clean background matte color (Pure White, Black, or Custom) instead of turning transparent areas ugly black."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <ImageConverterClient />
    </>
  );
}
