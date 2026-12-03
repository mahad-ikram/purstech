import type { Metadata } from "next";
import TypingSpeedClient from "./client";

export const metadata: Metadata = {
  title: "Free Typing Speed Test \u2014 Net WPM, Raw WPM, Consistency Graph & Code Mode",
  description: "Measure Net WPM, Raw WPM, Accuracy, and Consistency % with a live SVG speed graph across English, JavaScript, Python, and Custom Text modes\u2014100% free with no login.",
  alternates: { canonical: "/tools/typing-speed-test" },
  keywords: ["typing speed test free", "wpm test with consistency graph", "coding typing test javascript python", "monkeytype alternative for developers"],
  openGraph: {
    title: "Free Typing Speed Test \u2014 Net WPM, Raw WPM, Consistency Graph & Code Mode | PursTech",
    description: "Measure Net WPM, Raw WPM, Accuracy, and Consistency % with a live SVG speed graph across English, JavaScript, Python, and Custom Text modes\u2014100% free with no login.",
    url: "https://www.purstech.com/tools/typing-speed-test",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free Typing Speed Test \u2014 Net WPM, Raw WPM, Consistency Graph & Code Mode",
  url: "https://www.purstech.com/tools/typing-speed-test",
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  creator: { "@type": "Person", name: "Mahad Ikram", url: "https://www.purstech.com/about" },
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use Typing Speed & Code WPM Test on PursTech",
  "description": "Measure Net WPM, Raw WPM, Accuracy, and Consistency % with a live SVG speed graph across English, JavaScript, Python, and Custom Text modes—100% free with no login.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Pick Mode & Timer",
      "text": "Choose English Prose, JavaScript, Python, or Custom Text and set 15s, 30s, or 60s."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Type to Auto-Start",
      "text": "The timer and per-second WPM recorder start on your first keystroke (press Tab to restart)."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Inspect Live Metrics",
      "text": "Track Net WPM, Raw WPM, Accuracy %, and Consistency % as you type."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Analyze Speed Curve",
      "text": "Review your SVG WPM sparkline, character breakdown, and local Personal Best."
    }
  ]
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
  {
    "@type": "Question",
    "name": "What is the difference between Net WPM, Raw WPM, and Consistency %?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Net WPM counts only correctly typed characters divided by 5 per minute. Raw WPM includes every keystroke (mistakes included). Consistency % measures how steady your speed stayed across each second of the test using coefficient of variation (closer to 100% is steadier)."
    }
  },
  {
    "@type": "Question",
    "name": "How does PursTech compare to Monkeytype for software developers?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Like Monkeytype, PursTech reports Net WPM, Raw WPM, Accuracy, Consistency, and a per-second speed graph—while adding built-in JavaScript and Python syntax modes, Custom Text practice, and local Personal Best tracking with zero account required."
    }
  },
  {
    "@type": "Question",
    "name": "What is a good typing speed for programmers and content writers?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Average computer users type 40–50 WPM. Professional writers and software engineers typically reach 65–90 WPM on English prose and 45–65 WPM on symbol-heavy code."
    }
  },
  {
    "@type": "Question",
    "name": "How can I practice typing my own code snippet or study notes?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Click the 'Custom' tab, paste any paragraph, TypeScript function, or Python script, and start typing immediately."
    }
  },
  {
    "@type": "Question",
    "name": "Is my typing history or custom text uploaded to a server?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No. Your Personal Best WPM is saved strictly inside your browser's localStorage and custom text never leaves your tab."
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
      "name": "Typing Speed & Code WPM Test",
      "item": "https://www.purstech.com/tools/typing-speed-test"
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
      <TypingSpeedClient />
    </>
  );
}
