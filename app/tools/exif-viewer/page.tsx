import type { Metadata } from "next";
import ExifViewerClient from "./client";

export const metadata: Metadata = {
  title: "Free EXIF & GPS Metadata Viewer + 1-Click Photo Scrubber (100% Local)",
  description: "Inspect hidden EXIF camera make, model, ISO, aperture, focal length, exact GPS map coordinates, and C2PA AI flags\u2014and scrub all metadata in 1 click 100% locally in your browser.",
  alternates: { canonical: "/tools/exif-viewer" },
  keywords: ["exif viewer gps map free", "check photo metadata online locally", "remove exif gps data 1 click", "jimpl alternative private"],
  openGraph: {
    title: "Free EXIF & GPS Metadata Viewer + 1-Click Photo Scrubber (100% Local) | PursTech",
    description: "Inspect hidden EXIF camera make, model, ISO, aperture, focal length, exact GPS map coordinates, and C2PA AI flags\u2014and scrub all metadata in 1 click 100% locally in your browser.",
    url: "https://www.purstech.com/tools/exif-viewer",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free EXIF & GPS Metadata Viewer + 1-Click Photo Scrubber (100% Local)",
  url: "https://www.purstech.com/tools/exif-viewer",
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  creator: { "@type": "Person", name: "Mahad Ikram", url: "https://www.purstech.com/about" },
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use EXIF, Camera & GPS Metadata Viewer on PursTech",
  "description": "Inspect hidden EXIF camera make, model, ISO, aperture, focal length, exact GPS map coordinates, and C2PA AI flags—and scrub all metadata in 1 click 100% locally in your browser.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Drop Any Photo Locally",
      "text": "No 50MB server cap like cloud tools—parsed directly in browser memory via DataView."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Read Camera, ISO & GPS",
      "text": "Inspect Make, Model, Software, ISO, Aperture, Focal Length, and exact GPS coordinates."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Check Map & AI Flags",
      "text": "Open detected GPS coordinates on OpenStreetMap and inspect XMP / C2PA AI credentials."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Scrub EXIF in 1 Click",
      "text": "Download a spotless metadata-free JPG right here or export the forensic JSON report."
    }
  ]
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
  {
    "@type": "Question",
    "name": "How is PursTech EXIF Viewer better than Jimpl or cloud EXIF tools?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Cloud tools upload your private photos to remote servers and cap files at 50 MB. PursTech parses raw binary JPEG APP1, ExifIFD (ISO, F-Number, Focal Length), and GPS IFD coordinates 100% locally in your browser with zero file-size limit."
    }
  },
  {
    "@type": "Question",
    "name": "Can this tool extract exact GPS latitude and longitude from smartphone photos?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. If a photo contains an EXIF GPS IFD block, PursTech converts the binary Degrees/Minutes/Seconds rational values into exact decimal coordinates with a 1-click OpenStreetMap location link."
    }
  },
  {
    "@type": "Question",
    "name": "Can I strip all EXIF and GPS metadata right on this page?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Click 'Download Metadata-Free Clean JPG' to re-encode the pixel buffer locally without EXIF, GPS, or ICC bloat—or open our SynthID & C2PA Remover for invisible AI watermarks."
    }
  },
  {
    "@type": "Question",
    "name": "Why do downloaded WhatsApp or Instagram images show no camera or GPS data?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Most social networks strip EXIF headers when compressing uploads, whereas original files sent by email, cloud links, or WhatsApp 'Document' mode preserve full GPS location data."
    }
  },
  {
    "@type": "Question",
    "name": "Can I export the detected EXIF fields as JSON?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes—click 'Export JSON' to save the complete forensic metadata table for audits or OSINT documentation."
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
      "item": "https://www.purstech.com/"
    },
    {
      "@type": "ListItem",
      "position": 2,
      "name": "All Tools",
      "item": "https://www.purstech.com/tools"
    },
    {
      "@type": "ListItem",
      "position": 3,
      "name": "EXIF, Camera & GPS Metadata Viewer",
      "item": "https://www.purstech.com/tools/exif-viewer"
    }
  ]
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <ExifViewerClient />
    </>
  );
}
