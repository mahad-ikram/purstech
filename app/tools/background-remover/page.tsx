import type { Metadata } from "next";
import BackgroundRemoverClient from "./client";

export const metadata: Metadata = {
  title: "Free AI Background Remover (No Watermark, 9 ONNX Models)",
  description:
    "Remove or replace image backgrounds free in your browser with 9 local ONNX AI models (BiRefNet, RMBG 1.4). Zero watermarks, no uploads, no login.",
  keywords: [
    "free background remover", "background remover free",
    "remove background from image", "online background remover free",
    "ai background remover", "transparent background",
    "remove background from photo", "png background remover",
    "free background removal", "no upload background remover",
  ],
  alternates: { canonical: "/tools/background-remover" },
  openGraph: {
    type:        "website",
    title:       "Free Background Remover — Remove Background from Image",
    description: "Remove image backgrounds automatically with free AI. Browser-based — no upload needed. Comparison slider, manual brush refinement and PNG export.",
    url:         "https://www.purstech.com/tools/background-remover",
    siteName:    "PursTech",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "AI Background Remover — PursTech" }],
  },
  twitter: {
    card:        "summary_large_image",
    title:       "Free Background Remover — Transparent PNG, No Upload",
    description: "Remove backgrounds automatically using AI in your browser. Manual refinement brushes, comparison slider and transparent PNG export.",
    images:      ["/og-image.png"],
    creator:     "@purstech",
  },
  robots: {
    index:  true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
};

const APP_SCHEMA = {
  "@context": "https://schema.org", "@type": "WebApplication",
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Web Browser",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  name: "AI Background Remover",
  url:  "https://www.purstech.com/tools/background-remover",
  description: "Free AI-powered background removal running entirely in your browser via WebAssembly. No upload, no account required.",
  inLanguage: "en-US",
  isAccessibleForFree: true,
  publisher: { "@type": "Organization", "@id": "https://www.purstech.com/#organization", name: "PursTech", logo: { "@type": "ImageObject", url: "https://www.purstech.com/og-image.png", width: 1200, height: 630 } },
  featureList: [
    "AI-powered automatic background removal using ONNX/WebAssembly",
    "Runs entirely in browser — no server upload",
    "Before/after comparison slider",
    "Manual soft-edge erase and restore brushes",
    "20-step undo history",
    "Background fill with custom colours",
    "Transparent PNG download",
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home",               item: "https://www.purstech.com"                          },
    { "@type": "ListItem", position: 2, name: "Tools",              item: "https://www.purstech.com/tools"                    },
    { "@type": "ListItem", position: 3, name: "Image Tools",        item: "https://www.purstech.com/categories/image"         },
    { "@type": "ListItem", position: 4, name: "Background Remover", item: "https://www.purstech.com/tools/background-remover" },
  ],
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: [
    { "@type": "Question", name: "How do I make an image with a transparent background?",
      acceptedAnswer: { "@type": "Answer", text: "That is exactly what this tool does. The AI removes the background and exports a PNG with true transparency, ready to drop onto any design, product listing or slide — no checkerboard baked in." } },
    { "@type": "Question", name: "How does the automatic background removal work?",
      acceptedAnswer: { "@type": "Answer", text: "PursTech uses a neural network model (ONNX Runtime) that runs entirely inside your browser using WebAssembly. The model analyses every pixel of your image to classify it as foreground or background and produces a clean transparent result. Your image is never sent to any server. On first use the selected model downloads (~25 MB–224 MB depending on model; ~44 MB for the default ORMBG model) and is cached locally in IndexedDB for instant future use." } },
    { "@type": "Question", name: "Is my image uploaded anywhere?",
      acceptedAnswer: { "@type": "Answer", text: "No. The AI model downloads to your device once and runs locally in your browser using WebAssembly. Your image is processed entirely in memory — nothing is ever transmitted over the internet. Safe for confidential product photos, personal photos and private documents." } },
    { "@type": "Question", name: "Why does the first removal take longer?",
      acceptedAnswer: { "@type": "Answer", text: "On the very first use the browser downloads the selected ONNX model weights (~25 MB–224 MB depending on model; ~44 MB default) and compiles them via WebAssembly. This takes 5–20 seconds depending on your connection. After that the model is cached and every subsequent removal completes in 2–5 seconds." } },
    { "@type": "Question", name: "What types of images work best?",
      acceptedAnswer: { "@type": "Answer", text: "The AI works on any type of image — people, animals, products, logos, cars and complex scenes. It produces particularly clean results on people, product photography and animals. For best results use a high-resolution image (at least 512×512px) with reasonable lighting." } },
    { "@type": "Question", name: "Can I refine the result after automatic removal?",
      acceptedAnswer: { "@type": "Answer", text: "Yes — after AI removal, use the Soft Eraser to remove remaining background patches and the Restore brush to bring back accidentally removed subject pixels. Both use a soft-edge brush for natural blending. Undo any number of steps and toggle between original and result at any time." } },
  ],
};

export default function BackgroundRemoverPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_SCHEMA).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(BREADCRUMB_SCHEMA).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_SCHEMA).replace(/</g, "\\u003c") }} />
      <BackgroundRemoverClient />
    </>
  );
}
