import type { Metadata } from "next";
import InvoiceGeneratorClient from "./client";

export const metadata: Metadata = {
  title: "Free Invoice PDF Generator \u2014 Multi-Currency Freelance & Agency Billing",
  description: "Create clean, watermark-free PDF invoices for freelancers and agencies 100% locally in your browser. Supports USD, EUR, GBP, PKR, INR, tax/VAT/GST, discounts, and instant PDF export.",
  alternates: { canonical: "/tools/invoice-generator" },
  keywords: ["free invoice generator pdf", "freelance invoice maker no watermark", "agency invoice generator", "gst vat invoice pdf free", "online invoice builder"],
  openGraph: {
    title: "Free Invoice PDF Generator \u2014 Multi-Currency Freelance & Agency Billing | PursTech",
    description: "Create clean, watermark-free PDF invoices for freelancers and agencies 100% locally in your browser. Supports USD, EUR, GBP, PKR, INR, tax/VAT/GST, discounts, and instant PDF export.",
    url: "https://www.purstech.com/tools/invoice-generator",
    type: "website",
  },
};

const webAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Free Invoice PDF Generator \u2014 Multi-Currency Freelance & Agency Billing",
  url: "https://www.purstech.com/tools/invoice-generator",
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
    "name": "Is PursTech's Invoice Generator completely free with no watermarks?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. You can create unlimited multi-currency PDF invoices with custom line items, tax/GST/VAT rates, discounts, and bank payment notes with zero watermarks and zero account signup."
    }
  },
  {
    "@type": "Question",
    "name": "Are my client names and billing amounts stored on your server?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No. Your PDF invoice is generated 100% locally in your browser using pdf-lib, so private client billing records never leave your device."
    }
  }
],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
      <InvoiceGeneratorClient />
    </>
  );
}
