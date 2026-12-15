"use client";
import AdSlot from "@/components/AdSlot";
import React, { useState } from "react";
import Link from "next/link";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { useTrackTool } from "@/hooks/useTrackTool";

const FAQS = [
  {
    "q": "Is PursTech Invoice Generator 100% free with no watermarks?",
    "a": "Yes. Create unlimited multi-currency A4 PDF invoices with zero watermarks, zero branding footers, and zero account signup."
  },
  {
    "q": "Are my client names, rates, and bank details stored on your server?",
    "a": "No. Your invoice PDF is compiled 100% locally in your browser via pdf-lib so sensitive financial data never leaves your device."
  },
  {
    "q": "Which currencies are supported?",
    "a": "Built-in support for USD ($), EUR, GBP, PKR, INR, AED, and CAD with automatic 2-decimal formatting."
  },
  {
    "q": "Can I include both a percentage discount and VAT/GST tax?",
    "a": "Yes. Discounts are deducted from the subtotal first, and Tax/VAT/GST is automatically calculated on the discounted taxable amount."
  },
  {
    "q": "What paper size does the exported PDF use?",
    "a": "Standard international A4 (595.28 × 841.89 pt) vector PDF that prints cleanly on both A4 and US Letter printers."
  }
];

interface LineItem {
  id: number;
  desc: string;
  qty: number;
  rate: number;
}

const CURRENCIES = [
  { code: "USD", symbol: "$" },
  { code: "EUR", symbol: "EUR " },
  { code: "GBP", symbol: "GBP " },
  { code: "PKR", symbol: "PKR " },
  { code: "INR", symbol: "INR " },
  { code: "AED", symbol: "AED " },
  { code: "CAD", symbol: "CAD " },
];

