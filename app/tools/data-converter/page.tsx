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
  twitter: {
    card: "summary_large_image",
    title: "Free CSV, JSON, YAML & SQL Converter \u2014 Developer Data Studio | PursTech",
    description: "Convert CSV to JSON, JSON to CSV, JSON to YAML, and JSON to SQL INSERT statements 100% locally in your browser with instant copy and file export.",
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
    "name": "Which developer data formats can I convert here?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Convert CSV to JSON, JSON to CSV, JSON/CSV to YAML, and JSON/CSV to SQL INSERT statements instantly inside your browser."
    }
  },
  {
    "@type": "Question",
    "name": "Does the CSV parser handle commas inside quoted text fields?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Our RFC-4180 aware parser tracks quoted strings so fields like 'Karachi, Pakistan' stay intact inside a single cell."
    }
  },
  {
    "@type": "Question",
    "name": "How does the SQL INSERT generator handle single quotes and NULL values?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Strings are wrapped in single quotes with internal quotes escaped as '', while numeric, boolean, and null values serialize natively for PostgreSQL, MySQL, and SQLite."
    }
  },
  {
    "@type": "Question",
    "name": "Are my CSV or JSON datasets uploaded to a server?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Never. All parsing and conversion run 100% client-side in your browser memory."
    }
  },
  {
    "@type": "Question",
    "name": "Can I convert CSV directly to SQL INSERT or YAML in one step?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Paste CSV into the input box and switch directly to YAML or SQL INSERT mode—the converter parses CSV automatically."
    }
  }
],
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use CSV / JSON / YAML / SQL Studio Free Online",
  "description": "Convert CSV to JSON, JSON to CSV, JSON to YAML, and JSON to SQL INSERT statements 100% locally in your browser with instant copy and file export.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Paste or Upload Structured Data",
      "text": "Input CSV tables, JSON arrays, YAML configs, or SQL INSERT rows."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Choose Target Format",
      "text": "Convert cleanly between CSV, JSON, YAML, and SQL INSERT statements in one click."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Preview & Validate Output",
      "text": "Inspect automatically typed strings, numbers, booleans, and escaped quotes."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Copy or Download File",
      "text": "Export clean developer-ready files locally in your browser with zero upload limits."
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
      "name": "CSV / JSON / YAML / SQL Studio",
      "item": "https://www.purstech.com/tools/data-converter"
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
      <DataConverterClient />
    </>
  );
}
