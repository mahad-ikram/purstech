import type { Metadata } from "next";
import PasswordGeneratorClient from "./client";

export const metadata: Metadata = {
  title: "Password Generator — Free Strong & Random (6–64)",
  description: "Free random password generator using cryptographic browser randomness (6–64 chars). Entropy strength meter, symbol toggles & 1-click copy—100% private.",
  alternates: { canonical: "/tools/password-generator" },
  keywords: ["password generator","strong password generator","random password generator","secure password generator","best free password generator","password generator 12 characters","password creator"],
  openGraph: {
    type: "website",
    url: "https://www.purstech.com/tools/password-generator",
    siteName: "PursTech",
    title: "Password Generator — Free Strong & Random (6–64)",
    description: "Generate strong random passwords instantly. Entropy meter, any length from 6 to 64 characters. 100% private. Free, no login.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Password Generator — PursTech" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Password Generator — Free Strong & Random (6–64)",
    description: "Strong random passwords with entropy meter and any length from 6 to 64 characters. 100% private.",
    images: ["/og-image.png"],
    creator: "@purstech",
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
};

const APP_SCHEMA = {
  "@context": "https://schema.org", "@type": "WebApplication",
  applicationCategory: "SecurityApplication",
  operatingSystem: "Web Browser",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  name: "Password Generator", url: "https://www.purstech.com/tools/password-generator",
  description: "Free cryptographically secure password generator. Custom length (6–64), character type selection, ambiguous character exclusion, entropy meter, batch generation and .txt export.",
  inLanguage: "en-US",
  isAccessibleForFree: true,
  publisher: { "@type": "Organization", "@id": "https://www.purstech.com/#organization", name: "PursTech", logo: { "@type": "ImageObject", url: "https://www.purstech.com/og-image.png", width: 1200, height: 630 } },
  featureList: [
    "Uses crypto.getRandomValues — not Math.random",
    "Custom length from 6 to 64 characters",
    "Uppercase, lowercase, numbers and symbols toggles",
    "Exclude ambiguous characters (I, l, 1, O, 0)",
    "Real-time entropy meter in bits",
    "Generate 1, 5 or 10 passwords at once",
    "Copy single or all passwords to clipboard",
    "Download batch as .txt file",
    "100% browser-based — nothing sent to any server",
  ],
};

const FAQ_SCHEMA = {
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: [
    { "@type": "Question", name: "How do I generate a 12 or 15 character password?",
      acceptedAnswer: { "@type": "Answer", text: "Drag the length slider to 12, 15 or anything up to 64 characters and click generate. With all character types on, a 12-character password already carries roughly 78 bits of entropy — and longer is stronger, so go 16+ for anything important." } },
    { "@type": "Question", name: "How does the password generator work?",
      acceptedAnswer: { "@type": "Answer", text: "It uses your browser's built-in cryptographically secure random number generator (crypto.getRandomValues) to pick characters from the character sets you select. This is far more secure than Math.random() and is the same API used by professional security tools." } },
    { "@type": "Question", name: "Is my generated password stored anywhere?",
      acceptedAnswer: { "@type": "Answer", text: "No. Everything happens entirely in your browser. No password is ever sent to any server. Your generated passwords are 100% private and leave no trace." } },
    { "@type": "Question", name: "What makes a password strong?",
      acceptedAnswer: { "@type": "Answer", text: "Length is the single biggest factor. A 20-character password with mixed characters is exponentially harder to guess than a 10-character one. We recommend at least 16 characters with uppercase, lowercase, numbers and symbols, giving 80+ bits of entropy." } },
    { "@type": "Question", name: "What is password entropy?",
      acceptedAnswer: { "@type": "Answer", text: "Entropy measures how unpredictable a password is in bits. It is calculated as length multiplied by log2(pool size). A 16-character password with all character types has about 100 bits of entropy — effectively computationally infeasible to break with current hardware." } },
    { "@type": "Question", name: "Should I use a password manager?",
      acceptedAnswer: { "@type": "Answer", text: "Yes — always. Use this tool to generate strong passwords, then store them in a password manager like Bitwarden (free and open-source) or 1Password so you never need to remember them. Never reuse passwords across accounts." } },
  ],
};

const BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home",                  item: "https://www.purstech.com" },
    { "@type": "ListItem", position: 2, name: "Tools",                 item: "https://www.purstech.com/tools" },
    { "@type": "ListItem", position: 3, name: "Security Tools",        item: "https://www.purstech.com/categories/security" },
    { "@type": "ListItem", position: 4, name: "Password Generator",    item: "https://www.purstech.com/tools/password-generator" },
  ],
};

const safeJsonLd = (data: unknown): string => JSON.stringify(data).replace(/</g, "\\u003c");

export default function PasswordGeneratorPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(APP_SCHEMA)        }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(FAQ_SCHEMA)        }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(BREADCRUMB_SCHEMA) }} />
      <PasswordGeneratorClient />
    </>
  );
}
