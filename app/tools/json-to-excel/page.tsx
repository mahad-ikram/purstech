import type { Metadata } from "next";
import JsonToExcelClient from "./client";

export const metadata: Metadata = {
  title: "Free JSON to Excel & CSV Converter — Flatten Nested JSON",
  description:
    "Convert JSON arrays and nested objects into Excel (.xls) and CSV spreadsheets 100% locally in your browser. Instant table preview, zero uploads, no login.",
  alternates: { canonical: "/tools/json-to-excel" },
  keywords: [
    "json to excel converter", "json to excel online free", "json to csv",
    "flatten nested json to excel", "export json to spreadsheet",
    "json to xls converter", "private json to excel",
  ],
  openGraph: {
    type: "website",
    url: "https://www.purstech.com/tools/json-to-excel",
    siteName: "PursTech",
    title: "Free JSON to Excel & CSV Converter — Flatten Nested JSON",
    description: "Flatten nested JSON payloads into clean Excel and CSV spreadsheets locally in browser RAM with live table preview and zero server uploads.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "JSON to Excel Converter — PursTech" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free JSON to Excel & CSV Converter — Flatten Nested JSON",
    description: "Convert nested JSON to Excel & CSV 100% locally in your browser. Zero uploads, no login.",
    images: ["/og-image.png"],
    creator: "@purstech",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
};

const APP_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web Browser",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  name: "JSON to Excel & CSV Converter",
  url: "https://www.purstech.com/tools/json-to-excel",
  description: "Free browser-local JSON to Excel (.xls) and CSV converter with recursive nested object flattening and live spreadsheet table preview.",
  inLanguage: "en-US",
  isAccessibleForFree: true,
  publisher: {
    "@type": "Organization",
    "@id": "https://www.purstech.com/#organization",
    name: "PursTech",
    logo: { "@type": "ImageObject", url: "https://www.purstech.com/og-image.png" },
  },
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://www.purstech.com" },
    { "@type": "ListItem", position: 2, name: "All Tools", item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "JSON to Excel Converter", item: "https://www.purstech.com/tools/json-to-excel" },
  ],
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How does nested JSON flattening work?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Nested objects are automatically flattened into dot-notation spreadsheet columns (for example, location.city and metrics.score) so every key becomes a clean column in Excel or Google Sheets."
      }
    },
    {
      "@type": "Question",
      "name": "Does the exported Excel file open in Microsoft Excel and Google Sheets?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Yes. We generate a standards-compliant Excel SpreadsheetML (.xls) workbook with typed numeric/string cells and bold headers, plus an RFC 4180 UTF-8 CSV option."
      }
    },
    {
      "@type": "Question",
      "name": "Is my JSON data uploaded to any server?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Never. All JSON parsing, flattening, table rendering, and Excel/CSV file generation happen 100% locally in your browser RAM."
      }
    }
  ]
};

export default function JsonToExcelPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_SCHEMA).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_SCHEMA).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA).replace(/</g, "\\u003c") }} />
      <JsonToExcelClient />
    </>
  );
}
