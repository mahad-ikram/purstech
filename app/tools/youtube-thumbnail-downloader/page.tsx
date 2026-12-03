import type { Metadata } from "next";
import YtThumbClient from "./client";

export const metadata: Metadata = {
  title: "YouTube Thumbnail Downloader (HD 1280\u00d7720), Safe-Zone & A/B CTR Previewer",
  description: "Download MaxRes HD 1280\u00d7720 YouTube thumbnails and audit your own drafts with 2MB/16:9 checks, 350\u00d7200px duration safe-zone overlays, 4.5px squint blur, 168px sidebar, and A/B feed previews.",
  alternates: { canonical: "/tools/youtube-thumbnail-downloader" },
  keywords: ["youtube thumbnail downloader hd", "youtube thumbnail safe zone checker", "youtube thumbnail previewer a/b test", "168x94 sidebar thumbnail test"],
  openGraph: {
    title: "YouTube Thumbnail Downloader (HD 1280\u00d7720), Safe-Zone & A/B CTR Previewer | PursTech",
    description: "Download MaxRes HD 1280\u00d7720 YouTube thumbnails and audit your own drafts with 2MB/16:9 checks, 350\u00d7200px duration safe-zone overlays, 4.5px squint blur, 168px sidebar, and A/B feed previews.",
    url: "https://www.purstech.com/tools/youtube-thumbnail-downloader",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "YouTube Thumbnail Downloader (HD 1280\u00d7720), Safe-Zone & A/B CTR Previewer",
  url: "https://www.purstech.com/tools/youtube-thumbnail-downloader",
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  creator: { "@type": "Person", name: "Mahad Ikram", url: "https://www.purstech.com/about" },
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use YouTube Thumbnail Downloader & Safe-Zone Studio on PursTech",
  "description": "Download MaxRes HD 1280×720 YouTube thumbnails and audit your own drafts with 2MB/16:9 checks, 350×200px duration safe-zone overlays, 4.5px squint blur, 168px sidebar, and A/B feed previews.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Paste URL or Upload Draft",
      "text": "Extract MaxRes HD (1280×720) from any YouTube/Shorts link OR upload Draft A & B thumbnails."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Audit 2MB & 16:9 Specs",
      "text": "Automatically verify HD resolution, exact 16:9 ratio, and YouTube Studio's 2.00 MB limit."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Toggle Safe-Zone & Blur",
      "text": "Overlay the 350×200px duration danger zone and run the 4.5px Squint Blur peripheral test."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Compare Feeds & Export",
      "text": "Inspect Desktop Grid, Mobile, and 168×94px Sidebar cards in Dark & Light mode."
    }
  ]
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
  {
    "@type": "Question",
    "name": "What is the YouTube thumbnail safe zone in 2026–2027?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "On a 1280×720 thumbnail, keep the bottom-right 350×200px corner completely clear of text or faces because YouTube overlays a fixed-height duration timestamp badge there (and a thin red watched bar along the bottom edge)."
    }
  },
  {
    "@type": "Question",
    "name": "What is the 4.5px Squint / Blur test and why do top creators use it?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Viewers scrolling the YouTube feed at thumb speed evaluate thumbnails with low-frequency peripheral vision first. Applying a 4.5px Gaussian blur reveals whether your main subject and text hook still pop as distinct silhouettes."
    }
  },
  {
    "@type": "Question",
    "name": "How do I test if my thumbnail text is readable in the 168×94px Suggested Sidebar?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Switch our Feed Previewer to '168px Sidebar' mode—if you cannot read your text in under half a second at that scale, make your font bolder and cut text to 2–4 words."
    }
  },
  {
    "@type": "Question",
    "name": "Can I run a side-by-side A/B thumbnail comparison in Dark and Light mode?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Upload Draft Thumbnail A and Draft Thumbnail B locally to compare contrast and click appeal across both Dark (#0f0f0f) and Light YouTube themes."
    }
  },
  {
    "@type": "Question",
    "name": "Does the downloader extract thumbnails from YouTube Shorts and youtu.be links?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Paste any watch?v=, youtu.be/, or /shorts/ URL to grab MaxRes HD (1280×720), SD (640×480), HQ (480×360), and MQ (320×180) resolutions."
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
      "name": "YouTube Thumbnail Downloader & Safe-Zone Studio",
      "item": "https://www.purstech.com/tools/youtube-thumbnail-downloader"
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
      <YtThumbClient />
    </>
  );
}
