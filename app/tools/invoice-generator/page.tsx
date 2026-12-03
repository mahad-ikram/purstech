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
  twitter: {
    card: "summary_large_image",
    title: "Free Invoice PDF Generator \u2014 Multi-Currency Freelance & Agency Billing | PursTech",
    description: "Create clean, watermark-free PDF invoices for freelancers and agencies 100% locally in your browser. Supports USD, EUR, GBP, PKR, INR, tax/VAT/GST, discounts, and instant PDF export.",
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
    "name": "Is PursTech Invoice Generator 100% free with no watermarks?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Create unlimited multi-currency A4 PDF invoices with zero watermarks, zero branding footers, and zero account signup."
    }
  },
  {
    "@type": "Question",
    "name": "Are my client names, rates, and bank details stored on your server?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "No. Your invoice PDF is compiled 100% locally in your browser via pdf-lib so sensitive financial data never leaves your device."
    }
  },
  {
    "@type": "Question",
    "name": "Which currencies are supported?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Built-in support for USD ($), EUR, GBP, PKR, INR, AED, and CAD with automatic 2-decimal formatting."
    }
  },
  {
    "@type": "Question",
    "name": "Can I include both a percentage discount and VAT/GST tax?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Yes. Discounts are deducted from the subtotal first, and Tax/VAT/GST is automatically calculated on the discounted taxable amount."
    }
  },
  {
    "@type": "Question",
    "name": "What paper size does the exported PDF use?",
    "acceptedAnswer": {
      "@type": "Answer",
      "text": "Standard international A4 (595.28 × 841.89 pt) vector PDF that prints cleanly on both A4 and US Letter printers."
    }
  }
],
};

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use Invoice PDF Generator Free Online",
  "description": "Create clean, watermark-free PDF invoices for freelancers and agencies 100% locally in your browser. Supports USD, EUR, GBP, PKR, INR, tax/VAT/GST, discounts, and instant PDF export.",
  "step": [
    {
      "@type": "HowToStep",
      "position": 1,
      "name": "Enter Business & Client Details",
      "text": "Fill in your studio name, client address, invoice number, currency, and due date."
    },
    {
      "@type": "HowToStep",
      "position": 2,
      "name": "Add Line Items & Tax/Discount",
      "text": "List services, quantities, and unit rates—subtotals, tax %, and grand total compute live."
    },
    {
      "@type": "HowToStep",
      "position": 3,
      "name": "Upload Logo & Payment Notes",
      "text": "Attach a brand logo and add bank/PayPal/Wise payment terms or thank-you notes."
    },
    {
      "@type": "HowToStep",
      "position": 4,
      "name": "Download Print-Ready PDF",
      "text": "Export a crisp, watermark-free A4/Letter invoice PDF straight from your browser."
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
      "name": "Invoice PDF Generator",
      "item": "https://www.purstech.com/tools/invoice-generator"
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
      <InvoiceGeneratorClient />
    </>
  );
}
