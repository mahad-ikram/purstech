import type { Metadata } from "next";
import CssStudioClient from "./client";

export const metadata: Metadata = {
  title: "CSS & Tailwind v4 Studio \u2014 3-Stop Gradients, Glassmorphism & Layered Shadows",
  description: "Visually design 3-stop Linear/Radial/Conic CSS gradients, frosted glassmorphism cards, and 3-layer smooth elevation box shadows with Pure CSS and Tailwind v4 export.",
  alternates: { canonical: "/tools/css-studio" },
  keywords: ["css gradient generator 3 stops", "glassmorphism css tailwind generator", "smooth layered box shadow generator", "tailwind v4 visual studio"],
  openGraph: {
    title: "CSS & Tailwind v4 Studio \u2014 3-Stop Gradients, Glassmorphism & Layered Shadows | PursTech",
    description: "Visually design 3-stop Linear/Radial/Conic CSS gradients, frosted glassmorphism cards, and 3-layer smooth elevation box shadows with Pure CSS and Tailwind v4 export.",
    url: "https://www.purstech.com/tools/css-studio",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "CSS & Tailwind v4 Studio \u2014 3-Stop Gradients, Glassmorphism & Layered Shadows",
  url: "https://www.purstech.com/tools/css-studio",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  creator: { "@type": "Person", name: "Mahad Ikram", url: "https://www.purstech.com/about" },
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use CSS & Tailwind v4 Visual Studio on PursTech",
  "description": "Visually design 3-stop Linear/Radial/Conic CSS gradients, frosted glassmorphism cards, and 3-layer smooth elevation box shadows with Pure CSS and Tailwind v4 export.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Select Effect Mode",
      "text": "Switch between 3-Stop Gradients (Linear/Radial/Conic), Glassmorphism, or Smooth Layered Shadows."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Pick Preset or Customize",
      "text": "Start from 1-click designer presets or dial exact colors, angles, blur, and elevation layers."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Inspect Dark UI Contrast",
      "text": "Verify contrast and hairline borders live on a realistic dark-mode SaaS card."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Copy CSS or Tailwind v4",
      "text": "Export clean Pure CSS (with Safari prefixes) or Tailwind CSS v4 arbitrary classes."
    }
  ]
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
  {
    "@type": "Question",
    "name": "Why do multi-layered CSS box shadows look smoother than a single box-shadow?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Real light casts both a tight ambient contact shadow and a wide diffused penumbra. Stacking 3 progressive box-shadow layers (like shadows.brumm.af) eliminates harsh digital bands."
    }
  },
  {
    "@type": "Question",
    "name": "Does PursTech CSS Studio support Linear, Radial, and Conic 3-stop gradients?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Toggle between linear-gradient, radial-gradient, and conic-gradient with 3 independent color stops and live angle control."
    }
  },
  {
    "@type": "Question",
    "name": "Does Glassmorphism export include Safari -webkit-backdrop-filter support?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Both backdrop-filter and -webkit-backdrop-filter are output automatically so frosted glass renders cleanly across Chrome, Safari, iOS, and Firefox."
    }
  },
  {
    "@type": "Question",
    "name": "Can I copy Tailwind CSS v4 utility classes directly into Next.js?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Every mode generates copy-ready Tailwind arbitrary class strings alongside standard Pure CSS."
    }
  },
  {
    "@type": "Question",
    "name": "How do I keep backdrop-filter glassmorphism smooth on mobile devices?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Keep backdrop blur between 10px and 20px and avoid animating blur values during scroll so mobile GPUs stay locked at 60 FPS."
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
      "name": "CSS & Tailwind v4 Visual Studio",
      "item": "https://www.purstech.com/tools/css-studio"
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
      <CssStudioClient />
    </>
  );
}
