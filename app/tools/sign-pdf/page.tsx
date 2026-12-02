import type { Metadata } from "next";
import SignPdfClient from "./client";

export const metadata: Metadata = {
  title: "Free Online PDF Signer — Draw, Type or Upload Signature (No Watermark)",
  description: "Sign any PDF document 100% locally in your browser. Draw a handwritten signature, type in cursive, or upload a PNG stamp with date stamping and zero server uploads.",
  alternates: { canonical: "/tools/sign-pdf" },
  keywords: ["sign pdf online free", "add signature to pdf", "electronic signature pdf", "pdf signer no watermark", "draw signature on pdf"],
  openGraph: {
    title: "Free Online PDF Signer — Draw, Type or Upload Signature (No Watermark) | PursTech",
    description: "Sign any PDF document 100% locally in your browser. Draw a handwritten signature, type in cursive, or upload a PNG stamp with date stamping and zero server uploads.",
    url: "https://www.purstech.com/tools/sign-pdf",
    type: "website",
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
    "name": "Is signing a PDF on PursTech private and secure?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Your PDF document and signature PNG are processed 100% locally inside your browser using pdf-lib. Neither your contract nor your signature is ever uploaded to a server."
    }
  },
  {
    "@type": "Question",
    "name": "Can I draw, type, or upload my own signature?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. You can draw a smooth handwritten signature with mouse or touch, type your name in four calligraphic styles, or upload a transparent PNG scan of your wet-ink signature."
    }
  },
  {
    "@type": "Question",
    "name": "Does PursTech add any watermark to signed PDFs?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No. Signed PDFs are exported completely clean with zero watermarks, zero sign-up walls, and unlimited daily uses."
    }
  },
  {
    "@type": "Question",
    "name": "Can I choose which page and exact corner to place the signature?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Choose any page number (or the last page automatically), pick quick presets like Bottom-Right or Bottom-Left, fine-tune X/Y coordinates and scale, and optionally stamp today's date below your signature."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <SignPdfClient />
    </>
  );
}
