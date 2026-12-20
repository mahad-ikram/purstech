"use client";

import AdSlot from "@/components/AdSlot";
import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

// ─── Types & Constants ────────────────────────────────────────────────────────

type PanelMode = "nutrition" | "supplement";
type NutritionLayout = "vertical" | "tabular" | "linear";

interface NutritionData {
  servingsPerContainer: string;
  servingSize: string;
  calories: number;
  totalFat: number;
  saturatedFat: number;
  transFat: number;
  cholesterol: number;
  sodium: number;
  totalCarb: number;
  dietaryFiber: number;
  totalSugars: number;
  addedSugars: number;
  protein: number;
  showProteinDv: boolean;
  vitaminD: number;
  calcium: number;
  iron: number;
  potassium: number;
}

interface SupplementRow {
  id: string;
  name: string;
  source: string;
  amount: string;
  unit: string;
  dv: string; // numeric string or "" for †
}

interface SubstrateTheme {
  id: string;
  label: string;
  ink: string;
  bg: string;
  fdaStandard: boolean;
}

const SUBSTRATE_THEMES: SubstrateTheme[] = [
  { id: "fda", label: "FDA Classic", ink: "#000000", bg: "#FFFFFF", fdaStandard: true },
  { id: "navy", label: "Navy Retail", ink: "#0F294A", bg: "#FFFFFF", fdaStandard: true },
  { id: "kraft", label: "Kraft Pouch", ink: "#1F140B", bg: "#D4B48C", fdaStandard: false },
  { id: "eco", label: "Forest Eco", ink: "#143D28", bg: "#F4F1EA", fdaStandard: false },
  { id: "dark", label: "Matte Dark", ink: "#FFFFFF", bg: "#121218", fdaStandard: false },
];

const MAJOR_ALLERGENS = [
  "Milk",
  "Eggs",
  "Fish",
  "Crustacean Shellfish",
  "Tree Nuts",
  "Peanuts",
  "Wheat",
  "Soybeans",
  "Sesame",
] as const;

// FDA 2020+ Daily Reference Values (21 CFR 101.9(c)(8)(iv))
const FDA_DV = {
  totalFat: 78,
  saturatedFat: 20,
  cholesterol: 300,
  sodium: 2300,
  totalCarb: 275,
  dietaryFiber: 28,
  addedSugars: 50,
  protein: 50,
  vitaminD: 20,
  calcium: 1300,
  iron: 18,
  potassium: 4700,
} as const;

const DEFAULT_NUTRITION: NutritionData = {
  servingsPerContainer: "12",
  servingSize: "1 bar (55g)",
  calories: 210,
  totalFat: 8,
  saturatedFat: 2.5,
  transFat: 0,
  cholesterol: 5,
  sodium: 190,
  totalCarb: 22,
  dietaryFiber: 5,
  totalSugars: 6,
  addedSugars: 3,
  protein: 15,
  showProteinDv: true,
  vitaminD: 2,
  calcium: 160,
  iron: 2.7,
  potassium: 320,
};

const DEFAULT_SUPPLEMENT_ROWS: SupplementRow[] = [
  { id: "s1", name: "Vitamin D3", source: "as Cholecalciferol", amount: "50", unit: "mcg", dv: "250" },
  { id: "s2", name: "Magnesium", source: "as Magnesium Glycinate", amount: "200", unit: "mg", dv: "48" },
  { id: "s3", name: "Zinc", source: "as Zinc Picolinate", amount: "15", unit: "mg", dv: "136" },
  { id: "s4", name: "Ashwagandha Root Extract", source: "KSM-66® 5% Withanolides", amount: "300", unit: "mg", dv: "" },
  { id: "s5", name: "L-Theanine", source: "", amount: "100", unit: "mg", dv: "" },
];

const RELATED_TOOLS = [
  { name: "GS1 Digital Link QR", slug: "gs1-digital-link-qr-generator", icon: "📱" },
  { name: "Amazon Barcode Studio", slug: "amazon-barcode-generator", icon: "📦" },
  { name: "Prepress QC Inspector", slug: "prepress-qc-inspector", icon: "🖨️" },
  { name: "QR Code Generator", slug: "qr-code-generator", icon: "⬛" },
  { name: "PDF Compressor", slug: "pdf-compressor", icon: "📄" },
];

const FAQS = [
  {
    q: "What are the key FDA 2020+ Nutrition Facts label requirements?",
    a: "Under FDA 21 CFR 101.9, modern Nutrition Facts panels require bold, enlarged Calories and Serving Size typography, a mandatory Added Sugars line with % Daily Value, and updated mandatory micronutrients: Vitamin D (mcg), Calcium (mg), Iron (mg), and Potassium (mg) replacing older Vitamin A and Vitamin C declarations.",
  },
  {
    q: "When can a food package use Tabular or Linear Nutrition Facts instead of Standard Vertical?",
    a: "FDA allows the Tabular (horizontal) format on packages with 40 square inches or less of total surface area available to bear labeling when vertical space cannot accommodate the standard column. The compact Linear (string) format is permitted on small packages with 12 square inches or less of available labeling area.",
  },
  {
    q: "What is the difference between a Nutrition Facts panel and a Supplement Facts panel?",
    a: "Conventional foods and beverages use Nutrition Facts (21 CFR 101.9) with fixed mandatory macronutrients and micronutrients. Dietary supplements (vitamins, minerals, herbs, amino acids, probiotics) use Supplement Facts (21 CFR 101.36), which lists custom dietary ingredients, supports units like mg, mcg, IU, and CFU, and marks ingredients without an established Daily Value using a dagger (†) footnote.",
  },
  {
    q: "How does FDA rounding work for Calories, Fat, and Sodium?",
    a: "Per 21 CFR 101.9(c), calories under 5 round to 0, 5 to 50 round to the nearest 5, and above 50 round to the nearest 10. Total Fat under 0.5 g rounds to 0, 0.5 to 5 g rounds to the nearest 0.5 g, and above 5 g rounds to the nearest 1 g. Sodium under 5 mg rounds to 0, 5 to 140 mg rounds to the nearest 5 mg, and above 140 mg rounds to the nearest 10 mg.",
  },
  {
    q: "Why is Sesame included in the Major Allergens selector?",
    a: "Under the federal FASTER Act (effective January 1, 2023), Sesame became the ninth major food allergen in the United States alongside Milk, Eggs, Fish, Crustacean Shellfish, Tree Nuts, Peanuts, Wheat, and Soybeans. Any packaged food containing sesame must declare it in plain language.",
  },
  {
    q: "Can I import the exported SVG directly into Adobe Illustrator at exact physical millimeters?",
    a: "Yes. Every SVG generated by this studio sets explicit width and height attributes in millimeters (mm) with a clean coordinate viewBox. When you place or open it in Adobe Illustrator, InDesign, or Affinity Designer, it lands at exact physical print dimensions and can be converted to 100% K-only black before press output.",
  },
  {
    q: "Can I print a Nutrition Facts label in brand colors or white ink on a dark pouch?",
    a: "FDA 21 CFR 101.9(d) recommends all-black or one dark color type printed on a white or other neutral contrasting background to maximize legibility. While high-contrast dark-on-kraft or reversed white-on-black panels are used on some specialty pouches when contrast is crisp, always confirm ink opacity, minimum type size, and compliance with your food regulatory specialist before mass printing.",
  },
  {
    q: "Does this tool replace certified lab nutritional testing or FDA regulatory review?",
    a: "No. This studio is a precision print-layout and formatting utility that calculates standard FDA % Daily Values and generates print-ready vector artwork from your inputs. You are responsible for verifying laboratory nutrient values, rounding compliance, allergen accuracy, and all applicable federal or local labeling regulations prior to commercial sale.",
  },
];

// ─── Pure Helper Functions ────────────────────────────────────────────────────

