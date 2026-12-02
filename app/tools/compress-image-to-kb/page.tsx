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
      "text": "Instead of guessing a random quality percentage, our engine runs an automated binary search over JPEG/WebP compression levels (and gently scales dimensions only if needed) to land right under your exact KB ceiling with maximum sharpness."
    }
  },
  {
    "@type": "Question",
    "name": "Why do visa, passport, and scholarship portals require 20KB or 50KB photos?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Online exam, HEC, government ID, and visa portals enforce strict 20KB\u2013100KB limits to reduce database storage. Our binary-search encoder preserves facial clarity and signature legibility while guaranteeing portal acceptance."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <CompressToKbClient />
    </>
  );
}
