import type { Metadata } from "next";
import DataConverterClient from "./client";

export const metadata: Metadata = {
  title: "Free CSV, JSON, YAML & SQL Converter \u2014 Developer Data Studio",
  description: "Convert CSV to JSON, JSON to CSV, JSON to YAML, and JSON to SQL INSERT statements 100% locally in your browser with instant copy and file export.",
  alternates: { canonical: "/tools/data-converter" },
  keywords: ["csv to json converter", "json to csv online", "json to yaml converter", "json to sql insert generator", "developer data converter"],
  openGraph: {
    title: "Free CSV, JSON, YAML & SQL Converter \u2014 Developer Data Studio | PursTech",
    description: "Convert CSV to JSON, JSON to CSV, JSON to YAML, and JSON to SQL INSERT statements 100% locally in your browser with instant copy and file export.",
    url: "https://www.purstech.com/tools/data-converter",
    type: "website",
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free CSV, JSON, YAML & SQL Converter \u2014 Developer Data Studio",
  url: "https://www.purstech.com/tools/data-converter",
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
    "name": "Which developer data formats can I convert?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Convert CSV to JSON, JSON to CSV, JSON to YAML, and JSON/CSV to SQL INSERT statements instantaneously inside your browser with zero server uploads."
    }
  },
  {
    "@type": "Question",
    "name": "Does it handle quoted CSV cells with commas inside?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Our RFC-4180 aware parser respects double-quoted CSV fields containing commas and automatically escapes single quotes when generating SQL INSERT rows."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <DataConverterClient />
    </>
  );
}
