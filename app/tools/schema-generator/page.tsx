import type { Metadata } from "next";
import SchemaGeneratorClient from "./client";

export const metadata: Metadata = {
  title: "Free Schema.org JSON-LD Generator \u2014 Article, FAQ, Product & LocalBusiness",
  description: "Generate valid Google Rich Results Schema.org JSON-LD markup for Articles, FAQPages, Products, Local Businesses, and Software Applications in seconds.",
  alternates: { canonical: "/tools/schema-generator" },
  keywords: ["schema markup generator", "json ld generator free", "faq schema generator", "product schema json ld", "google rich snippets builder"],
  openGraph: {
    title: "Free Schema.org JSON-LD Generator \u2014 Article, FAQ, Product & LocalBusiness | PursTech",
    description: "Generate valid Google Rich Results Schema.org JSON-LD markup for Articles, FAQPages, Products, Local Businesses, and Software Applications in seconds.",
    url: "https://www.purstech.com/tools/schema-generator",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Schema.org JSON-LD Generator \u2014 Article, FAQ, Product & LocalBusiness | PursTech",
    description: "Generate valid Google Rich Results Schema.org JSON-LD markup for Articles, FAQPages, Products, Local Businesses, and Software Applications in seconds.",
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free Schema.org JSON-LD Generator \u2014 Article, FAQ, Product & LocalBusiness",
  url: "https://www.purstech.com/tools/schema-generator",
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
    "name": "Which Google Rich Results schemas can I generate here?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "You can build valid JSON-LD for Article, FAQPage, Product, LocalBusiness, and SoftwareApplication schemas with 1-click copy."
    }
  },
  {
    "@type": "Question",
    "name": "Where should I place the generated JSON-LD script?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Paste the <script type='application/ld+json'> block inside your HTML <head> or Next.js Server Component so crawlers read it on initial HTML fetch."
    }
  },
  {
    "@type": "Question",
    "name": "Can a single page include more than one JSON-LD schema?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Combining SoftwareApplication + FAQPage (for tools) or Article + FAQPage (for blogs) is standard best practice as long as all marked-up text is visible to users."
    }
  },
  {
    "@type": "Question",
    "name": "Does JSON-LD help with Google AI Overviews and GEO?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Structured entities, authorship, pricing, and FAQ pairs make it much easier for AI search engines to extract and cite your site accurately."
    }
  },
  {
    "@type": "Question",
    "name": "How do I test my schema after deploying?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Paste your live URL or generated snippet into Google's Rich Results Test or Schema.org Validator to confirm zero errors."
    }
  }
],
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use Schema.org JSON-LD Generator Free Online",
  "description": "Generate valid Google Rich Results Schema.org JSON-LD markup for Articles, FAQPages, Products, Local Businesses, and Software Applications in seconds.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Select Schema Type",
      "text": "Choose Article, FAQPage, Product, LocalBusiness, Organization, or SoftwareApplication."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Fill Required Rich-Result Fields",
      "text": "Enter titles, URLs, prices, ratings, or Q&A pairs with live syntax validation."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Inspect Live JSON-LD Output",
      "text": "Verify clean Schema.org @context and @type structure ready for Google Rich Results Test."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Copy & Embed Script Tag",
      "text": "Paste the generated JSON-LD script block into your page head or Next.js layout."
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
      "name": "Schema.org JSON-LD Generator",
      "item": "https://www.purstech.com/tools/schema-generator"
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
      <SchemaGeneratorClient />
    </>
  );
}
