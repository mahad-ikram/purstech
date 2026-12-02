import type { Metadata } from "next";
import SerpPreviewClient from "./client";

export const metadata: Metadata = {
  title: "Google SERP Snippet & Pixel Width Previewer (Desktop & Mobile 2026)",
  description: "Simulate how your title tag, meta description, and breadcrumb URL appear on Google Desktop and Mobile search results with real-time pixel width meters.",
  alternates: { canonical: "/tools/serp-preview" },
  keywords: ["google serp preview tool", "serp snippet simulator", "title tag pixel width checker", "meta description preview 2026"],
  openGraph: {
    title: "Google SERP Snippet & Pixel Width Previewer (Desktop & Mobile 2026) | PursTech",
    description: "Simulate how your title tag, meta description, and breadcrumb URL appear on Google Desktop and Mobile search results with real-time pixel width meters.",
    url: "https://www.purstech.com/tools/serp-preview",
    type: "website",
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Google SERP Snippet & Pixel Width Previewer (Desktop & Mobile 2026)",
  url: "https://www.purstech.com/tools/serp-preview",
  applicationCategory: "DeveloperApplication",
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
    "name": "Why does Google truncate titles by pixels instead of character count?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Google renders desktop SERP titles in 20px Arial up to ~580\u2013600 pixels wide. Wide letters like W and M consume more pixels than i or l, so measuring actual pixel width prevents ugly '...' truncation."
    }
  },
  {
    "@type": "Question",
    "name": "What is the ideal meta description length for 2026\u20132027?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Aim for 140\u2013155 characters (under ~920px on desktop) with your primary answer and call-to-action in the first 120 characters so mobile searchers see the hook immediately."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <SerpPreviewClient />
    </>
  );
}
