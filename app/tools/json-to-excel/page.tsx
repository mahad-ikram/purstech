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
  "@type": "SoftwareApplication",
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

export default function JsonToExcelPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_SCHEMA) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_SCHEMA) }} />
      <JsonToExcelClient />
    </>
  );
}
