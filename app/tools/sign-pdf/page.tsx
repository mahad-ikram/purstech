import type { Metadata } from "next";
import SignPdfClient from "./client";

export const metadata: Metadata = {
  title: "Free Online PDF Signer — Draw, Type or Upload Signature",
  description: "Sign any PDF document 100% locally in your browser. Draw a handwritten signature, type in cursive, or upload a PNG stamp with date stamping and zero server uploads.",
  alternates: { canonical: "/tools/sign-pdf" },
  keywords: ["sign pdf online free", "add signature to pdf", "electronic signature pdf", "pdf signer no watermark", "draw signature on pdf"],
  openGraph: {
    title: "Free Online PDF Signer — Draw, Type or Upload Signature (No Watermark) | PursTech",
    description: "Sign any PDF document 100% locally in your browser. Draw a handwritten signature, type in cursive, or upload a PNG stamp with date stamping and zero server uploads.",
    url: "https://www.purstech.com/tools/sign-pdf",
    type: "website",
    images: [{ url: "https://www.purstech.com/og-image.png", width: 1200, height: 630, alt: "Free Online PDF Signer — Draw, Type or Upload Signature — PursTech" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Online PDF Signer — Draw, Type or Upload Signature (No Watermark) | PursTech",
    description: "Sign any PDF document 100% locally in your browser. Draw a handwritten signature, type in cursive, or upload a PNG stamp with date stamping and zero server uploads.",
    images: ["https://www.purstech.com/og-image.png"],
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free Online PDF Signer — Draw, Type or Upload Signature (No Watermark)",
  url: "https://www.purstech.com/tools/sign-pdf",
  applicationCategory: "BusinessApplication",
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
    "name": "Is signing a PDF on PursTech 100% private and secure?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Both your PDF document and your signature image stay completely inside your local browser memory via pdf-lib—nothing is ever uploaded to a remote server."
    }
  },
  {
    "@type": "Question",
    "name": "Are browser-signed PDFs legally binding for contracts and NDAs?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Under the US ESIGN Act, UETA, and EU eIDAS standard electronic signature rules, drawn or typed signatures applied with intent to sign are legally valid for everyday business contracts, NDAs, and freelance agreements."
    }
  },
  {
    "@type": "Question",
    "name": "Can I draw, type in cursive, or upload a transparent PNG signature?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Switch between Draw (with 4 ink colors and stroke thickness), Type (4 calligraphic styles), and Upload PNG modes in one click."
    }
  },
  {
    "@type": "Question",
    "name": "Does PursTech add a watermark or limit how many PDFs I can sign?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No. Exports are 100% watermark-free with unlimited daily uses and zero account registration."
    }
  },
  {
    "@type": "Question",
    "name": "Can I sign a specific page and add today's date automatically?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Choose any page number from 1 to N, snap to Bottom-Left/Center/Right or drag the X/Y sliders, and toggle the automatic ISO date stamp."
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
      "name": "Sign PDF Online",
      "item": "https://www.purstech.com/tools/sign-pdf"
    }
  ]
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <SignPdfClient />
    </>
  );
}
