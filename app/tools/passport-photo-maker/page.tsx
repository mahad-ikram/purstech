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
  twitter: {
    card: "summary_large_image",
    title: "Free AI Passport Size Photo Maker — 2×2 in, 35×45 mm & 4×6 Print Sheet | PursTech",
    description: "Create official 300 DPI passport and visa photos locally in your browser. Includes US 2×2 in, UK/EU/Schengen/India/Pakistan 35×45 mm presets, AI background removal, and 4×6 printable sheets.",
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
      "text": "PursTech includes official 300 DPI presets for US Passport (2×2 in / 600×600px), UK/EU/Schengen/Pakistan/India (35×45 mm / 413×531px), Canada (50×70 mm), and China (33×48 mm)."
    }
  },
  {
    "@type": "Question",
    "name": "How do I print multiple passport photos on one 4×6 sheet?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Click 'Download 4×6 Print Sheet' to export a 1800×1200px (300 DPI) JPEG with crisp cut guides that costs under $0.40 at any photo kiosk."
    }
  },
  {
    "@type": "Question",
    "name": "How do I turn a bedroom background into pure white?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Strip the background locally in our 9-Model AI Background Remover (using MODNet or BiRefNet v2), then drop the transparent PNG into Passport Photo Maker and select Pure White."
    }
  },
  {
    "@type": "Question",
    "name": "Are my biometric portrait photos uploaded to your servers?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Never. All cropping, brightness adjustments, and 4×6 sheet tiling execute 100% locally on your device's HTML5 Canvas."
    }
  },
  {
    "@type": "Question",
    "name": "What if my visa portal rejects files over 50KB or 100KB?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Pass your exported 300 DPI passport JPEG through PursTech Compress Image to Exact KB to hit the exact portal byte ceiling with maximum sharpness."
    }
  }
],
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use Passport Photo Maker Free Online",
  "description": "Create official 300 DPI passport and visa photos locally in your browser. Includes US 2×2 in, UK/EU/Schengen/India/Pakistan 35×45 mm presets, AI background removal, and 4×6 printable sheets.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Choose Country Standard",
      "text": "Select US 2×2 in, UK/EU/Schengen 35×45mm, India, Canada, or custom visa dimensions."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Upload & Align Portrait",
      "text": "Drop a front-facing portrait and align eyes/crown inside the biometric head-height guides."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Set Compliant Background",
      "text": "Keep clean white or light-gray studio tones with exact 300 DPI print resolution."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Download Single or 4×6 Print Sheet",
      "text": "Export either a digital visa JPG or a ready-to-print 4×6-inch multi-photo sheet."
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
      "name": "Passport Photo Maker",
      "item": "https://www.purstech.com/tools/passport-photo-maker"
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
      <PassportPhotoClient />
    </>
  );
}