function escapeXml(str: string): string {
  return String(str)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function safeHex(hex: string, fallback: string): string {
  const cleaned = hex.trim();
  return /^#[0-9A-Fa-f]{6}$/.test(cleaned) ? cleaned.toUpperCase() : fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = safeHex(hex, "#000000").slice(1);
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

// FDA 21 CFR 101.9(c) Rounding Helpers
function roundCalories(v: number, enabled: boolean): number {
  const n = Math.max(0, v);
  if (!enabled) return Math.round(n);
  if (n < 5) return 0;
  if (n <= 50) return Math.round(n / 5) * 5;
  return Math.round(n / 10) * 10;
}

function roundFat(v: number, enabled: boolean): number {
  const n = Math.max(0, v);
  if (!enabled) return Math.round(n * 10) / 10;
  if (n < 0.5) return 0;
  if (n < 5) return Math.round(n * 2) / 2;
  return Math.round(n);
}

function roundMgFiveTen(v: number, enabled: boolean, midCut: number): number {
  const n = Math.max(0, v);
  if (!enabled) return Math.round(n);
  if (n < 5) return 0;
  if (n <= midCut) return Math.round(n / 5) * 5;
  return Math.round(n / 10) * 10;
}

function roundGramWhole(v: number, enabled: boolean): number {
  const n = Math.max(0, v);
  if (!enabled) return Math.round(n * 10) / 10;
  if (n < 0.5) return 0;
  return Math.round(n);
}

function calcDv(val: number, ref: number): number {
  if (!Number.isFinite(val) || ref <= 0) return 0;
  return Math.round((Math.max(0, val) / ref) * 100);
}

function wrapText(text: string, maxChars: number): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const words = cleaned.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// ─── Programmatic Vector SVG Builder ──────────────────────────────────────────

interface SvgBuildParams {
  mode: PanelMode;
  layout: NutritionLayout;
  nutrition: NutritionData;
  applyFdaRounding: boolean;
  suppServingsPerContainer: string;
  suppServingSize: string;
  suppRows: SupplementRow[];
  ingredients: string;
  allergens: string[];
  widthMm: number;
  inkColor: string;
  bgColor: string;
  transparentBg: boolean;
}

function buildLabelSvg(p: SvgBuildParams): { svg: string; widthMm: number; heightMm: number; vbW: number; vbH: number } {
  const ink = safeHex(p.inkColor, "#000000");
  const bg = safeHex(p.bgColor, "#FFFFFF");
  const font = "Helvetica, Arial, 'Liberation Sans', sans-serif";

  const n = p.nutrition;
  const cal = roundCalories(n.calories, p.applyFdaRounding);
  const tFat = roundFat(n.totalFat, p.applyFdaRounding);
  const sFat = roundFat(n.saturatedFat, p.applyFdaRounding);
  const trFat = roundFat(n.transFat, p.applyFdaRounding);
  const chol = roundMgFiveTen(n.cholesterol, p.applyFdaRounding, 140);
  const sod = roundMgFiveTen(n.sodium, p.applyFdaRounding, 140);
  const carb = roundGramWhole(n.totalCarb, p.applyFdaRounding);
  const fib = roundGramWhole(n.dietaryFiber, p.applyFdaRounding);
  const sug = roundGramWhole(n.totalSugars, p.applyFdaRounding);
  const addSug = roundGramWhole(n.addedSugars, p.applyFdaRounding);
  const prot = roundGramWhole(n.protein, p.applyFdaRounding);
  const vitD = Math.max(0, Math.round(n.vitaminD * 10) / 10);
  const calc = Math.max(0, Math.round(n.calcium));
  const iron = Math.max(0, Math.round(n.iron * 10) / 10);
  const pot = Math.max(0, Math.round(n.potassium));

  const dvFat = calcDv(tFat, FDA_DV.totalFat);
  const dvSFat = calcDv(sFat, FDA_DV.saturatedFat);
  const dvChol = calcDv(chol, FDA_DV.cholesterol);
  const dvSod = calcDv(sod, FDA_DV.sodium);
  const dvCarb = calcDv(carb, FDA_DV.totalCarb);
  const dvFib = calcDv(fib, FDA_DV.dietaryFiber);
  const dvAddSug = calcDv(addSug, FDA_DV.addedSugars);
  const dvProt = calcDv(prot, FDA_DV.protein);
  const dvVitD = calcDv(vitD, FDA_DV.vitaminD);
  const dvCalc = calcDv(calc, FDA_DV.calcium);
  const dvIron = calcDv(iron, FDA_DV.iron);
  const dvPot = calcDv(pot, FDA_DV.potassium);

  const footerBlocks: string[] = [];
  if (p.ingredients.trim()) {
    footerBlocks.push(`INGREDIENTS: ${p.ingredients.trim()}`);
  }
  if (p.allergens.length > 0) {
    footerBlocks.push(`CONTAINS: ${p.allergens.join(", ").toUpperCase()}.`);
  }

  // ── 1. SUPPLEMENT FACTS (21 CFR 101.36) ──────────────────────────────────
  if (p.mode === "supplement") {
    const W = 310;
    const pad = 12;
    const innerW = W - pad * 2;
    const els: string[] = [];
    let y = 12;

    const addRect = (x: number, ry: number, rw: number, rh: number) => {
      els.push(`<rect x="${x}" y="${ry}" width="${rw}" height="${rh}" fill="${ink}" />`);
    };

    // Header
    y += 28;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="27" font-weight="900" fill="${ink}" letter-spacing="-0.4">Supplement Facts</text>`);
    y += 15;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="12.5" font-weight="600" fill="${ink}">Serving Size ${escapeXml(p.suppServingSize || "2 Capsules")}</text>`);
    y += 16;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="12.5" font-weight="600" fill="${ink}">Servings Per Container ${escapeXml(p.suppServingsPerContainer || "30")}</text>`);
    y += 8;
    addRect(pad, y, innerW, 10);
    y += 25;

    // Column Header
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="11.5" font-weight="800" fill="${ink}">Amount Per Serving</text>`);
    els.push(`<text x="${W - pad}" y="${y}" font-family="${font}" font-size="11.5" font-weight="800" fill="${ink}" text-anchor="end">% Daily Value</text>`);
    y += 7;
    addRect(pad, y, innerW, 5);
    y += 16;

    const validRows = p.suppRows.filter((r) => r.name.trim());
    let hasDagger = false;

    validRows.forEach((row, idx) => {
      const dvStr = row.dv.replace(/%+$/g, "").trim();
      const showDagger = !dvStr || dvStr === "†" || dvStr === "*";
      if (showDagger) hasDagger = true;
      const amtText = `${row.amount.trim()}${row.unit.trim() ? " " + row.unit.trim() : ""}`;
      const dvDisplay = showDagger ? "†" : `${dvStr}%`;

      const nameLines = wrapText(row.name.trim(), 25).slice(0, 2);
      nameLines.forEach((nLn, nIdx) => {
        els.push(`<text x="${pad}" y="${y + nIdx * 13}" font-family="${font}" font-size="11.8" font-weight="700" fill="${ink}">${escapeXml(nLn)}</text>`);
      });
      els.push(`<text x="${W - pad - 54}" y="${y}" font-family="${font}" font-size="12" font-weight="600" fill="${ink}" text-anchor="end">${escapeXml(amtText)}</text>`);
      els.push(`<text x="${W - pad}" y="${y}" font-family="${font}" font-size="12" font-weight="800" fill="${ink}" text-anchor="end">${escapeXml(dvDisplay)}</text>`);
      y += nameLines.length > 1 ? 26 : 13;

      if (row.source.trim()) {
        els.push(`<text x="${pad + 8}" y="${y}" font-family="${font}" font-size="10.2" font-weight="400" fill="${ink}">(${escapeXml(row.source.trim())})</text>`);
        y += 12;
      }

      if (idx < validRows.length - 1) {
        addRect(pad, y - 6, innerW, 1);
        y += 10;
      }
    });

    y += 4;
    addRect(pad, y, innerW, 5);
    y += 15;

    if (hasDagger) {
      els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="10" font-weight="500" fill="${ink}">† Daily Value (DV) not established.</text>`);
      y += 14;
    } else {
      els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="10" font-weight="500" fill="${ink}">* Percent Daily Values are based on a 2,000 calorie diet.</text>`);
      y += 14;
    }

    const boxBottom = y + 2;
    const outerEls: string[] = [];
    if (!p.transparentBg) {
      outerEls.push(`<rect x="0" y="0" width="${W}" height="FOOTER_H_PLACEHOLDER" fill="${bg}" />`);
    }
    outerEls.push(`<rect x="5" y="5" width="${W - 10}" height="${boxBottom - 5}" fill="none" stroke="${ink}" stroke-width="2" />`);
    outerEls.push(...els);

    let finalY = boxBottom + 10;
    if (footerBlocks.length > 0) {
      footerBlocks.forEach((blk) => {
        const lines = wrapText(blk, 48);
        lines.forEach((ln) => {
          outerEls.push(`<text x="6" y="${finalY + 8}" font-family="${font}" font-size="9.8" font-weight="${ln.startsWith("CONTAINS:") ? "700" : "500"}" fill="${ink}">${escapeXml(ln)}</text>`);
          finalY += 12.5;
        });
        finalY += 4;
      });
    }
    const totalH = Math.ceil(finalY + 4);
    const heightMm = Number(((totalH / W) * p.widthMm).toFixed(2));
    const body = outerEls.join("\n  ").replace("FOOTER_H_PLACEHOLDER", String(totalH));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${p.widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${W} ${totalH}">\n  ${body}\n</svg>`;
    return { svg, widthMm: p.widthMm, heightMm, vbW: W, vbH: totalH };
  }

  // ── 2. NUTRITION FACTS — LINEAR FORMAT (Small Packages <= 12 sq in) ──────
  if (p.layout === "linear") {
    const W = 440;
    const pad = 10;
    const str =
      `Servings: ${n.servingsPerContainer.trim() || "1"}, Serv. size: ${n.servingSize.trim() || "1 serving"}, ` +
      `Amount per serving: Calories ${cal}, ` +
      `Total Fat ${tFat}g (${dvFat}% DV), Sat. Fat ${sFat}g (${dvSFat}% DV), Trans Fat ${trFat}g, ` +
      `Cholest. ${chol}mg (${dvChol}% DV), Sodium ${sod}mg (${dvSod}% DV), ` +
      `Total Carb. ${carb}g (${dvCarb}% DV), Fiber ${fib}g (${dvFib}% DV), Total Sugars ${sug}g (Incl. ${addSug}g Added Sugars, ${dvAddSug}% DV), ` +
      `Protein ${prot}g${n.showProteinDv ? ` (${dvProt}% DV)` : ""}, ` +
      `Vit. D (${dvVitD}% DV), Calcium (${dvCalc}% DV), Iron (${dvIron}% DV), Potas. (${dvPot}% DV).`;

    const lines = wrapText(str, 70);
    const els: string[] = [];
    let y = 24;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="16" font-weight="900" fill="${ink}">Nutrition Facts</text>`);
    y += 16;
    lines.forEach((ln) => {
      els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="10.5" font-weight="500" fill="${ink}">${escapeXml(ln)}</text>`);
      y += 13.5;
    });
    const boxBottom = y + 2;
    const outerEls: string[] = [];
    if (!p.transparentBg) {
      outerEls.push(`<rect x="0" y="0" width="${W}" height="FOOTER_H_PLACEHOLDER" fill="${bg}" />`);
    }
    outerEls.push(`<rect x="4" y="4" width="${W - 8}" height="${boxBottom - 4}" fill="none" stroke="${ink}" stroke-width="1.8" />`);
    outerEls.push(...els);

    let finalY = boxBottom + 10;
    footerBlocks.forEach((blk) => {
      wrapText(blk, 72).forEach((ln) => {
        outerEls.push(`<text x="5" y="${finalY + 8}" font-family="${font}" font-size="9.6" font-weight="${ln.startsWith("CONTAINS:") ? "700" : "500"}" fill="${ink}">${escapeXml(ln)}</text>`);
        finalY += 12;
      });
      finalY += 3;
    });

    const totalH = Math.ceil(finalY + 4);
    const heightMm = Number(((totalH / W) * p.widthMm).toFixed(2));
    const body = outerEls.join("\n  ").replace("FOOTER_H_PLACEHOLDER", String(totalH));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${p.widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${W} ${totalH}">\n  ${body}\n</svg>`;
    return { svg, widthMm: p.widthMm, heightMm, vbW: W, vbH: totalH };
  }

  // ── 3. NUTRITION FACTS — TABULAR FORMAT (Horizontal <= 40 sq in) ─────────
  if (p.layout === "tabular") {
    const W = 600;
    const H_BOX = 206;
    const els: string[] = [];

    // Left Column (0..158)
    els.push(`<text x="12" y="30" font-family="${font}" font-size="22" font-weight="900" fill="${ink}">Nutrition</text>`);
    els.push(`<text x="12" y="52" font-family="${font}" font-size="22" font-weight="900" fill="${ink}">Facts</text>`);
    els.push(`<rect x="12" y="60" width="136" height="1.5" fill="${ink}" />`);
    const tabServings = n.servingsPerContainer.trim() || "1";
    const tabServSizeLines = wrapText(n.servingSize.trim() || "1 serving", 18).slice(0, 2);
    els.push(`<text x="12" y="74" font-family="${font}" font-size="10.2" font-weight="500" fill="${ink}">${escapeXml(tabServings)} servings per container</text>`);
    els.push(`<text x="12" y="88" font-family="${font}" font-size="10.8" font-weight="800" fill="${ink}">Serving size</text>`);
    tabServSizeLines.forEach((sLn, sIdx) => {
      els.push(`<text x="12" y="${101 + sIdx * 12}" font-family="${font}" font-size="10.5" font-weight="700" fill="${ink}">${escapeXml(sLn)}</text>`);
    });
    const tabBarY = tabServSizeLines.length > 1 ? 120 : 112;
    els.push(`<rect x="12" y="${tabBarY}" width="136" height="6" fill="${ink}" />`);
    els.push(`<text x="12" y="${tabBarY + 24}" font-family="${font}" font-size="15" font-weight="900" fill="${ink}">Calories</text>`);
    els.push(`<text x="148" y="${tabBarY + 38}" font-family="${font}" font-size="34" font-weight="900" fill="${ink}" text-anchor="end">${cal}</text>`);
    els.push(`<text x="12" y="${tabBarY + 54}" font-family="${font}" font-size="9.5" font-weight="500" fill="${ink}">per serving</text>`);

    // Column dividers
    els.push(`<rect x="158" y="10" width="1.5" height="${H_BOX - 16}" fill="${ink}" />`);
    els.push(`<rect x="376" y="10" width="1.5" height="${H_BOX - 16}" fill="${ink}" />`);

    // Middle Column (166..368)
    const c2x = 166;
    const c2r = 368;
    els.push(`<text x="${c2x}" y="24" font-family="${font}" font-size="10" font-weight="800" fill="${ink}">Amount/serving</text>`);
    els.push(`<text x="${c2r}" y="24" font-family="${font}" font-size="10" font-weight="800" fill="${ink}" text-anchor="end">% DV*</text>`);
    els.push(`<rect x="${c2x}" y="29" width="${c2r - c2x}" height="5" fill="${ink}" />`);

    const midRows: Array<{ label: string; val: string; dv: string; bold?: boolean; indent?: number }> = [
      { label: "Total Fat", val: `${tFat}g`, dv: `${dvFat}%`, bold: true },
      { label: "Sat. Fat", val: `${sFat}g`, dv: `${dvSFat}%`, indent: 10 },
      { label: "Trans Fat", val: `${trFat}g`, dv: "", indent: 10 },
      { label: "Cholesterol", val: `${chol}mg`, dv: `${dvChol}%`, bold: true },
      { label: "Sodium", val: `${sod}mg`, dv: `${dvSod}%`, bold: true },
    ];
    let my = 48;
    midRows.forEach((r) => {
      els.push(`<text x="${c2x + (r.indent ?? 0)}" y="${my}" font-family="${font}" font-size="11" font-weight="${r.bold ? "800" : "500"}" fill="${ink}">${escapeXml(r.label)} <tspan font-weight="400">${escapeXml(r.val)}</tspan></text>`);
      if (r.dv) {
        els.push(`<text x="${c2r}" y="${my}" font-family="${font}" font-size="11" font-weight="800" fill="${ink}" text-anchor="end">${escapeXml(r.dv)}</text>`);
      }
      els.push(`<rect x="${c2x}" y="${my + 6}" width="${c2r - c2x}" height="1" fill="${ink}" />`);
      my += 24;
    });
    els.push(`<text x="${c2x}" y="${my + 4}" font-family="${font}" font-size="9.5" font-weight="500" fill="${ink}">Vit. D ${dvVitD}% • Calcium ${dvCalc}%</text>`);
    els.push(`<text x="${c2x}" y="${my + 18}" font-family="${font}" font-size="9.5" font-weight="500" fill="${ink}">Iron ${dvIron}% • Potas. ${dvPot}%</text>`);

    // Right Column (384..588)
    const c3x = 384;
    const c3r = 588;
    els.push(`<text x="${c3x}" y="24" font-family="${font}" font-size="10" font-weight="800" fill="${ink}">Amount/serving</text>`);
    els.push(`<text x="${c3r}" y="24" font-family="${font}" font-size="10" font-weight="800" fill="${ink}" text-anchor="end">% DV*</text>`);
    els.push(`<rect x="${c3x}" y="29" width="${c3r - c3x}" height="5" fill="${ink}" />`);

    const rightRows: Array<{ label: string; val: string; dv: string; bold?: boolean; indent?: number }> = [
      { label: "Total Carb.", val: `${carb}g`, dv: `${dvCarb}%`, bold: true },
      { label: "Dietary Fiber", val: `${fib}g`, dv: `${dvFib}%`, indent: 10 },
      { label: "Total Sugars", val: `${sug}g`, dv: "", indent: 10 },
      { label: "Incl. Added Sugars", val: `${addSug}g`, dv: `${dvAddSug}%`, indent: 18 },
      { label: "Protein", val: `${prot}g`, dv: n.showProteinDv ? `${dvProt}%` : "", bold: true },
    ];
    let ry = 48;
    rightRows.forEach((r) => {
      els.push(`<text x="${c3x + (r.indent ?? 0)}" y="${ry}" font-family="${font}" font-size="11" font-weight="${r.bold ? "800" : "500"}" fill="${ink}">${escapeXml(r.label)} <tspan font-weight="400">${escapeXml(r.val)}</tspan></text>`);
      if (r.dv) {
        els.push(`<text x="${c3r}" y="${ry}" font-family="${font}" font-size="11" font-weight="800" fill="${ink}" text-anchor="end">${escapeXml(r.dv)}</text>`);
      }
      els.push(`<rect x="${c3x}" y="${ry + 6}" width="${c3r - c3x}" height="1" fill="${ink}" />`);
      ry += 24;
    });
    els.push(`<text x="${c3x}" y="${ry + 4}" font-family="${font}" font-size="8.6" font-weight="400" fill="${ink}">* % DV = % Daily Value (2,000 cal diet)</text>`);

    const outerEls: string[] = [];
    if (!p.transparentBg) {
      outerEls.push(`<rect x="0" y="0" width="${W}" height="FOOTER_H_PLACEHOLDER" fill="${bg}" />`);
    }
    outerEls.push(`<rect x="5" y="5" width="${W - 10}" height="${H_BOX - 6}" fill="none" stroke="${ink}" stroke-width="2" />`);
    outerEls.push(...els);

    let finalY = H_BOX + 10;
    footerBlocks.forEach((blk) => {
      wrapText(blk, 96).forEach((ln) => {
        outerEls.push(`<text x="6" y="${finalY + 8}" font-family="${font}" font-size="9.8" font-weight="${ln.startsWith("CONTAINS:") ? "700" : "500"}" fill="${ink}">${escapeXml(ln)}</text>`);
        finalY += 12.5;
      });
      finalY += 3;
    });

    const totalH = Math.ceil(finalY + 4);
    const heightMm = Number(((totalH / W) * p.widthMm).toFixed(2));
    const body = outerEls.join("\n  ").replace("FOOTER_H_PLACEHOLDER", String(totalH));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${p.widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${W} ${totalH}">\n  ${body}\n</svg>`;
    return { svg, widthMm: p.widthMm, heightMm, vbW: W, vbH: totalH };
  }

  // ── 4. NUTRITION FACTS — STANDARD VERTICAL (21 CFR 101.9) ────────────────
  const W = 310;
  const pad = 12;
  const innerW = W - pad * 2;
  const els: string[] = [];
  let y = 12;

  const addRect = (x: number, ry: number, rw: number, rh: number) => {
    els.push(`<rect x="${x}" y="${ry}" width="${rw}" height="${rh}" fill="${ink}" />`);
  };

  // Title
  y += 30;
  els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="33" font-weight="900" fill="${ink}" letter-spacing="-0.7">Nutrition Facts</text>`);
  y += 7;
  addRect(pad, y, innerW, 1.2);
  y += 16;

  // Servings
  els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="13.5" font-weight="400" fill="${ink}">${escapeXml(n.servingsPerContainer.trim() || "1")} servings per container</text>`);
  y += 19;
  const vertServStr = n.servingSize.trim() || "1 serving";
  const vertServFont = Math.max(10.5, Math.min(15.5, Math.floor(175 / (Math.max(1, vertServStr.length) * 0.56))));
  els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="15.5" font-weight="800" fill="${ink}">Serving size</text>`);
  els.push(`<text x="${W - pad}" y="${y}" font-family="${font}" font-size="${vertServFont}" font-weight="800" fill="${ink}" text-anchor="end">${escapeXml(vertServStr)}</text>`);
  y += 8;
  addRect(pad, y, innerW, 11);
  y += 23;

  // Calories
  els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="11.5" font-weight="800" fill="${ink}">Amount per serving</text>`);
  y += 26;
  els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="25" font-weight="900" fill="${ink}">Calories</text>`);
  els.push(`<text x="${W - pad}" y="${y + 2}" font-family="${font}" font-size="39" font-weight="900" fill="${ink}" text-anchor="end">${cal}</text>`);
  y += 10;
  addRect(pad, y, innerW, 5.5);
  y += 18;

  // % Daily Value*
  els.push(`<text x="${W - pad}" y="${y}" font-family="${font}" font-size="11.5" font-weight="800" fill="${ink}" text-anchor="end">% Daily Value*</text>`);
  y += 6;
  addRect(pad, y, innerW, 1);

  const macroRows: Array<{
    label: string;
    italicPrefix?: string;
    val: string;
    dv?: string;
    bold?: boolean;
    indent?: number;
    thickBottom?: boolean;
  }> = [
    { label: "Total Fat", val: `${tFat}g`, dv: `${dvFat}%`, bold: true },
    { label: "Saturated Fat", val: `${sFat}g`, dv: `${dvSFat}%`, indent: 16 },
    { italicPrefix: "Trans", label: " Fat", val: `${trFat}g`, indent: 16 },
    { label: "Cholesterol", val: `${chol}mg`, dv: `${dvChol}%`, bold: true },
    { label: "Sodium", val: `${sod}mg`, dv: `${dvSod}%`, bold: true },
    { label: "Total Carbohydrate", val: `${carb}g`, dv: `${dvCarb}%`, bold: true },
    { label: "Dietary Fiber", val: `${fib}g`, dv: `${dvFib}%`, indent: 16 },
    { label: "Total Sugars", val: `${sug}g`, indent: 16 },
    { label: `Includes ${addSug}g Added Sugars`, val: "", dv: `${dvAddSug}%`, indent: 30 },
    { label: "Protein", val: `${prot}g`, dv: n.showProteinDv ? `${dvProt}%` : undefined, bold: true, thickBottom: true },
  ];

  macroRows.forEach((row) => {
    y += 17;
    const xPos = pad + (row.indent ?? 0);
    if (row.italicPrefix) {
      els.push(
        `<text x="${xPos}" y="${y}" font-family="${font}" font-size="13" font-weight="400" fill="${ink}"><tspan font-style="italic">${row.italicPrefix}</tspan>${escapeXml(row.label)} ${escapeXml(row.val)}</text>`
      );
    } else if (row.bold) {
      els.push(
        `<text x="${xPos}" y="${y}" font-family="${font}" font-size="13" font-weight="800" fill="${ink}">${escapeXml(row.label)} <tspan font-weight="400">${escapeXml(row.val)}</tspan></text>`
      );
    } else {
      els.push(
        `<text x="${xPos}" y="${y}" font-family="${font}" font-size="13" font-weight="400" fill="${ink}">${escapeXml(row.label)}${row.val ? " " + escapeXml(row.val) : ""}</text>`
      );
    }
    if (row.dv !== undefined) {
      els.push(`<text x="${W - pad}" y="${y}" font-family="${font}" font-size="13" font-weight="800" fill="${ink}" text-anchor="end">${escapeXml(row.dv)}</text>`);
    }
    y += 6;
    if (row.thickBottom) {
      addRect(pad, y, innerW, 11);
      y += 10;
    } else {
      addRect(pad + (row.indent ? Math.min(row.indent, 16) : 0), y, innerW - (row.indent ? Math.min(row.indent, 16) : 0), 1);
    }
  });

  // Micronutrients
  const microRows = [
    { label: `Vitamin D ${vitD}mcg`, dv: `${dvVitD}%` },
    { label: `Calcium ${calc}mg`, dv: `${dvCalc}%` },
    { label: `Iron ${iron}mg`, dv: `${dvIron}%` },
    { label: `Potassium ${pot}mg`, dv: `${dvPot}%`, last: true },
  ];

  microRows.forEach((m) => {
    y += 17;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="12.5" font-weight="400" fill="${ink}">${escapeXml(m.label)}</text>`);
    els.push(`<text x="${W - pad}" y="${y}" font-family="${font}" font-size="12.5" font-weight="400" fill="${ink}" text-anchor="end">${escapeXml(m.dv)}</text>`);
    y += 6;
    addRect(pad, y, innerW, m.last ? 5 : 1);
    if (m.last) y += 4;
  });

  // Footnote
  y += 13;
  const footnoteLines = [
    "* The % Daily Value (DV) tells you how much a nutrient in",
    "  a serving of food contributes to a daily diet. 2,000 calories",
    "  a day is used for general nutrition advice.",
  ];
  footnoteLines.forEach((ln) => {
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="9.6" font-weight="400" fill="${ink}">${escapeXml(ln)}</text>`);
    y += 12;
  });

  const boxBottom = y + 2;
  const outerEls: string[] = [];
  if (!p.transparentBg) {
    outerEls.push(`<rect x="0" y="0" width="${W}" height="FOOTER_H_PLACEHOLDER" fill="${bg}" />`);
  }
  outerEls.push(`<rect x="5" y="5" width="${W - 10}" height="${boxBottom - 5}" fill="none" stroke="${ink}" stroke-width="2" />`);
  outerEls.push(...els);

  let finalY = boxBottom + 10;
  footerBlocks.forEach((blk) => {
    wrapText(blk, 48).forEach((ln) => {
      outerEls.push(`<text x="6" y="${finalY + 8}" font-family="${font}" font-size="9.8" font-weight="${ln.startsWith("CONTAINS:") ? "700" : "500"}" fill="${ink}">${escapeXml(ln)}</text>`);
      finalY += 12.5;
    });
    finalY += 4;
  });

  const totalH = Math.ceil(finalY + 4);
  const heightMm = Number(((totalH / W) * p.widthMm).toFixed(2));
  const body = outerEls.join("\n  ").replace("FOOTER_H_PLACEHOLDER", String(totalH));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${p.widthMm}mm" height="${heightMm}mm" viewBox="0 0 ${W} ${totalH}">\n  ${body}\n</svg>`;
  return { svg, widthMm: p.widthMm, heightMm, vbW: W, vbH: totalH };
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function NutritionLabelGeneratorClient({ children }: { children?: React.ReactNode }) {
  useTrackTool("nutrition-label-generator", "print");

  const [mode, setMode] = useState<PanelMode>("nutrition");
  const [layout, setLayout] = useState<NutritionLayout>("vertical");
  const [nutrition, setNutrition] = useState<NutritionData>(DEFAULT_NUTRITION);
  const [applyFdaRounding, setApplyFdaRounding] = useState(true);

  const [suppServingsPerContainer, setSuppServingsPerContainer] = useState("30");
  const [suppServingSize, setSuppServingSize] = useState("2 Vegetarian Capsules");
  const [suppRows, setSuppRows] = useState<SupplementRow[]>(DEFAULT_SUPPLEMENT_ROWS);

  const [ingredients, setIngredients] = useState(
    "Organic Rolled Oats, Whey Protein Isolate, Almond Butter, Chicory Root Fiber, Dark Chocolate Chips (Unsweetened Chocolate, Cane Sugar, Cocoa Butter), Sea Salt, Natural Vanilla Flavor."
  );
  const [allergens, setAllergens] = useState<string[]>(["Milk", "Tree Nuts"]);

  // Print size & Recolor studio
  const [widthMm, setWidthMm] = useState<number>(62);
  const [inkColor, setInkColor] = useState<string>("#000000");
  const [bgColor, setBgColor] = useState<string>("#FFFFFF");
  const [transparentBg, setTransparentBg] = useState<boolean>(false);

  // OpenFoodFacts optional lookup
  const [barcodeInput, setBarcodeInput] = useState<string>("");
  const [lookupState, setLookupState] = useState<"idle" | "loading" | "ok" | "err">("idle");
  const [lookupMsg, setLookupMsg] = useState<string>("");

  // Export & race-guard refs
  const lookupAbortRef = useRef<AbortController | null>(null);
  const lookupTokenRef = useRef<number>(0);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  useEffect(() => () => { lookupAbortRef.current?.abort(); }, []);

  const updateNut = useCallback(<K extends keyof NutritionData>(key: K, val: NutritionData[K]) => {
    setNutrition((prev) => ({ ...prev, [key]: val }));
  }, []);

  const toggleAllergen = useCallback((item: string) => {
    setAllergens((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  }, []);

  const applyPreset = useCallback((preset: "protein" | "coffee" | "candy" | "multi" | "electro") => {
    setExportErr(null);
    if (preset === "protein") {
      setMode("nutrition");
      setLayout("vertical");
      setWidthMm(62);
      setNutrition(DEFAULT_NUTRITION);
      setIngredients("Organic Rolled Oats, Whey Protein Isolate, Almond Butter, Chicory Root Fiber, Dark Chocolate Chips, Sea Salt.");
      setAllergens(["Milk", "Tree Nuts"]);
    } else if (preset === "coffee") {
      setMode("nutrition");
      setLayout("tabular");
      setWidthMm(110);
      setNutrition({
        servingsPerContainer: "1",
        servingSize: "1 can (355mL)",
        calories: 15,
        totalFat: 0,
        saturatedFat: 0,
        transFat: 0,
        cholesterol: 0,
        sodium: 35,
        totalCarb: 3,
        dietaryFiber: 0,
        totalSugars: 0,
        addedSugars: 0,
        protein: 1,
        showProteinDv: false,
        vitaminD: 0,
        calcium: 20,
        iron: 0,
        potassium: 280,
      });
      setIngredients("Filtered Water, Organic Arabica Cold Brew Coffee, Natural Caramel Flavor.");
      setAllergens([]);
    } else if (preset === "candy") {
      setMode("nutrition");
      setLayout("linear");
      setWidthMm(85);
      setNutrition({
        servingsPerContainer: "1",
        servingSize: "1 mini pack (24g)",
        calories: 90,
        totalFat: 0,
        saturatedFat: 0,
        transFat: 0,
        cholesterol: 0,
        sodium: 15,
        totalCarb: 22,
        dietaryFiber: 0,
        totalSugars: 14,
        addedSugars: 14,
        protein: 0,
        showProteinDv: false,
        vitaminD: 0,
        calcium: 0,
        iron: 0,
        potassium: 10,
      });
      setIngredients("Organic Cane Sugar, Tapioca Syrup, Pectin, Citric Acid, Natural Berry Flavors, Vegetable Juice (Color).");
      setAllergens([]);
    } else if (preset === "multi") {
      setMode("supplement");
      setWidthMm(64);
      setSuppServingsPerContainer("30");
      setSuppServingSize("2 Vegetarian Capsules");
      setSuppRows(DEFAULT_SUPPLEMENT_ROWS);
      setIngredients("Hypromellose (Vegetarian Capsule), Organic Rice Hull Concentrate.");
      setAllergens([]);
    } else if (preset === "electro") {
      setMode("supplement");
      setWidthMm(64);
      setSuppServingsPerContainer("30");
      setSuppServingSize("1 Stick Pack (6.2g)");
      setSuppRows([
        { id: "e1", name: "Sodium", source: "from Pink Himalayan Salt", amount: "1000", unit: "mg", dv: "43" },
        { id: "e2", name: "Potassium", source: "as Potassium Chloride", amount: "200", unit: "mg", dv: "4" },
        { id: "e3", name: "Magnesium", source: "as Magnesium Malate", amount: "60", unit: "mg", dv: "14" },
        { id: "e4", name: "Vitamin C", source: "as Ascorbic Acid", amount: "90", unit: "mg", dv: "100" },
      ]);
      setIngredients("Citric Acid, Natural Citrus Flavor, Organic Stevia Leaf Extract.");
      setAllergens([]);
    }
  }, []);

  const handleBarcodeLookup = useCallback(async () => {
    const digits = barcodeInput.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 14) {
      setLookupState("err");
      setLookupMsg("Enter a valid 8–14 digit UPC or EAN barcode.");
      return;
    }
    lookupAbortRef.current?.abort();
    const ctrl = new AbortController();
    lookupAbortRef.current = ctrl;
    const reqToken = ++lookupTokenRef.current;
    setLookupState("loading");
    setLookupMsg("Fetching public OpenFoodFacts record...");
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(digits)}.json?fields=product_name,serving_size,ingredients_text,nutriments`,
        { signal: ctrl.signal }
      );
      if (reqToken !== lookupTokenRef.current) return;
      if (!res.ok) throw new Error("Product not found in OpenFoodFacts.");
      const data = await res.json();
      if (reqToken !== lookupTokenRef.current) return;
      if (data?.status !== 1 || !data?.product) {
        throw new Error("No nutrition record found for this barcode.");
      }
      const nut = data.product.nutriments || {};
      const pick = (k1: string, k2: string) => {
        const v = Number(nut[k1] ?? nut[k2] ?? 0);
        return Number.isFinite(v) && v >= 0 ? Math.min(v, 50000) : 0;
      };
      setMode("nutrition");
      setNutrition((prev) => ({
        ...prev,
        servingSize: typeof data.product.serving_size === "string" && data.product.serving_size.trim()
          ? data.product.serving_size.trim().slice(0, 40)
          : "100g (per 100g)",
        calories: Math.round(pick("energy-kcal_serving", "energy-kcal_100g")),
        totalFat: Math.round(pick("fat_serving", "fat_100g") * 10) / 10,
        saturatedFat: Math.round(pick("saturated-fat_serving", "saturated-fat_100g") * 10) / 10,
        transFat: Math.round(pick("trans-fat_serving", "trans-fat_100g") * 10) / 10,
        cholesterol: Math.round(pick("cholesterol_serving", "cholesterol_100g") * 1000),
        sodium: Math.round(pick("sodium_serving", "sodium_100g") * 1000),
        totalCarb: Math.round(pick("carbohydrates_serving", "carbohydrates_100g") * 10) / 10,
        dietaryFiber: Math.round(pick("fiber_serving", "fiber_100g") * 10) / 10,
        totalSugars: Math.round(pick("sugars_serving", "sugars_100g") * 10) / 10,
        protein: Math.round(pick("proteins_serving", "proteins_100g") * 10) / 10,
        calcium: Math.round(pick("calcium_serving", "calcium_100g") * 1000),
        iron: Math.round(pick("iron_serving", "iron_100g") * 1000 * 10) / 10,
        potassium: Math.round(pick("potassium_serving", "potassium_100g") * 1000),
      }));
      if (typeof data.product.ingredients_text === "string" && data.product.ingredients_text.trim()) {
        setIngredients(data.product.ingredients_text.trim().slice(0, 600));
      }
      setLookupState("ok");
      setLookupMsg(`Imported "${(data.product.product_name || digits).slice(0, 48)}" — verify values before printing.`);
    } catch (err) {
      if (reqToken !== lookupTokenRef.current) return;
      setLookupState("err");
      setLookupMsg(err instanceof Error && err.name === "AbortError" ? "Lookup timed out (8s). Enter values manually." : (err instanceof Error ? err.message : "Lookup failed."));
    } finally {
      clearTimeout(timer);
    }
  }, [barcodeInput]);

  const built = useMemo(
    () =>
      buildLabelSvg({
        mode,
        layout,
        nutrition,
        applyFdaRounding,
        suppServingsPerContainer,
        suppServingSize,
        suppRows,
        ingredients,
        allergens,
        widthMm: clampNum(widthMm, 30, 180),
        inkColor,
        bgColor,
        transparentBg,
      }),
    [
      mode,
      layout,
      nutrition,
      applyFdaRounding,
      suppServingsPerContainer,
      suppServingSize,
      suppRows,
      ingredients,
      allergens,
      widthMm,
      inkColor,
      bgColor,
      transparentBg,
    ]
  );

  // Live FDA & Print Compliance Diagnostics
  const compliance = useMemo(() => {
    const notes: Array<{ level: "ok" | "warn" | "err"; text: string }> = [];
    const ratio = contrastRatio(inkColor, bgColor);
    const inkLum = relativeLuminance(inkColor);
    const bgLum = relativeLuminance(bgColor);

    if (!transparentBg && ratio < 4.5) {
      notes.push({
        level: "err",
        text: `Low ink contrast (${ratio.toFixed(1)}:1). FDA 21 CFR 101.9(d) requires high-contrast ink for legibility — aim for ≥ 7:1.`,
      });
    } else if (!transparentBg && inkLum > bgLum) {
      notes.push({
        level: "warn",
        text: `Inverted light-on-dark substrate (${ratio.toFixed(1)}:1). Confirm opaque white-ink trapping on dark pouches; standard FDA preference is dark ink on white/neutral stock.`,
      });
    } else if (!transparentBg && (safeHex(inkColor, "#000000") !== "#000000" || safeHex(bgColor, "#FFFFFF") !== "#FFFFFF")) {
      notes.push({
        level: "ok",
        text: `Custom high-contrast theme (${ratio.toFixed(1)}:1). Convert to 100% single-ink (K-only or Spot) in Illustrator before press output.`,
      });
    }

    const minRecWidth = mode === "nutrition" && layout === "tabular" ? 85 : mode === "nutrition" && layout === "linear" ? 65 : 46;
    if (widthMm < minRecWidth) {
      notes.push({
        level: "warn",
        text: `Physical width (${widthMm} mm) is narrower than recommended (${minRecWidth} mm+) — fine footnote text may drop below FDA 6 pt minimum.`,
      });
    }

    if (mode === "nutrition") {
      if (nutrition.addedSugars > nutrition.totalSugars) {
        notes.push({
          level: "err",
          text: `Added Sugars (${nutrition.addedSugars}g) cannot exceed Total Sugars (${nutrition.totalSugars}g).`,
        });
      }
      if (nutrition.saturatedFat + nutrition.transFat > nutrition.totalFat + 0.5) {
        notes.push({
          level: "warn",
          text: `Saturated + Trans Fat (${(nutrition.saturatedFat + nutrition.transFat).toFixed(1)}g) exceeds Total Fat (${nutrition.totalFat}g).`,
        });
      }
      if (nutrition.dietaryFiber + nutrition.totalSugars > nutrition.totalCarb + 1) {
        notes.push({
          level: "warn",
          text: `Dietary Fiber + Total Sugars (${(nutrition.dietaryFiber + nutrition.totalSugars).toFixed(1)}g) exceeds Total Carbohydrate (${nutrition.totalCarb}g).`,
        });
      }
      const estCal = nutrition.totalFat * 9 + nutrition.totalCarb * 4 + nutrition.protein * 4;
      if (nutrition.calories > 0 && Math.abs(estCal - nutrition.calories) > Math.max(35, nutrition.calories * 0.25)) {
        notes.push({
          level: "warn",
          text: `Calorie check: 4-4-9 macro estimate is ~${Math.round(estCal)} kcal vs declared ${nutrition.calories} kcal (verify fiber/sugar alcohol deductions).`,
        });
      }
    } else {
      const activeRows = suppRows.filter((r) => r.name.trim()).length;
      if (activeRows === 0) {
        notes.push({ level: "err", text: "Add at least one dietary ingredient row for a valid Supplement Facts panel." });
      }
    }

    const hasErr = notes.some((x) => x.level === "err");
    const hasWarn = notes.some((x) => x.level === "warn");
    if (notes.length === 0) {
      notes.push({
        level: "ok",
        text: `FDA Print Ready · ${built.widthMm} × ${built.heightMm} mm · Contrast ${ratio.toFixed(1)}:1 · Exact vector SVG.`,
      });
    }
    return { status: hasErr ? "err" : hasWarn ? "warn" : "ok", notes, ratio };
  }, [inkColor, bgColor, transparentBg, widthMm, mode, layout, nutrition, suppRows, built.widthMm, built.heightMm]);

  const isNonStandardColors =
    safeHex(inkColor, "#000000") !== "#000000" ||
    safeHex(bgColor, "#FFFFFF") !== "#FFFFFF" ||
    transparentBg;

  // ── Exports ───────────────────────────────────────────────────────────────

  const downloadSvg = useCallback(() => {
    const blob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purstech-${mode}-${layout}-${built.widthMm}mm.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [built.svg, built.widthMm, mode, layout]);

  const copySvg = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(built.svg);
      setCopiedSvg(true);
      setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      setExportErr("Clipboard access blocked by browser.");
    }
  }, [built.svg]);

  const renderSvgToPngBlob = useCallback(async (forceOpaqueForPdf = false): Promise<{ blob: Blob; pxW: number; pxH: number }> => {
    const pxW = Math.min(4096, Math.max(600, Math.round((built.widthMm / 25.4) * 300)));
    const pxH = Math.min(4096, Math.max(200, Math.round((built.heightMm / 25.4) * 300)));
    const svgBlob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Failed to rasterize SVG."));
        el.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = pxW;
      canvas.height = pxH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");
      const needsPdfBg = forceOpaqueForPdf && transparentBg && relativeLuminance(inkColor) > 0.55;
      if (!transparentBg || needsPdfBg) {
        ctx.fillStyle = safeHex(bgColor, "#FFFFFF");
        ctx.fillRect(0, 0, pxW, pxH);
      }
      ctx.drawImage(img, 0, 0, pxW, pxH);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encoding failed."))), "image/png");
      });
      return { blob, pxW, pxH };
    } finally {
      URL.revokeObjectURL(url);
    }
  }, [built.svg, built.widthMm, built.heightMm, transparentBg, bgColor, inkColor]);

  const downloadPng = useCallback(async () => {
    setExporting("png");
    setExportErr(null);
    try {
      const { blob } = await renderSvgToPngBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-${mode}-${layout}-300dpi.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PNG export failed.");
    } finally {
      setExporting(null);
    }
  }, [renderSvgToPngBlob, mode, layout]);

  const downloadPdf = useCallback(async () => {
    setExporting("pdf");
    setExportErr(null);
    try {
      const { blob } = await renderSvgToPngBlob(true);
      const pngBytes = new Uint8Array(await blob.arrayBuffer());
      const { PDFDocument } = await import("pdf-lib");
      const pdfDoc = await PDFDocument.create();
      const ptW = (built.widthMm / 25.4) * 72;
      const ptH = (built.heightMm / 25.4) * 72;
      const marginPt = 18; // 0.25 in bleed/margin frame
      const page = pdfDoc.addPage([ptW + marginPt * 2, ptH + marginPt * 2]);
      const pngImg = await pdfDoc.embedPng(pngBytes);
      page.drawImage(pngImg, { x: marginPt, y: marginPt, width: ptW, height: ptH });
      const pdfBytes = await pdfDoc.save();
      const outBlob = new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(outBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-${mode}-${layout}-${built.widthMm}mm.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PDF export failed.");
    } finally {
      setExporting(null);
    }
  }, [renderSvgToPngBlob, built.widthMm, built.heightMm, mode, layout]);

  const addSupplementRow = () => {
    if (suppRows.length >= 20) return;
    setSuppRows((prev) => [
      ...prev,
      { id: `s_${Date.now()}`, name: "New Ingredient", source: "", amount: "100", unit: "mg", dv: "" },
    ]);
  };

  const updateSupplementRow = (id: string, field: keyof SupplementRow, value: string) => {
    setSuppRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const removeSupplementRow = (id: string) => {
    setSuppRows((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">
      {/* Sticky PursTech Navbar */}
      <nav className="sticky top-0 z-50 bg-[#0A0A14]/90 backdrop-blur-md border-b border-white/5 h-16 flex items-center px-4">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog</Link>
            <Link href="/about" className="hover:text-white transition-colors hidden sm:inline">About</Link>
            <Link href="/contact" className="hover:text-white transition-colors hidden sm:inline">Contact</Link>
            <Link
              href="/blog/fda-nutrition-supplement-facts-label-guide"
              className="text-[#00D4FF] hover:text-white font-semibold transition-colors"
            >
              Guides 📖
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8 flex-1 w-full min-w-0">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-6 flex flex-wrap items-center gap-1.5">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span>/</span>
          <Link href="/tools" className="hover:text-white transition-colors">Tools</Link>
          <span>/</span>
          <Link href="/categories/print" className="hover:text-white transition-colors">Print &amp; Packaging</Link>
          <span>/</span>
          <span className="text-gray-300">Nutrition &amp; Supplement Facts Studio</span>
        </nav>

        {/* Server-rendered Hero */}
        {children}

        {/* Mode Switcher + Presets Bar */}
        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4 mb-6 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("nutrition")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                mode === "nutrition"
                  ? "bg-[#6C3AFF] text-white shadow-lg shadow-[#6C3AFF]/25"
                  : "bg-[#1A1A2E] text-gray-300 hover:text-white border border-white/10"
              }`}
            >
              🥗 Nutrition Facts (21 CFR 101.9)
            </button>
            <button
              type="button"
              onClick={() => setMode("supplement")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                mode === "supplement"
                  ? "bg-[#6C3AFF] text-white shadow-lg shadow-[#6C3AFF]/25"
                  : "bg-[#1A1A2E] text-gray-300 hover:text-white border border-white/10"
              }`}
            >
              💊 Supplement Facts (21 CFR 101.36)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-gray-500 mr-1 font-semibold">Presets:</span>
            <button type="button" onClick={() => applyPreset("protein")} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300">Protein Bar</button>
            <button type="button" onClick={() => applyPreset("coffee")} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300">Cold Brew (Tabular)</button>
            <button type="button" onClick={() => applyPreset("candy")} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300">Mini Pack (Linear)</button>
            <button type="button" onClick={() => applyPreset("multi")} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300">Multivitamin</button>
            <button type="button" onClick={() => applyPreset("electro")} className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300">Electrolytes</button>
          </div>
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT CONTROLS (7 cols) */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            {/* Optional OpenFoodFacts Barcode Pre-fill */}
            {mode === "nutrition" && (
              <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#00D4FF]">
                    Optional · OpenFoodFacts Barcode Pre-Fill
                  </h2>
                  <span className="text-[11px] text-gray-400">Free Instant Lookup · Private</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    placeholder="Enter UPC/EAN barcode (e.g. 0737628064502)"
                    className="flex-1 min-w-0 bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[#6C3AFF]"
                  />
                  <button
                    type="button"
                    disabled={lookupState === "loading"}
                    onClick={handleBarcodeLookup}
                    className="px-4 py-2 rounded-xl bg-[#1E1E32] hover:bg-[#6C3AFF] text-xs font-bold text-white transition-colors disabled:opacity-50 flex-shrink-0"
                  >
                    {lookupState === "loading" ? "Looking up..." : "Lookup"}
                  </button>
                </div>
                {lookupMsg && (
                  <p className={`text-[11px] mt-2 ${lookupState === "err" ? "text-amber-400" : "text-emerald-400"}`}>
                    {lookupMsg}
                  </p>
                )}
              </div>
            )}

            {/* 1. Layout & Serving Info */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">
                  1. {mode === "nutrition" ? "Layout & Serving Info" : "Supplement Serving Info"}
                </h2>
                {mode === "nutrition" && (
                  <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyFdaRounding}
                      onChange={(e) => setApplyFdaRounding(e.target.checked)}
                      className="accent-[#6C3AFF]"
                    />
                    Apply FDA 21 CFR 101.9 Rounding
                  </label>
                )}
              </div>

              {mode === "nutrition" && (
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "vertical", label: "Standard Vertical", sub: "Full packages" },
                      { id: "tabular", label: "Tabular (Horiz.)", sub: "≤ 40 sq in" },
                      { id: "linear", label: "Linear (String)", sub: "≤ 12 sq in" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setLayout(opt.id);
                        setWidthMm(opt.id === "tabular" ? 110 : opt.id === "linear" ? 85 : 62);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        layout === opt.id
                          ? "bg-[#6C3AFF]/20 border-[#6C3AFF] text-white"
                          : "bg-[#0A0A14] border-white/10 text-gray-400 hover:border-white/20"
                      }`}
                    >
                      <div className="text-xs font-bold">{opt.label}</div>
                      <div className="text-[10px] text-gray-400">{opt.sub}</div>
                    </button>
                  ))}
                </div>
              )}

              {mode === "nutrition" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Servings Per Container</label>
                    <input
                      type="text"
                      value={nutrition.servingsPerContainer}
                      onChange={(e) => updateNut("servingsPerContainer", e.target.value.slice(0, 24))}
                      className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Serving Size</label>
                    <input
                      type="text"
                      value={nutrition.servingSize}
                      onChange={(e) => updateNut("servingSize", e.target.value.slice(0, 32))}
                      className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Calories (kcal)</label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={nutrition.calories}
                      onChange={(e) => updateNut("calories", clampNum(Number(e.target.value), 0, 10000))}
                      className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Serving Size</label>
                    <input
                      type="text"
                      value={suppServingSize}
                      onChange={(e) => setSuppServingSize(e.target.value.slice(0, 36))}
                      className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Servings Per Container</label>
                    <input
                      type="text"
                      value={suppServingsPerContainer}
                      onChange={(e) => setSuppServingsPerContainer(e.target.value.slice(0, 24))}
                      className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 2. Nutrients OR Supplement Ingredients */}
            {mode === "nutrition" ? (
              <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
                <h2 className="text-sm font-extrabold text-white">2. Macronutrients &amp; Mandatory Micronutrients</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {(
                    [
                      ["Total Fat (g)", "totalFat", 0.5],
                      ["Saturated Fat (g)", "saturatedFat", 0.5],
                      ["Trans Fat (g)", "transFat", 0.5],
                      ["Cholesterol (mg)", "cholesterol", 5],
                      ["Sodium (mg)", "sodium", 5],
                      ["Total Carbs (g)", "totalCarb", 1],
                      ["Dietary Fiber (g)", "dietaryFiber", 1],
                      ["Total Sugars (g)", "totalSugars", 1],
                      ["Added Sugars (g)", "addedSugars", 1],
                      ["Protein (g)", "protein", 1],
                      ["Vitamin D (mcg)", "vitaminD", 0.5],
                      ["Calcium (mg)", "calcium", 10],
                      ["Iron (mg)", "iron", 0.1],
                      ["Potassium (mg)", "potassium", 10],
                    ] as const
                  ).map(([label, key, step]) => (
                    <div key={key}>
                      <label className="block text-[11px] text-gray-400 mb-1">{label}</label>
                      <input
                        type="number"
                        min={0}
                        max={20000}
                        step={step}
                        value={nutrition[key]}
                        onChange={(e) => updateNut(key, clampNum(Number(e.target.value), 0, 20000))}
                        className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                      />
                    </div>
                  ))}
                  <div className="flex items-end pb-1">
                    <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={nutrition.showProteinDv}
                        onChange={(e) => updateNut("showProteinDv", e.target.checked)}
                        className="accent-[#6C3AFF]"
                      />
                      Show Protein % DV
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-white">2. Dietary Ingredients (21 CFR 101.36)</h2>
                  <button
                    type="button"
                    onClick={addSupplementRow}
                    disabled={suppRows.length >= 20}
                    className="px-3 py-1 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE6] text-xs font-bold text-white disabled:opacity-40"
                  >
                    + Add Row
                  </button>
                </div>
                <div className="space-y-2.5">
                  {suppRows.map((row) => (
                    <div key={row.id} className="bg-[#0A0A14] p-3 rounded-xl border border-white/5 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          aria-label="Ingredient name"
                          placeholder="Ingredient Name"
                          value={row.name}
                          onChange={(e) => updateSupplementRow(row.id, "name", e.target.value.slice(0, 42))}
                          className="w-full bg-[#13131F] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                        />
                        <input
                          type="text"
                          aria-label="Ingredient form or source"
                          placeholder="Form / Source (opt.)"
                          value={row.source}
                          onChange={(e) => updateSupplementRow(row.id, "source", e.target.value.slice(0, 42))}
                          className="w-full bg-[#13131F] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-[#6C3AFF]"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          aria-label="Ingredient amount"
                          placeholder="Amount"
                          value={row.amount}
                          onChange={(e) => updateSupplementRow(row.id, "amount", e.target.value.slice(0, 10))}
                          className="flex-1 min-w-0 bg-[#13131F] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                        />
                        <select
                          aria-label="Ingredient unit"
                          value={row.unit}
                          onChange={(e) => updateSupplementRow(row.id, "unit", e.target.value)}
                          className="w-[74px] flex-shrink-0 bg-[#13131F] border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                        >
                          <option value="mg">mg</option>
                          <option value="mcg">mcg</option>
                          <option value="g">g</option>
                          <option value="IU">IU</option>
                          <option value="CFU">CFU</option>
                        </select>
                        <input
                          type="text"
                          aria-label="Percent Daily Value"
                          placeholder="%DV / †"
                          value={row.dv}
                          onChange={(e) => updateSupplementRow(row.id, "dv", e.target.value.slice(0, 6))}
                          className="w-[82px] flex-shrink-0 bg-[#13131F] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                        />
                        <button
                          type="button"
                          onClick={() => removeSupplementRow(row.id)}
                          aria-label="Remove ingredient"
                          className="w-8 h-8 flex-shrink-0 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 text-sm font-bold flex items-center justify-center transition-colors"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-gray-500">Leave %DV blank to automatically render the FDA † (Daily Value not established) symbol.</p>
              </div>
            )}

            {/* 3. Ingredients & FASTER Act Major 9 Allergens */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-white">3. Ingredients &amp; Major 9 Allergens (FASTER Act)</h2>
              <div>
                <label className="block text-[11px] text-gray-400 mb-1">
                  {mode === "supplement" ? "Other Ingredients (optional)" : "Ingredients List (descending order by weight)"}
                </label>
                <textarea
                  rows={2}
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value.slice(0, 600))}
                  placeholder="Leave blank to omit ingredients footer..."
                  className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                />
              </div>
              <div>
                <div className="text-[11px] text-gray-400 mb-1.5">Contains Statement (click to toggle):</div>
                <div className="flex flex-wrap gap-1.5">
                  {MAJOR_ALLERGENS.map((al) => {
                    const active = allergens.includes(al);
                    return (
                      <button
                        key={al}
                        type="button"
                        onClick={() => toggleAllergen(al)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                          active
                            ? "bg-amber-500/20 border-amber-400/60 text-amber-200"
                            : "bg-[#0A0A14] border-white/10 text-gray-400 hover:text-white"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {al}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4. Print Size & Recolor / Substrate Studio */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-white">4. Print Dimensions &amp; Recolor / Substrate Studio</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const prevInk = inkColor;
                      setInkColor(bgColor);
                      setBgColor(prevInk);
                      setTransparentBg(false);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300"
                  >
                    ⇄ Swap
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInkColor("#000000");
                      setBgColor("#FFFFFF");
                      setTransparentBg(false);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300"
                  >
                    ↺ Reset FDA
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-400">Physical Print Width (mm)</span>
                  <span className="text-white font-bold font-mono">
                    {built.widthMm} × {built.heightMm} mm ({(built.widthMm / 25.4).toFixed(2)} × {(built.heightMm / 25.4).toFixed(2)} in)
                  </span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={160}
                  step={1}
                  value={widthMm}
                  onChange={(e) => setWidthMm(Number(e.target.value))}
                  className="w-full accent-[#6C3AFF]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {SUBSTRATE_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setInkColor(t.ink);
                      setBgColor(t.bg);
                      setTransparentBg(false);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF] text-[11px] text-gray-200"
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-white/30 flex items-center justify-center" style={{ backgroundColor: t.bg }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: t.ink }} />
                    </span>
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs">
                  <span className="text-gray-400">Ink Color</span>
                  <input type="color" value={inkColor} onChange={(e) => setInkColor(e.target.value)} className="w-7 h-6 bg-transparent cursor-pointer" />
                </label>
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs">
                  <span className="text-gray-400">Substrate BG</span>
                  <input
                    type="color"
                    value={bgColor}
                    disabled={transparentBg}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-7 h-6 bg-transparent cursor-pointer disabled:opacity-40"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer px-2">
                  <input
                    type="checkbox"
                    checked={transparentBg}
                    onChange={(e) => setTransparentBg(e.target.checked)}
                    className="accent-[#6C3AFF]"
                  />
                  Transparent BG (SVG/PNG)
                </label>
              </div>
            </div>
          </div>

          {/* RIGHT LIVE PRINT PROOF & EXPORT (5 cols) */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20 min-w-0">
            {/* Live Compliance Banner */}
            <div
              role="status"
              aria-live="polite"
              className={`rounded-2xl p-4 border text-xs space-y-2 ${
                compliance.status === "err"
                  ? "bg-rose-500/10 border-rose-500/40 text-rose-200"
                  : compliance.status === "warn"
                  ? "bg-amber-500/10 border-amber-500/40 text-amber-200"
                  : "bg-emerald-500/10 border-emerald-500/40 text-emerald-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold uppercase tracking-wider text-[11px]">
                  {compliance.status === "err"
                    ? "⛔ Compliance Action Needed"
                    : compliance.status === "warn"
                    ? "⚠️ Prepress & Regulatory Notice"
                    : "✅ Print-Ready FDA Proof"}
                </span>
                {isNonStandardColors && (
                  <button
                    type="button"
                    onClick={() => {
                      setInkColor("#000000");
                      setBgColor("#FFFFFF");
                      setTransparentBg(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white text-black font-bold text-[10px] hover:bg-gray-200 flex-shrink-0"
                  >
                    Fix Colors → Black on White
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {compliance.notes.map((note, idx) => (
                  <li key={idx} className="leading-relaxed">
                    • {note.text}
                  </li>
                ))}
              </ul>
            </div>

            {/* Live Vector Proof Stage */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-gray-300">Live Print Proof (Vector SVG)</span>
                <span className="text-[11px] font-mono text-[#00D4FF]">
                  {built.widthMm} × {built.heightMm} mm
                </span>
              </div>

              <div
                className="rounded-xl p-5 flex items-center justify-center overflow-auto min-h-[260px] border border-white/10"
                style={{
                  backgroundImage: transparentBg
                    ? "repeating-conic-gradient(#1f2937 0% 25%, #111827 0% 50%)"
                    : undefined,
                  backgroundSize: transparentBg ? "16px 16px" : undefined,
                  backgroundColor: transparentBg ? undefined : "#0B0B14",
                }}
              >
                <img
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(built.svg)}`}
                  alt={`${mode === "supplement" ? "Supplement Facts" : "Nutrition Facts"} live vector proof`}
                  className="max-w-full h-auto shadow-2xl rounded"
                  style={{ maxHeight: "520px" }}
                />
              </div>

              {/* Export Buttons */}
              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={copySvg}
                  className="py-2.5 px-3 rounded-xl bg-[#1A1A2E] hover:bg-[#252540] border border-white/10 text-[#00D4FF] text-xs font-bold transition-all"
                >
                  {copiedSvg ? "✓ Copied SVG" : "📋 Copy SVG"}
                </button>
                <button
                  type="button"
                  onClick={downloadSvg}
                  className="py-2.5 px-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE6] text-white text-xs font-extrabold transition-all shadow-lg shadow-[#6C3AFF]/20"
                >
                  ⬇ Vector SVG (mm)
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={downloadPng}
                  className="py-2.5 px-3 rounded-xl bg-[#1E1E32] hover:bg-[#2A2A45] border border-white/10 text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {exporting === "png" ? "Rendering..." : "⬇ 300 DPI PNG"}
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={downloadPdf}
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition-all disabled:opacity-50"
                >
                  {exporting === "pdf" ? "Building..." : "⬇ Print PDF (1:1)"}
                </button>
              </div>
              {exportErr && <p className="text-xs text-rose-400 mt-2">{exportErr}</p>}
            </div>

            {/* Mandatory FDA Regulatory Disclaimer */}
            <div className="bg-[#13131F]/80 border border-amber-500/20 rounded-2xl p-4 text-[11px] text-gray-400 leading-relaxed">
              <strong className="text-amber-300">Regulatory Verification Notice:</strong> This studio formats
              vector artwork following FDA 21 CFR 101.9 &amp; 101.36 typography and % Daily Value conventions. It
              does not perform laboratory chemical analysis or legal compliance review. Always verify final nutrient
              assays, allergen statements, and net-weight placement with a qualified food/supplement regulatory
              specialist before commercial print runs.
            </div>
          </div>
        </div>

        {/* AdSense Slot */}
        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* Editorial AIO/SEO/GEO Guide */}
        <article className="mt-10 sm:mt-12 space-y-10 w-full">
          <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">
              FDA 2020/2026 Nutrition Facts &amp; Supplement Facts Prepress Specifications
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Commercial food and dietary supplement packaging fails regulatory inspection most often for three
              avoidable prepress errors: outdated Vitamin A/C micronutrient lines, missing Added Sugars % Daily Value,
              or 4-color rich black text that blurs on flexographic and pouch presses. Exporting a physical-millimeter
              vector SVG directly from this studio ensures your hairline rules, 10 pt heavy bars, and bold Calories
              hierarchy stay razor-sharp when placed into Adobe Illustrator or InDesign.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-gray-400">
                    <th className="py-2.5 pr-4">Panel Format</th>
                    <th className="py-2.5 pr-4">FDA Eligibility</th>
                    <th className="py-2.5 pr-4">Recommended Min Width</th>
                    <th className="py-2.5">Best Packaging Use Case</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-gray-300">
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Standard Vertical</td>
                    <td className="py-2.5 pr-4">&gt; 40 sq in total surface area</td>
                    <td className="py-2.5 pr-4 font-mono text-[#00D4FF]">52–65 mm</td>
                    <td className="py-2.5">Stand-up pouches, cereal boxes, protein tubs, jars</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Tabular (Horizontal)</td>
                    <td className="py-2.5 pr-4">≤ 40 sq in available surface</td>
                    <td className="py-2.5 pr-4 font-mono text-[#00D4FF]">95–120 mm</td>
                    <td className="py-2.5">Beverage cans, flat snack bars, shallow trays</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Linear (String)</td>
                    <td className="py-2.5 pr-4">≤ 12 sq in available surface</td>
                    <td className="py-2.5 pr-4 font-mono text-[#00D4FF]">70–90 mm</td>
                    <td className="py-2.5">Mini candy packs, single-serve packets, gum</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Supplement Facts</td>
                    <td className="py-2.5 pr-4">21 CFR 101.36 Dietary Supplements</td>
                    <td className="py-2.5 pr-4 font-mono text-[#00D4FF]">54–68 mm</td>
                    <td className="py-2.5">Amber glass bottles, capsule jars, electrolyte sticks</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* FAQs */}
          <section>
            <h2 className="text-xl font-extrabold text-white mb-4">Frequently Asked Questions</h2>
            <div className="space-y-3">
              {FAQS.map((faq) => (
                <details
                  key={faq.q}
                  className="bg-[#13131F] border border-white/5 rounded-2xl p-4 group"
                >
                  <summary className="text-sm font-bold text-white cursor-pointer list-none flex items-center justify-between gap-4">
                    <span>{faq.q}</span>
                    <span className="text-[#6C3AFF] group-open:rotate-45 transition-transform text-lg leading-none">+</span>
                  </summary>
                  <p className="text-xs text-gray-400 mt-3 leading-relaxed">{faq.a}</p>
                </details>
              ))}
            </div>
          </section>

          {/* Related Tools */}
          <section>
            <h2 className="text-lg font-extrabold text-white mb-4">Related Print &amp; Packaging Tools</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {RELATED_TOOLS.map((t) => (
                <Link
                  key={t.slug}
                  href={`/tools/${t.slug}`}
                  className="p-4 rounded-2xl bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 transition-all text-center group"
                >
                  <div className="text-2xl mb-1.5">{t.icon}</div>
                  <div className="text-xs font-bold text-gray-200 group-hover:text-white">{t.name}</div>
                </Link>
              ))}
            </div>
          </section>

          {/* Related Guides */}
          <section className="min-w-0 w-full">
            <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 w-full">
              <Link
                href="/blog/fda-nutrition-supplement-facts-label-guide"
                className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                  <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">
                    FDA Nutrition &amp; Supplement Facts Label Guide: 21 CFR Rules, Rounding &amp; Vector Prepress
                  </div>
                </div>
                <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
              </Link>
              <Link
                href="/blog/gs1-digital-link-sunrise-2027-qr-guide"
                className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                  <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">
                    GS1 Digital Link Sunrise 2027 QR Guide: URI Syntax, GTIN Check Digits &amp; POS Print Specs
                  </div>
                </div>
                <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
              </Link>
            </div>
          </section>

          {/* Editorial E-E-A-T Attribution */}
          <div className="bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">
                MI
              </span>
              <div>
                <span className="text-white font-semibold">
                  Engineered &amp; Verified by{" "}
                  <Link href="/about" className="text-[#00D4FF] hover:underline">
                    Mahad Ikram
                  </Link>
                </span>
                <span className="block text-[11px] text-gray-500">
                  Founder &amp; Prepress Packaging Specialist at PursTech · 100% Client-Side Browser Execution Verified (Dec 2026)
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
              <Link href="/about" className="hover:text-white transition-colors">Editorial Standards</Link>
              <span>·</span>
              <Link href="/privacy" className="hover:text-white transition-colors">Privacy Architecture</Link>
            </div>
          </div>
        </article>
      </main>

      {/* Standard PursTech Footer */}
      <footer className="border-t border-white/5 mt-20 py-10 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            80+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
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
            © 2026 PursTech · Engineered by{" "}
            <Link href="/about" className="text-gray-500 hover:text-gray-300">
              Mahad Ikram
            </Link>
            . All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
