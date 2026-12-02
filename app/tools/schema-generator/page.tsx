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
    "name": "Which Google Rich Results schemas can I build here?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Generate clean, Google-compliant JSON-LD for Article, FAQPage, Product, LocalBusiness, HowTo, and SoftwareApplication schemas with 1-click copy."
    }
  },
  {
    "@type": "Question",
    "name": "Where do I paste the generated JSON-LD script on my site?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Paste the <script type=\"application/ld+json\"> block inside your HTML <head> or Next.js page component, then validate it with Google's Rich Results Test."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <SchemaGeneratorClient />
    </>
  );
}
