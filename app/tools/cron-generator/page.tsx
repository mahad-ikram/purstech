import type { Metadata } from "next";
import CronGeneratorClient from "./client";

export const metadata: Metadata = {
  title: "Cron Expression Generator \u2014 Plain English, UTC + Local Next 10 Runs & GitHub YAML",
  description: "Build and translate 5-field Linux, Vercel, and GitHub Actions cron expressions into plain English, simulate the next 10 UTC + Local runs, and copy ready-to-use YAML/JSON configs.",
  alternates: { canonical: "/tools/cron-generator" },
  keywords: ["cron expression generator", "crontab guru alternative", "github actions cron schedule generator", "vercel cron simulator utc local"],
  openGraph: {
    title: "Cron Expression Generator \u2014 Plain English, UTC + Local Next 10 Runs & GitHub YAML | PursTech",
    description: "Build and translate 5-field Linux, Vercel, and GitHub Actions cron expressions into plain English, simulate the next 10 UTC + Local runs, and copy ready-to-use YAML/JSON configs.",
    url: "https://www.purstech.com/tools/cron-generator",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Cron Expression Generator \u2014 Plain English, UTC + Local Next 10 Runs & GitHub YAML",
  url: "https://www.purstech.com/tools/cron-generator",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  creator: { "@type": "Person", name: "Mahad Ikram", url: "https://www.purstech.com/about" },
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use Cron Expression Builder & Simulator on PursTech",
  "description": "Build and translate 5-field Linux, Vercel, and GitHub Actions cron expressions into plain English, simulate the next 10 UTC + Local runs, and copy ready-to-use YAML/JSON configs.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Enter Cron or Macro",
      "text": "Type any 5-field cron (or @daily / @hourly / @weekly) or click a DevOps preset."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Verify Plain English",
      "text": "Read the instant human-readable translation to confirm schedule intent."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Compare UTC vs. Local",
      "text": "Inspect the next 10 exact runs in both UTC and your browser's local timezone."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Copy Platform Snippet",
      "text": "Grab ready-to-paste Linux crontab, GitHub Actions YAML, or Vercel vercel.json."
    }
  ]
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
  {
    "@type": "Question",
    "name": "How does PursTech Cron Builder improve on Crontab.guru?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "In addition to live plain-English cron translation and special macro support (@hourly, @daily, @weekly, @monthly), PursTech shows the next 10 run timestamps in BOTH UTC and your local timezone side by side, plus 1-click GitHub Actions YAML and Vercel vercel.json snippets."
    }
  },
  {
    "@type": "Question",
    "name": "What timezone do GitHub Actions and Vercel Cron Jobs use?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Both GitHub Actions schedule workflows and Vercel Cron Jobs always evaluate cron expressions in UTC (Coordinated Universal Time)."
    }
  },
  {
    "@type": "Question",
    "name": "How do I schedule a job twice a day at 6:00 AM and 6:00 PM UTC?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Use 0 6,18 * * * — minute 0, hours 6 and 18, every day of the month, every month, every day of the week."
    }
  },
  {
    "@type": "Question",
    "name": "Are @hourly, @daily, @weekly, and @monthly macros supported?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Type any standard Vixie cron macro (@hourly, @daily, @weekly, @monthly, @yearly) and our parser automatically expands it to its exact 5-field equivalent."
    }
  },
  {
    "@type": "Question",
    "name": "What does */15 mean in a cron expression?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "The step operator */15 in the minute field triggers at :00, :15, :30, and :45 past every hour."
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
      "name": "Cron Expression Builder & Simulator",
      "item": "https://www.purstech.com/tools/cron-generator"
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
      <CronGeneratorClient />
    </>
  );
}
