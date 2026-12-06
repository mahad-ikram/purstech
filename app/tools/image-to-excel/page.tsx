import type { Metadata } from "next";
import ImageToExcelClient from "./client";

export const metadata: Metadata = {
  title: "Free Image to Excel Converter (PNG/JPG OCR to .xls & CSV)",
  description:
    "Convert PNG, JPG, and screenshot tables into editable Excel (.xls) and CSV spreadsheets 100% locally using browser OCR. Zero uploads, no watermark, no login.",
  alternates: { canonical: "/tools/image-to-excel" },
  keywords: [
    "image to excel converter", "png to excel", "pic to excel converter",
    "jpg to excel online free", "screenshot table to excel",
    "image to xls converter", "ocr table extractor free", "convert image to csv",
  ],
  openGraph: {
    type: "website",
    url: "https://www.purstech.com/tools/image-to-excel",
    siteName: "PursTech",
    title: "Free Image to Excel Converter — Local OCR Table Extractor",
    description: "Extract tables from PNG, JPG, and WebP screenshots into editable Excel (.xls), CSV, and Google Sheets 100% locally in your browser.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Image to Excel Converter — PursTech" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Image to Excel Converter — Local OCR Table Extractor",
    description: "Convert PNG/JPG tables into editable Excel & CSV locally in your browser with Tesseract.js WASM OCR. Zero uploads.",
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
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Web Browser",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  name: "Image to Excel Converter (OCR Table Extractor)",
  url: "https://www.purstech.com/tools/image-to-excel",
  description: "Free browser-local OCR tool that extracts tables from PNG, JPG, and WebP images into editable Excel (.xls), CSV, and Google Sheets TSV spreadsheets with zero server uploads.",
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
    { "@type": "ListItem", position: 3, name: "Image to Excel Converter", item: "https://www.purstech.com/tools/image-to-excel" },
  ],
};

export default function ImageToExcelPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_SCHEMA) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_SCHEMA) }} />
      <ImageToExcelClient />
    </>
  );
}
