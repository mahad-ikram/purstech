import type { Metadata } from "next";
import WifiQrClient from "./client";

export const metadata: Metadata = {
  title: "Free WiFi QR Code Generator — Printable Guest WiFi Card",
  description:
    "Generate scannable WPA/WPA2/WPA3 WiFi QR codes and printable guest WiFi cards 100% locally in your browser. Download PNG or SVG free—no login, no uploads.",
  alternates: { canonical: "/tools/wifi-qr-generator" },
  keywords: [
    "wifi qr code", "wifi qr code generator", "qr code wi fi",
    "guest wifi qr card", "create wifi qr code free", "wpa2 wifi qr code",
    "printable wifi qr code", "wifi qr code svg png",
  ],
  openGraph: {
    type: "website",
    url: "https://www.purstech.com/tools/wifi-qr-generator",
    siteName: "PursTech",
    title: "Free WiFi QR Code Generator — Printable Guest WiFi Card",
    description: "Create scannable WiFi QR codes (WPA/WPA2/WPA3, WEP, Open) and printable guest cards locally in your browser. Free PNG & SVG download.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "WiFi QR Code Generator — PursTech" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free WiFi QR Code Generator — Printable Guest WiFi Card",
    description: "Instant WiFi QR code generator with printable guest card, PNG & SVG export. 100% private, no login.",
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
  name: "WiFi QR Code Generator",
  url: "https://www.purstech.com/tools/wifi-qr-generator",
  description: "Free browser-local WiFi QR code generator supporting WPA/WPA2/WPA3, WEP, open networks, hidden SSIDs, printable guest WiFi cards, and PNG/SVG download.",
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
    { "@type": "ListItem", position: 3, name: "WiFi QR Code Generator", item: "https://www.purstech.com/tools/wifi-qr-generator" },
  ],
};

export default function WifiQrGeneratorPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_SCHEMA) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_SCHEMA) }} />
      <WifiQrClient />
    </>
  );
}