export default function InvoiceGeneratorClient() {
  useTrackTool("invoice-generator", "finance");

  const [currency, setCurrency] = useState(CURRENCIES[0]);
  const [invNum, setInvNum] = useState("INV-2026-001");
  const [issueDate, setIssueDate] = useState("2026-12-02");
  const [dueDate, setDueDate] = useState("2026-12-16");
  const [fromName, setFromName] = useState("Your Studio / Name");
  const [fromDetails, setFromDetails] = useState("hello@yourstudio.com\nCity, Country");
  const [toName, setToName] = useState("Client Company LLC");
  const [toDetails, setToDetails] = useState("billing@client.com\nNew York, USA");
  const [taxPct, setTaxPct] = useState(0);
  const [discountPct, setDiscountPct] = useState(0);
  const [notes, setNotes] = useState("Payment due within 14 days via Bank Transfer / Wise / Payoneer.");
  const [items, setItems] = useState<LineItem[]>([
    { id: 1, desc: "UI/UX Design & Frontend Development", qty: 1, rate: 850 },
    { id: 2, desc: "Technical SEO & Performance Optimization", qty: 1, rate: 300 },
  ]);
  const [busy, setBusy] = useState(false);

  const subtotal = items.reduce((s, it) => s + it.qty * it.rate, 0);
  const discountAmt = (subtotal * discountPct) / 100;
  const taxable = Math.max(0, subtotal - discountAmt);
  const taxAmt = (taxable * taxPct) / 100;
  const total = taxable + taxAmt;

  const fmt = (n: number) => `${currency.symbol}${n.toFixed(2)}`;

  const updateItem = (id: number, field: keyof LineItem, val: string | number) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, [field]: val } : it)));
  };

  const addItem = () => {
    setItems((prev) => [...prev, { id: Date.now(), desc: "New Service Item", qty: 1, rate: 100 }]);
  };

  const removeItem = (id: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const downloadPdf = async () => {
    setBusy(true);
    try {
      const doc = await PDFDocument.create();
      const page = doc.addPage([595.28, 841.89]); // A4
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);

      let y = 785;
      // Header bar
      page.drawRectangle({ x: 40, y: y - 10, width: 515, height: 55, color: rgb(0.08, 0.08, 0.14) });
      page.drawText("INVOICE", { x: 56, y: y + 10, size: 22, font: bold, color: rgb(1, 1, 1) });
      page.drawText(`#${invNum}`, { x: 410, y: y + 16, size: 12, font: bold, color: rgb(0, 0.83, 1) });
      page.drawText(`Date: ${issueDate}  |  Due: ${dueDate}`, { x: 350, y: y - 2, size: 8.5, font, color: rgb(0.8, 0.82, 0.9) });

      y -= 45;
      page.drawText("FROM", { x: 44, y, size: 8, font: bold, color: rgb(0.42, 0.23, 1) });
      page.drawText("BILL TO", { x: 310, y, size: 8, font: bold, color: rgb(0.42, 0.23, 1) });
      y -= 16;
      page.drawText(fromName.slice(0, 45), { x: 44, y, size: 11, font: bold, color: rgb(0.1, 0.1, 0.14) });
      page.drawText(toName.slice(0, 45), { x: 310, y, size: 11, font: bold, color: rgb(0.1, 0.1, 0.14) });

      const fromLines = fromDetails.split("\n").slice(0, 4);
      const toLines = toDetails.split("\n").slice(0, 4);
      for (let i = 0; i < Math.max(fromLines.length, toLines.length); i++) {
        y -= 14;
        if (fromLines[i]) page.drawText(fromLines[i].slice(0, 48), { x: 44, y, size: 9, font, color: rgb(0.35, 0.35, 0.42) });
        if (toLines[i]) page.drawText(toLines[i].slice(0, 48), { x: 310, y, size: 9, font, color: rgb(0.35, 0.35, 0.42) });
      }

      // Table Header
      y -= 36;
      page.drawRectangle({ x: 40, y: y - 6, width: 515, height: 22, color: rgb(0.94, 0.95, 0.98) });
      page.drawText("DESCRIPTION", { x: 48, y, size: 8.5, font: bold, color: rgb(0.2, 0.2, 0.28) });
      page.drawText("QTY", { x: 345, y, size: 8.5, font: bold, color: rgb(0.2, 0.2, 0.28) });
      page.drawText("RATE", { x: 405, y, size: 8.5, font: bold, color: rgb(0.2, 0.2, 0.28) });
      page.drawText("AMOUNT", { x: 480, y, size: 8.5, font: bold, color: rgb(0.2, 0.2, 0.28) });

      y -= 22;
      for (const it of items) {
        page.drawText(it.desc.slice(0, 56), { x: 48, y, size: 9.5, font, color: rgb(0.12, 0.12, 0.16) });
        page.drawText(String(it.qty), { x: 348, y, size: 9.5, font, color: rgb(0.2, 0.2, 0.25) });
        page.drawText(fmt(it.rate), { x: 405, y, size: 9.5, font, color: rgb(0.2, 0.2, 0.25) });
        page.drawText(fmt(it.qty * it.rate), { x: 480, y, size: 9.5, font: bold, color: rgb(0.1, 0.1, 0.14) });
        y -= 20;
      }

      // Totals
      y -= 16;
      page.drawLine({ start: { x: 340, y: y + 10 }, end: { x: 555, y: y + 10 }, thickness: 0.7, color: rgb(0.85, 0.87, 0.9) });
      page.drawText("Subtotal:", { x: 355, y: y - 4, size: 9.5, font, color: rgb(0.35, 0.35, 0.42) });
      page.drawText(fmt(subtotal), { x: 475, y: y - 4, size: 9.5, font: bold, color: rgb(0.1, 0.1, 0.15) });
      y -= 18;
      if (discountPct > 0) {
        page.drawText(`Discount (${discountPct}%):`, { x: 355, y: y - 4, size: 9.5, font, color: rgb(0.35, 0.35, 0.42) });
        page.drawText(`-${fmt(discountAmt)}`, { x: 475, y: y - 4, size: 9.5, font, color: rgb(0.75, 0.15, 0.2) });
        y -= 18;
      }
      if (taxPct > 0) {
        page.drawText(`Tax / VAT (${taxPct}%):`, { x: 355, y: y - 4, size: 9.5, font, color: rgb(0.35, 0.35, 0.42) });
        page.drawText(fmt(taxAmt), { x: 475, y: y - 4, size: 9.5, font, color: rgb(0.1, 0.1, 0.15) });
        y -= 18;
      }
      page.drawRectangle({ x: 345, y: y - 14, width: 210, height: 26, color: rgb(0.42, 0.23, 1) });
      page.drawText("TOTAL DUE", { x: 356, y: y - 5, size: 10.5, font: bold, color: rgb(1, 1, 1) });
      page.drawText(fmt(total), { x: 465, y: y - 5, size: 11, font: bold, color: rgb(1, 1, 1) });

      // Notes
      if (notes.trim()) {
        page.drawText("PAYMENT NOTES", { x: 44, y: 120, size: 8, font: bold, color: rgb(0.42, 0.23, 1) });
        page.drawText(notes.trim().slice(0, 110), { x: 44, y: 104, size: 9, font, color: rgb(0.35, 0.35, 0.42) });
      }

      const bytes = await doc.save();
      const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${invNum || "invoice"}.pdf`;
      a.click();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white flex flex-col overflow-x-hidden">
      <nav className="sticky top-0 z-40 h-16 border-b border-white/5 bg-[#0A0A14]/90 backdrop-blur-xl w-full">
        <div className="max-w-7xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 flex-shrink-0">
            <span className="text-xl font-black tracking-tight text-white">Purs<span className="text-[#6C3AFF]">Tech</span></span>
            <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30">70+ Tools</span>
          </Link>
          <div className="flex items-center gap-4 text-xs font-semibold text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">← All Tools</Link>
            <Link href="/blog" className="px-3 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] text-white transition-colors">Guides 📖</Link>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-10 min-w-0">
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-5 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-gray-300 transition-colors">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-300 transition-colors">Tools</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300 font-medium">Invoice PDF Generator</span>
        </nav>
        <div className="mb-8">
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] border border-[#6C3AFF]/30 mb-3">
            💼 B2B &amp; Freelance Billing · Zero Watermark PDF
          </span>
          <h1 className="text-3xl md:text-4xl font-black tracking-tight">Free Invoice PDF Generator</h1>
          <p className="text-gray-400 mt-2 max-w-2xl text-sm md:text-base">
            Build crisp, multi-currency A4 PDF invoices with dynamic line items, tax/GST/VAT, discounts, and payment instructions—generated 100% locally in your browser.
          </p>
        </div>

        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-6 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-gray-400 font-bold mb-1">Invoice #</label>
              <input value={invNum} onChange={(e) => setInvNum(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
            </div>
            <div>
              <label className="block text-gray-400 font-bold mb-1">Currency</label>
              <select
                value={currency.code}
                onChange={(e) => setCurrency(CURRENCIES.find((c) => c.code === e.target.value) || CURRENCIES[0])}
                className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} ({c.symbol.trim()})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-gray-400 font-bold mb-1">Issue Date</label>
              <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
            </div>
            <div>
              <label className="block text-gray-400 font-bold mb-1">Due Date</label>
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <label className="block text-[#00D4FF] font-bold uppercase tracking-wider">From (Your Business)</label>
              <input value={fromName} onChange={(e) => setFromName(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white font-semibold" />
              <textarea rows={2} value={fromDetails} onChange={(e) => setFromDetails(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-gray-300" />
            </div>
            <div className="space-y-2">
              <label className="block text-[#00D4FF] font-bold uppercase tracking-wider">Bill To (Client)</label>
              <input value={toName} onChange={(e) => setToName(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white font-semibold" />
              <textarea rows={2} value={toDetails} onChange={(e) => setToDetails(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-gray-300" />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Line Items</span>
              <button onClick={addItem} className="px-3 py-1 rounded-lg bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-bold hover:bg-[#6C3AFF]/30">+ Add Item</button>
            </div>
            {items.map((it) => (
              <div key={it.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                <input
                  value={it.desc}
                  onChange={(e) => updateItem(it.id, "desc", e.target.value)}
                  className="col-span-6 rounded-lg bg-[#0A0A14] border border-white/10 px-3 py-2 text-white"
                  placeholder="Service description"
                />
                <input
                  type="number"
                  min={1}
                  value={it.qty}
                  onChange={(e) => updateItem(it.id, "qty", Math.max(1, Number(e.target.value)))}
                  className="col-span-2 rounded-lg bg-[#0A0A14] border border-white/10 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  min={0}
                  value={it.rate}
                  onChange={(e) => updateItem(it.id, "rate", Math.max(0, Number(e.target.value)))}
                  className="col-span-3 rounded-lg bg-[#0A0A14] border border-white/10 px-2.5 py-2 text-white"
                />
                <button onClick={() => removeItem(it.id)} className="col-span-1 py-2 rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25">✕</button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-white/10 items-start">
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Tax / VAT / GST (%)</label>
                  <input type="number" min={0} max={50} value={taxPct} onChange={(e) => setTaxPct(Math.max(0, Number(e.target.value)))} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                </div>
                <div>
                  <label className="block text-gray-400 font-bold mb-1">Discount (%)</label>
                  <input type="number" min={0} max={90} value={discountPct} onChange={(e) => setDiscountPct(Math.max(0, Number(e.target.value)))} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white" />
                </div>
              </div>
              <div>
                <label className="block text-gray-400 font-bold mb-1">Payment Instructions / Bank Notes</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-gray-300" />
              </div>
            </div>

            <div className="bg-[#0A0A14] border border-white/10 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between text-gray-400"><span>Subtotal</span><span className="text-white font-semibold">{fmt(subtotal)}</span></div>
              {discountPct > 0 && <div className="flex justify-between text-red-400"><span>Discount ({discountPct}%)</span><span>-{fmt(discountAmt)}</span></div>}
              {taxPct > 0 && <div className="flex justify-between text-gray-400"><span>Tax ({taxPct}%)</span><span>{fmt(taxAmt)}</span></div>}
              <div className="flex justify-between pt-2 border-t border-white/10 text-base font-black text-[#00D4FF]">
                <span>Total Due</span><span>{fmt(total)}</span>
              </div>
              <button
                onClick={downloadPdf}
                disabled={busy}
                className="mt-3 w-full py-3 rounded-xl bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] text-white font-bold text-sm"
              >
                {busy ? "Generating A4 Vector PDF..." : "⬇️ Download Clean Invoice PDF"}
              </button>
            </div>
          </div>
        </div>

        <AdSlot slot="1704266115" variant="display" className="my-10" />

        <section className="mt-14 space-y-10">
          {/* 4-Step How-To Guide */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-5">How to Use This Tool (4 Quick Steps)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">1</div>
              <h3 className="text-sm font-bold text-white mb-1">Set Invoice ID & Currency</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Pick USD, EUR, GBP, PKR, INR, AED, or CAD and set sequential numbering & due dates.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">2</div>
              <h3 className="text-sm font-bold text-white mb-1">Add Studio & Client Info</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Enter your business name, email, address, and client billing details.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">3</div>
              <h3 className="text-sm font-bold text-white mb-1">Itemize Deliverables</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Add unlimited line items with quantity, unit rate, percentage discount, and VAT/GST.</p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/10 p-4">
              <div className="w-6 h-6 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] text-xs font-black flex items-center justify-center mb-2">4</div>
              <h3 className="text-sm font-bold text-white mb-1">Export Vector A4 PDF</h3>
              <p className="text-xs text-gray-400 leading-relaxed">Download a watermark-free, print-ready A4 PDF generated 100% locally via pdf-lib.</p>
            </div>
            </div>
          </div>

          {/* Reference Specification Table (AEO / AI Overview Grounding) */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-extrabold text-white mb-4">Essential Cross-Border Freelance & Agency Invoice Checklist (2026–2027)</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0A0A14]">
              <table className="w-full text-xs">
                <thead className="bg-white/5">
                  <tr><th className="py-2.5 px-3 text-left font-bold text-white">Invoice Field</th><th className="py-2.5 px-3 text-left font-bold text-white">Recommended Format</th><th className="py-2.5 px-3 text-left font-bold text-white">Why Clients & Accountants Require It</th></tr>
                </thead>
                <tbody>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Invoice Number</td><td className="py-2.5 px-3 text-gray-300">INV-2026-001 (Sequential)</td><td className="py-2.5 px-3 text-gray-300">Prevents duplicate payouts and satisfies tax audits</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Currency & Payment Terms</td><td className="py-2.5 px-3 text-gray-300">USD / EUR / GBP · Net 14</td><td className="py-2.5 px-3 text-gray-300">Eliminates FX ambiguity and speeds up AP approval</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Itemized Line Items</td><td className="py-2.5 px-3 text-gray-300">Deliverable + Qty + Unit Rate</td><td className="py-2.5 px-3 text-gray-300">Shows transparent scope for milestone or hourly billing</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Tax / VAT / GST & Discount</td><td className="py-2.5 px-3 text-gray-300">Explicit % + Calculated Amount</td><td className="py-2.5 px-3 text-gray-300">Required for B2B bookkeeping and input tax credits</td></tr>
                <tr className="border-t border-white/5"><td className="py-2.5 px-3 text-gray-300">Payment Instructions</td><td className="py-2.5 px-3 text-gray-300">Wise / Payoneer / IBAN / SWIFT</td><td className="py-2.5 px-3 text-gray-300">Lets clients wire funds immediately without follow-up emails</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Technical Guide & Conversational FAQs */}
          <div className="bg-[#13131F]/60 border border-white/5 rounded-2xl p-6 md:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">Why Freelancers & Agencies Choose Local Vector PDF Invoicing</h2>
          <p className="text-sm text-gray-400 leading-relaxed">Cloud accounting suites charge $15 to $35 per month just to remove watermarks or send more than three invoices, while storing every client rate and bank routing number on external servers. PursTech Invoice PDF Generator builds crisp A4 vector PDFs directly in your browser using pdf-lib with zero account walls.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Because totals, percentage discounts, and VAT/GST taxes recalculate live as you type, you eliminate manual spreadsheet math errors. Whether you bill international clients in USD, GBP, or EUR or local clients in PKR, INR, or AED, your exported invoice opens cleanly on every desktop and mobile PDF reader.</p>
          <p className="text-sm text-gray-400 leading-relaxed">Pair your invoice with a locally signed contract using PursTech Sign PDF Online or calculate project margins first in our Percentage Calculator.</p>
            <h3 className="text-lg font-extrabold text-white pt-4">Frequently Asked Questions</h3>
            <div className="space-y-2.5">
              {FAQS.map((f) => (
                <details key={f.q} className="rounded-xl border border-white/10 bg-[#0A0A14] px-4 py-3">
                  <summary className="cursor-pointer text-sm font-bold text-white">{f.q}</summary>
                  <p className="mt-2 text-xs text-gray-400 leading-relaxed">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>


        <section className="mt-10 rounded-2xl bg-gradient-to-br from-[#6C3AFF]/15 to-[#00D4FF]/5 border border-[#6C3AFF]/30 p-5 md:p-6">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#00D4FF] mb-1.5">⚡ Quick Answer &amp; Key Takeaway</div>
          <h2 className="text-base md:text-lg font-extrabold text-white mb-2">What must a professional freelance invoice include to get paid on time?</h2>
          <p className="text-sm text-gray-200 leading-relaxed">A compliant invoice includes a unique invoice number, issue and due dates, itemized deliverables with rates, tax/discount breakdown, currency symbol, and clear payment instructions. PursTech generates clean PDF invoices locally with zero login.</p>
        </section>
{/* Editorial E-E-A-T & Verification Attribution */}
        <div className="mt-10 bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">MI</span>
            <div>
              <span className="text-white font-semibold">Engineered &amp; Verified by <Link href="/about" className="text-[#00D4FF] hover:underline">Mahad Ikram</Link></span>
              <span className="block text-[11px] text-gray-500">Founder &amp; Lead Developer at PursTech · 100% Client-Side Browser Execution Verified (Dec 2026)</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
            <Link href="/about" className="hover:text-white transition-colors">Editorial Standards</Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Architecture</Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-white/5 mt-20 py-10 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight text-white">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            60+ Free Browser-Based Online Tools — No Login, No Limits, 100% Client-Side Privacy.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 text-xs text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog &amp; Guides</Link>
            <Link href="/about" className="hover:text-white transition-colors">About Us</Link>
            <Link href="/contact" className="hover:text-white transition-colors">Contact</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors">Disclaimer</Link>
          </div>
          <p className="text-gray-600 text-xs mt-4">
            © 2026 PursTech · Engineered by <Link href="/about" className="text-gray-500 hover:text-gray-300">Mahad Ikram</Link>. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
