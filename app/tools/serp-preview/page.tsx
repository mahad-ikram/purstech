import type { Metadata } from "next";
import SerpPreviewClient from "./client";

export const metadata: Metadata = {
  title: "Google SERP Snippet & Pixel Previewer",
  description: "Simulate how your title tag, meta description, and breadcrumb URL appear on Google Desktop and Mobile search results with real-time pixel width meters.",
  alternates: { canonical: "/tools/serp-preview" },
  keywords: ["google serp preview tool", "serp snippet simulator", "title tag pixel width checker", "meta description preview 2026"],
  openGraph: {
    title: "Google SERP Snippet & Pixel Width Previewer (Desktop & Mobile 2026) | PursTech",
    description: "Simulate how your title tag, meta description, and breadcrumb URL appear on Google Desktop and Mobile search results with real-time pixel width meters.",
    url: "https://www.purstech.com/tools/serp-preview",
    type: "website",
    images: [{ url: "https://www.purstech.com/og-image.png", width: 1200, height: 630, alt: "Google SERP Snippet & Pixel Previewer — PursTech" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Google SERP Snippet & Pixel Width Previewer (Desktop & Mobile 2026) | PursTech",
    description: "Simulate how your title tag, meta description, and breadcrumb URL appear on Google Desktop and Mobile search results with real-time pixel width meters.",
    images: ["https://www.purstech.com/og-image.png"],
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
      "text": "Google renders desktop titles in proportional 20px Arial up to ~580–600px wide, so wide letters like W and M take far more horizontal space than i or l."
    }
  },
  {
    "@type": "Question",
    "name": "What is the ideal meta description length for 2026–2027?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Aim for 140–155 characters (under 920px on desktop) and place your core hook inside the first 120 characters for mobile searchers."
    }
  },
  {
    "@type": "Question",
    "name": "Why does Google sometimes rewrite my title tag anyway?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Google rewrites titles when they are overly long, keyword-stuffed, missing the page H1 topic, or mismatched with the user's query intent."
    }
  },
  {
    "@type": "Question",
    "name": "Should I include the year (2026 or 2027) in my SEO title?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes for comparison guides, benchmarks, and software roundups where searchers specifically want up-to-date recommendations."
    }
  },
  {
    "@type": "Question",
    "name": "How do I pair SERP optimization with Schema markup?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "After perfecting your title and meta description here, generate Article or FAQPage JSON-LD in PursTech Schema.org Builder to strengthen rich snippet eligibility."
    }
  }
],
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
      "name": "Google SERP & Snippet Previewer",
      "item": "https://www.purstech.com/tools/serp-preview"
    }
  ]
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <SerpPreviewClient />
    </>
  );
}
