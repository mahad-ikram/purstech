import type { Metadata } from "next";
import PassportPhotoClient from "./client";

export const metadata: Metadata = {
  title: "Free AI Passport Size Photo Maker — 2×2 in, 35×45 mm & 4×6 Print Sheet",
  description: "Create official 300 DPI passport and visa photos locally in your browser. Includes US 2×2 in, UK/EU/Schengen/India/Pakistan 35×45 mm presets, AI background removal, and 4×6 printable sheets.",
  alternates: { canonical: "/tools/passport-photo-maker" },
  keywords: ["passport size photo maker free", "2x2 passport photo online", "35x45 mm photo maker", "passport photo 4x6 print sheet", "visa photo background white"],
  openGraph: {
    title: "Free AI Passport Size Photo Maker — 2×2 in, 35×45 mm & 4×6 Print Sheet | PursTech",
    description: "Create official 300 DPI passport and visa photos locally in your browser. Includes US 2×2 in, UK/EU/Schengen/India/Pakistan 35×45 mm presets, AI background removal, and 4×6 printable sheets.",
    url: "https://www.purstech.com/tools/passport-photo-maker",
    type: "website",
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free AI Passport Size Photo Maker — 2×2 in, 35×45 mm & 4×6 Print Sheet",
  url: "https://www.purstech.com/tools/passport-photo-maker",
  applicationCategory: "MultimediaApplication",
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
    "name": "Which passport and visa photo sizes are supported?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "PursTech includes official 300 DPI presets for US Passport (2\u00d72 in / 600\u00d7600px), UK/EU/Schengen/Pakistan/India (35\u00d745 mm), Canada (50\u00d770 mm), and China (33\u00d748 mm)."
    }
  },
  {
    "@type": "Question",
    "name": "Can I replace the background with pure white or light blue automatically?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Click 'Remove Background (AI)' to run PursTech's in-browser ONNX portrait matting model, then switch between Pure White, Off-White, Light Blue, or Passport Gray instantly."
    }
  },
  {
    "@type": "Question",
    "name": "How do I print multiple passport photos on one 4\u00d76 sheet?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Click 'Download 4\u00d76 Print Sheet (6 Photos)' to export a print-ready 1800\u00d71200px (300 DPI) JPEG sheet with subtle cut guides that costs pennies to print at any photo kiosk."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <PassportPhotoClient />
    </>
  );
}
