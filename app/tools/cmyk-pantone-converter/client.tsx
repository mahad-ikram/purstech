"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { PDFDocument } from "pdf-lib";
import AdSlot from "@/components/AdSlot";
import { getPantoneBook, PANTONE_BOOK_META, type PantoneBookId, type PantoneSwatch } from "@/lib/pantone-books";

type Substrate = "coated" | "matte" | "uncoated" | "kraft";

const SUBSTRATES: { id: Substrate; label: string; tacLimit: number; paperHex: string; note: string }[] = [
  { id: "coated", label: "Gloss Coated (C)", tacLimit: 300, paperHex: "#FFFFFF", note: "Highest saturation · FOGRA39 / GRACoL 300% max TAC" },
  { id: "matte", label: "Matte Coated", tacLimit: 280, paperHex: "#F8F8FA", note: "Softer contrast · 280% recommended max TAC" },
  { id: "uncoated", label: "Uncoated Offset (U)", tacLimit: 250, paperHex: "#F5F2EB", note: "Ink absorbs into fiber · 250% max TAC" },
  { id: "kraft", label: "Natural Kraft", tacLimit: 220, paperHex: "#D2B48C", note: "Warm brown base shifts cyan/yellow · 220% max TAC" },
];

const RICH_BLACK_PRESETS = [
  { label: "K-Only Text (100%)", cmyk: [0, 0, 0, 100] as [number, number, number, number] },
  { label: "Neutral Rich Black (200%)", cmyk: [40, 30, 30, 100] as [number, number, number, number] },
  { label: "Deep Cool Black (240%)", cmyk: [60, 40, 40, 100] as [number, number, number, number] },
  { label: "PursTech Violet", hex: "#6C3AFF" },
];

const FAQS = [
  {
    q: "What ΔE2000 tolerance is acceptable for commercial packaging printing?",
    a: "Under ISO 12647, ΔE2000 below 1.0 is virtually indistinguishable to the human eye. Between 1.0 and 2.0 is a tight commercial press match for retail packaging. Between 2.0 and 3.5 is acceptable for marketing flyers, while above 3.5 signals a noticeable shift where you should specify a true Pantone spot plate.",
  },
  {
    q: "Why does my CMYK conversion look less vibrant than my HEX/RGB brand color?",
    a: "RGB displays emit light, whereas CMYK offset ink absorbs light on paper. Highly saturated electric blues, neon greens, and vivid oranges fall outside the 4-color CMYK gamut. For exact brand fidelity on packaging, print those colors with a dedicated Pantone spot ink unit.",
  },
  {
    q: "How do I prevent ink smudging on Coated vs. Uncoated vs. Kraft paper?",
    a: "Watch your Total Area Coverage (TAC = C + M + Y + K). Keep TAC ≤ 300% on coated stock, ≤ 250% on uncoated offset paper, and ≤ 220% on kraft board. Excessive ink piles up on press, causes back-trapping/set-off, and delays die-cutting.",
  },
  {
    q: "Are these Pantone values official PantoneLIVE profiles?",
    a: "These values provide accurate CIELAB ΔE2000 reference equivalents for rapid design, prepress estimation, and client approvals. Always confirm final press drawdowns against a physical Pantone Formula Guide (Coated/Uncoated) under D50 viewing light before signing off on commercial print runs.",
  },
];

const safeHex = (v: string, fb: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v.toUpperCase() : fb);
const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function hexToRgb(hex: string): [number, number, number] {
  const clean = safeHex(hex, "#6C3AFF").slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 0.999) return [0, 0, 0, 100];
  const c = (1 - rn - k) / (1 - k);
  const m = (1 - gn - k) / (1 - k);
  const y = (1 - bn - k) / (1 - k);
  return [Math.round(c * 100), Math.round(m * 100), Math.round(y * 100), Math.round(k * 100)];
}

function cmykToRgb(c: number, m: number, y: number, k: number): [number, number, number] {
  const cn = Math.max(0, Math.min(100, c)) / 100;
  const mn = Math.max(0, Math.min(100, m)) / 100;
  const yn = Math.max(0, Math.min(100, y)) / 100;
  const kn = Math.max(0, Math.min(100, k)) / 100;
  return [
    Math.round(255 * (1 - cn) * (1 - kn)),
    Math.round(255 * (1 - mn) * (1 - kn)),
    Math.round(255 * (1 - yn) * (1 - kn)),
  ];
}

// sRGB (D65) -> Bradford D65-to-D50 -> CIELAB (D50, ICC/Pantone graphic-arts illuminant)
function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const X65 = R * 0.4124564 + G * 0.3575761 + B * 0.1804375;
  const Y65 = R * 0.2126729 + G * 0.7151522 + B * 0.072175;
  const Z65 = R * 0.0193339 + G * 0.119192 + B * 0.9503041;
  // Bradford chromatic adaptation D65 -> D50
  const X50 = 1.0478112 * X65 + 0.0228866 * Y65 - 0.050127 * Z65;
  const Y50 = 0.0295424 * X65 + 0.9904844 * Y65 - 0.0170491 * Z65;
  const Z50 = -0.0092345 * X65 + 0.0150436 * Y65 + 0.7521316 * Z65;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(X50 / 0.96422);
  const fy = f(Y50 / 1.0);
  const fz = f(Z50 / 0.82521);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

// True CIEDE2000 perceptual color distance
function deltaE2000(lab1: [number, number, number], lab2: [number, number, number]): number {
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + Math.pow(25, 7))));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.sqrt(a1p * a1p + b1 * b1);
  const C2p = Math.sqrt(a2p * a2p + b2 * b2);

  const hp = (b: number, ap: number) => {
    if (b === 0 && ap === 0) return 0;
    const h = Math.atan2(b, ap) * deg;
    return h >= 0 ? h : h + 360;
  };
  const h1p = hp(b1, a1p);
  const h2p = hp(b2, a2p);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) dhp = diff;
    else if (diff > 180) dhp = diff - 360;
    else dhp = diff + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
    else hbarp = (h1p + h2p - 360) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos((hbarp - 30) * rad) +
    0.24 * Math.cos(2 * hbarp * rad) +
    0.32 * Math.cos((3 * hbarp + 6) * rad) -
    0.2 * Math.cos((4 * hbarp - 63) * rad);

  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const Rc = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + Math.pow(25, 7)));
  const L50sq = Math.pow(Lbarp - 50, 2);
  const Sl = 1 + (0.015 * L50sq) / Math.sqrt(20 + L50sq);
  const Sc = 1 + 0.045 * Cbarp;
  const Sh = 1 + 0.015 * Cbarp * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;

  return Math.sqrt(
    Math.pow(dLp / Sl, 2) +
      Math.pow(dCp / Sc, 2) +
      Math.pow(dHp / Sh, 2) +
      Rt * (dCp / Sc) * (dHp / Sh)
  );
}

function relativeLuminance(r: number, g: number, b: number): number {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function simulateSubstrateRgb(rgb: [number, number, number], substrate: Substrate): [number, number, number] {
  const [r, g, b] = rgb;
  if (substrate === "coated") return [r, g, b];
  if (substrate === "matte") {
    return [
      Math.round(r * 0.92 + 16),
      Math.round(g * 0.92 + 16),
      Math.round(b * 0.92 + 18),
    ];
  }
  if (substrate === "uncoated") {
    return [
      Math.round(r * 0.84 + 28),
      Math.round(g * 0.83 + 27),
      Math.round(b * 0.8 + 26),
    ];
  }
  // Natural Kraft multiply blend with #D2B48C (210, 180, 140)
  return [
    Math.round((r * 210) / 255),
    Math.round((g * 180) / 255),
    Math.round((b * 140) / 255),
  ];
}

export default function CmykPantoneClient({ children }: { children?: React.ReactNode }) {
  const [hex, setHex] = useState<string>("#0033A0");
  const [hexInput, setHexInput] = useState<string>("#0033A0");
  const [cmyk, setCmyk] = useState<[number, number, number, number]>([100, 75, 0, 0]);
  const [substrate, setSubstrate] = useState<Substrate>("coated");
  const [bookId, setBookId] = useState<PantoneBookId>("coated");
  const [brandLabel, setBrandLabel] = useState<string>("Primary Brand Swatch");
  const [searchPms, setSearchPms] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const rgb = useMemo(() => hexToRgb(hex), [hex]);
  const lab = useMemo(() => rgbToLab(rgb[0], rgb[1], rgb[2]), [rgb]);
  const tac = cmyk[0] + cmyk[1] + cmyk[2] + cmyk[3];
  const activeSub = SUBSTRATES.find((s) => s.id === substrate) ?? SUBSTRATES[0];

  const simRgb = useMemo(() => simulateSubstrateRgb(rgb, substrate), [rgb, substrate]);
  const simHex = useMemo(() => rgbToHex(simRgb[0], simRgb[1], simRgb[2]), [simRgb]);

  const lum = relativeLuminance(rgb[0], rgb[1], rgb[2]);
  const simLum = relativeLuminance(simRgb[0], simRgb[1], simRgb[2]);
  const simContrastWhite = 1.05 / (simLum + 0.05);
  const contrastWhite = (1.05 / (lum + 0.05)).toFixed(2);
  const contrastBlack = ((lum + 0.05) / 0.05).toFixed(2);

  const setFromHex = (val: string) => {
    const trimmed = val.trim();
    setHexInput(trimmed.toUpperCase().slice(0, 7));
    const stripped = trimmed.replace(/^#/, "");
    let full = "";
    if (/^[0-9a-fA-F]{6}$/.test(stripped)) {
      full = `#${stripped.toUpperCase()}`;
    } else if (/^[0-9a-fA-F]{3}$/.test(stripped)) {
      full = `#${stripped.split("").map((ch) => ch + ch).join("").toUpperCase()}`;
    }
    if (full) {
      setHex(full);
      const [r, g, b] = hexToRgb(full);
      setCmyk(rgbToCmyk(r, g, b));
    }
  };

  const setFromCmyk = (next: [number, number, number, number]) => {
    setCmyk(next);
    const [r, g, b] = cmykToRgb(next[0], next[1], next[2], next[3]);
    const h = rgbToHex(r, g, b);
    setHex(h);
    setHexInput(h);
  };

  const activeBookSwatches = useMemo(() => getPantoneBook(bookId), [bookId]);

  const applyPantone = (p: PantoneSwatch, targetBook?: PantoneBookId) => {
    if (targetBook && targetBook !== bookId) setBookId(targetBook);
    setHex(p.hex);
    setHexInput(p.hex);
    setCmyk([...p.cmyk]);
    setBrandLabel(p.code);
  };

  const allScored = useMemo(() => {
    return activeBookSwatches
      .map((p) => ({ ...p, dE: deltaE2000(lab, p.lab), sourceBook: bookId as PantoneBookId }))
      .sort((a, b) => a.dE - b.dE);
  }, [lab, activeBookSwatches, bookId]);

  const matches = useMemo(() => {
    const q = searchPms.trim().toLowerCase();
    if (!q) return allScored.slice(0, 6);
    const localHits = allScored
      .filter((p) => p.code.toLowerCase().includes(q) || p.hex.toLowerCase().includes(q))
      .slice(0, 10);
    if (localHits.length >= 6) return localHits;
    // Also search the other 3 Pantone books so all 5,145 colors are always findable
    const seen = new Set(localHits.map((h) => `${h.sourceBook}:${h.code}`));
    const extra: typeof localHits = [];
    for (const meta of PANTONE_BOOK_META) {
      if (meta.id === bookId) continue;
      for (const sw of getPantoneBook(meta.id)) {
        if (sw.code.toLowerCase().includes(q) || sw.hex.toLowerCase().includes(q)) {
          const key = `${meta.id}:${sw.code}`;
          if (!seen.has(key)) {
            seen.add(key);
            extra.push({ ...sw, dE: deltaE2000(lab, sw.lab), sourceBook: meta.id });
            if (localHits.length + extra.length >= 10) break;
          }
        }
      }
      if (localHits.length + extra.length >= 10) break;
    }
    return [...localHits, ...extra];
  }, [allScored, searchPms, bookId, lab]);

  const topMatch = allScored[0] ?? { code: "PMS 286 C", hex: "#0033A0", lab: [25, 24, -64] as [number, number, number], cmyk: [100, 75, 0, 0] as [number, number, number, number], dE: 0, sourceBook: "coated" as PantoneBookId };

  const gamutStatus = useMemo(() => {
    const maxCh = Math.max(rgb[0], rgb[1], rgb[2]);
    const minCh = Math.min(rgb[0], rgb[1], rgb[2]);
    const sat = maxCh === 0 ? 0 : (maxCh - minCh) / maxCh;
    const isNeon = sat > 0.85 && maxCh > 220 && ((rgb[1] > 210 && rgb[0] < 100) || (rgb[2] > 220 && rgb[0] > 140));
    if (tac > activeSub.tacLimit) {
      return {
        level: "warn" as const,
        text: `TAC ${tac}% exceeds ${activeSub.label} limit (${activeSub.tacLimit}%). Reduce ink density before press.`,
      };
    }
    if (isNeon || ("dE" in topMatch && topMatch.dE > 6)) {
      return {
        level: "warn" as const,
        text:
          bookId === "metallics"
            ? `Large Shift in Metallics Book (ΔE2000 ${topMatch.dE.toFixed(2)}): ${topMatch.code} is the closest metallic ink. Switch to Solid Coated V4 for non-metallic spot colors.`
            : `Out-of-Gamut Alert: Vivid RGB tone shifts in 4-color CMYK. Use a Pantone Spot plate (${topMatch.code}) for exact fidelity.`,
      };
    }
    return {
      level: "ok" as const,
      text: `Press-Ready · TAC ${tac}% (within ${activeSub.tacLimit}% limit) · Closest Spot: ${topMatch.code} (ΔE2000 ${"dE" in topMatch ? topMatch.dE.toFixed(2) : "0.00"})`,
    };
  }, [rgb, tac, activeSub, topMatch, bookId]);

  // Build press-ready Vector SVG Swatch Card (100 × 140 mm)
  const swatchSvg = useMemo(() => {
    const safeMain = safeHex(hex, "#0033A0");
    const safeSim = safeHex(simHex, "#0033A0");
    const safeTitle = escapeXml(brandLabel.trim() || "Brand Color Swatch");
    const topCode = escapeXml(topMatch.code);
    const topDe = "dE" in topMatch ? topMatch.dE.toFixed(2) : "0.00";
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="140mm" viewBox="0 0 300 420">`,
      `<rect x="0" y="0" width="300" height="420" rx="14" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2" />`,
      `<rect x="16" y="16" width="268" height="190" rx="10" fill="${safeMain}" />`,
      `<rect x="200" y="148" width="72" height="46" rx="6" fill="${safeSim}" stroke="#FFFFFF" stroke-width="2" />`,
      `<text x="236" y="175" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="8" font-weight="700" fill="${simContrastWhite >= 4.5 ? "#FFFFFF" : "#111827"}">${escapeXml(activeSub.id.toUpperCase())}</text>`,
      `<text x="20" y="236" font-family="Helvetica, Arial, sans-serif" font-size="16" font-weight="900" fill="#0F172A">${safeTitle.slice(0, 28)}</text>`,
      `<text x="20" y="256" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#4F46E5">Closest Spot: ${topCode} (ΔE2000 ${topDe})</text>`,
      `<line x1="20" y1="270" x2="280" y2="270" stroke="#E2E8F0" stroke-width="1" />`,
      `<text x="20" y="292" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#334155">HEX: ${safeMain}   ·   RGB: ${rgb[0]}, ${rgb[1]}, ${rgb[2]}</text>`,
      `<text x="20" y="314" font-family="Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#334155">CMYK: C${cmyk[0]} M${cmyk[1]} Y${cmyk[2]} K${cmyk[3]}   ·   TAC: ${tac}%</text>`,
      `<text x="20" y="336" font-family="Helvetica, Arial, sans-serif" font-size="11" fill="#475569">CIELAB (D50): L* ${lab[0].toFixed(1)}  a* ${lab[1].toFixed(1)}  b* ${lab[2].toFixed(1)}</text>`,
      `<text x="20" y="358" font-family="Helvetica, Arial, sans-serif" font-size="10" fill="#475569">Substrate: ${escapeXml(activeSub.label)} (Simulated ${safeSim})</text>`,
      `<rect x="20" y="374" width="260" height="28" rx="6" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1" />`,
      `<text x="150" y="392" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="9.5" font-weight="700" fill="#334155">Base WCAG: White ${contrastWhite}:1 · Black ${contrastBlack}:1</text>`,
      `</svg>`,
    ].join("\n");
  }, [hex, simHex, activeSub, brandLabel, topMatch, rgb, cmyk, tac, lab, contrastWhite, contrastBlack, simContrastWhite]);

  const svgDataUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(swatchSvg)}`,
    [swatchSvg]
  );

  const copySpecs = async () => {
    const text = [
      `Brand Swatch: ${brandLabel}`,
      `HEX: ${hex}`,
      `RGB: rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
      `CMYK: C${cmyk[0]} M${cmyk[1]} Y${cmyk[2]} K${cmyk[3]} (TAC ${tac}%)`,
      `CIELAB (D50): L* ${lab[0].toFixed(1)}, a* ${lab[1].toFixed(1)}, b* ${lab[2].toFixed(1)}`,
      `Closest Pantone: ${topMatch.code} (ΔE2000 ${"dE" in topMatch ? topMatch.dE.toFixed(2) : "0.00"})`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setExportErr("Clipboard blocked by browser permissions.");
    }
  };

  const downloadSvg = () => {
    const blob = new Blob([swatchSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purstech-swatch-${hex.slice(1).toLowerCase()}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderPngBytes = async (): Promise<Uint8Array> => {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not rasterize swatch card"));
      img.src = svgDataUrl;
    });
    const cw = 1181; // 100 mm @ 300 DPI
    const ch = 1654; // 140 mm @ 300 DPI
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) throw new Error("PNG encode failed");
    return new Uint8Array(await blob.arrayBuffer());
  };

  const downloadPng = async () => {
    setExporting("png");
    setExportErr(null);
    try {
      const bytes = await renderPngBytes();
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "image/png" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-swatch-${hex.slice(1).toLowerCase()}-300dpi.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PNG export failed");
    } finally {
      setExporting(null);
    }
  };

  const downloadPdf = async () => {
    setExporting("pdf");
    setExportErr(null);
    try {
      const pngBytes = await renderPngBytes();
      const pdf = await PDFDocument.create();
      const ptW = (100 / 25.4) * 72;
      const ptH = (140 / 25.4) * 72;
      const page = pdf.addPage([ptW, ptH]);
      const embedded = await pdf.embedPng(pngBytes);
      page.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
      const pdfBytes = await pdf.save();
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-swatch-${hex.slice(1).toLowerCase()}-print.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PDF export failed");
    } finally {
      setExporting(null);
    }
  };

  const badgeForDeltaE = (dE: number) => {
    if (dE < 1.0) return { label: "Imperceptible", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" };
    if (dE <= 2.0) return { label: "Commercial Match", cls: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30" };
    if (dE <= 3.5) return { label: "Close Match", cls: "bg-amber-500/20 text-amber-300 border-amber-500/30" };
    return { label: "Spot Shift", cls: "bg-rose-500/20 text-rose-300 border-rose-500/30" };
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col">
      {/* Navbar */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0">
            Purs<span className="text-[#A78BFA]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6 text-sm">
            <Link href="/tools" className="text-gray-400 hover:text-white transition-colors font-medium py-1.5">All Tools</Link>
            <Link href="/categories/print" className="hidden sm:inline text-gray-400 hover:text-white transition-colors font-medium py-1.5">Print &amp; Packaging</Link>
            <Link href="/blog" className="text-gray-400 hover:text-white transition-colors font-medium py-1.5">Blog</Link>
            <Link href="/tools" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0">
              80+ Free Tools ⚡
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 py-8 flex-1 w-full min-w-0">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-400 mb-6 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-white transition-colors">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-white transition-colors">Tools</Link>
          <span aria-hidden="true">›</span>
          <Link href="/categories/print" className="hover:text-white transition-colors">Print &amp; Packaging</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300">Pantone &amp; CMYK Converter</span>
        </nav>

        {children}

        {/* Quick Presets Bar */}
        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-400 font-semibold">Print Presets:</span>
            {RICH_BLACK_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => ("hex" in p && p.hex ? setFromHex(p.hex) : p.cmyk && setFromCmyk(p.cmyk))}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-200 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="swatch-name" className="text-xs text-gray-400 font-semibold">Swatch Name:</label>
            <input
              id="swatch-name"
              type="text"
              value={brandLabel}
              onChange={(e) => setBrandLabel(e.target.value.slice(0, 32))}
              className="bg-[#0A0A14] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#6C3AFF] w-44"
            />
          </div>
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT CONTROLS (7 cols) */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            {/* 1. HEX / RGB / CMYK Bidirectional Inputs */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-white">1. Color Input (HEX, RGB &amp; CMYK)</h2>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="color"
                  aria-label="Pick brand color"
                  value={hex}
                  onChange={(e) => setFromHex(e.target.value)}
                  className="w-14 h-11 rounded-xl bg-transparent border border-white/15 cursor-pointer"
                />
                <div className="flex-1 min-w-[140px]">
                  <label htmlFor="hex-input" className="block text-[11px] text-gray-400 font-semibold mb-1">HEX Code</label>
                  <input
                    id="hex-input"
                    type="text"
                    value={hexInput}
                    onChange={(e) => setFromHex(e.target.value.slice(0, 12))}
                    onBlur={() => setHexInput(hex)}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#6C3AFF]"
                  />
                </div>
                <div className="flex-1 min-w-[150px]">
                  <div className="text-[11px] text-gray-400 font-semibold mb-1">RGB &amp; CIELAB (D50)</div>
                  <div className="bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-[#00D4FF]">
                    {rgb[0]}, {rgb[1]}, {rgb[2]} · L*{lab[0].toFixed(0)} a*{lab[1].toFixed(0)} b*{lab[2].toFixed(0)}
                  </div>
                </div>
              </div>

              {/* CMYK Sliders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {([
                  { idx: 0, label: "Cyan (C)", accent: "#00D4FF" },
                  { idx: 1, label: "Magenta (M)", accent: "#EC4899" },
                  { idx: 2, label: "Yellow (Y)", accent: "#FACC15" },
                  { idx: 3, label: "Black / Key (K)", accent: "#94A3B8" },
                ] as const).map((ch) => (
                  <div key={ch.label} className="bg-[#0A0A14] border border-white/5 rounded-xl p-3">
                    <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                      <span className="font-semibold text-gray-300">{ch.label}</span>
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          inputMode="numeric"
                          aria-label={`${ch.label} percentage`}
                          min={0}
                          max={100}
                          value={cmyk[ch.idx]}
                          onChange={(e) => {
                            const next: [number, number, number, number] = [...cmyk];
                            next[ch.idx] = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                            setFromCmyk(next);
                          }}
                          className="w-12 bg-[#13131F] border border-white/10 rounded-md px-1.5 py-0.5 text-right font-mono font-bold text-white text-xs focus:outline-none focus:border-[#6C3AFF]"
                        />
                        <span className="font-mono text-gray-400 text-[11px]">%</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      aria-label={ch.label}
                      min={0}
                      max={100}
                      value={cmyk[ch.idx]}
                      onChange={(e) => {
                        const next: [number, number, number, number] = [...cmyk];
                        next[ch.idx] = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                        setFromCmyk(next);
                      }}
                      className="w-full"
                      style={{ accentColor: ch.accent }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Top Closest Pantone PMS Matches (ΔE2000) */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">2. Closest Pantone PMS Matches ({activeBookSwatches.length.toLocaleString()} Colors · ΔE2000 D50)</h2>
                <input
                  type="search"
                  aria-label="Search Pantone library"
                  maxLength={64}
                  value={searchPms}
                  onChange={(e) => setSearchPms(e.target.value.slice(0, 64))}
                  placeholder="Search 5,145+ PMS codes..."
                  className="bg-[#0A0A14] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-400 focus:outline-none focus:border-[#6C3AFF] sm:w-52"
                />
              </div>

              {/* 4-Book Swatch Selector */}
              <div className="flex flex-wrap gap-2">
                {PANTONE_BOOK_META.map((bk) => (
                  <button
                    key={bk.id}
                    type="button"
                    aria-pressed={bookId === bk.id}
                    onClick={() => setBookId(bk.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      bookId === bk.id
                        ? "bg-[#6C3AFF]/20 border-[#6C3AFF] text-white"
                        : "bg-[#0A0A14] border-white/10 text-gray-400 hover:text-white"
                    }`}
                  >
                    {bk.shortLabel} <span className="text-[10px] opacity-75">({bk.count.toLocaleString()})</span>
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {matches.length === 0 && (
                  <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-4 text-center text-xs text-gray-400">
                    No Pantone swatches match &ldquo;{searchPms.trim()}&rdquo;.{" "}
                    <button type="button" onClick={() => setSearchPms("")} className="text-[#C4B5FD] underline font-semibold ml-1">
                      Clear filter
                    </button>
                  </div>
                )}
                {matches.map((p) => {
                  const badge = badgeForDeltaE(p.dE);
                  const isActive = p.code === brandLabel || p.dE < 0.05;
                  const crossBook = p.sourceBook !== bookId
                    ? PANTONE_BOOK_META.find((b) => b.id === p.sourceBook)?.shortLabel
                    : null;
                  return (
                    <button
                      key={`${p.sourceBook}:${p.code}`}
                      type="button"
                      onClick={() => applyPantone(p, p.sourceBook)}
                      className={`w-full text-left rounded-xl p-3 flex items-center justify-between gap-3 transition-all border ${
                        isActive
                          ? "bg-[#6C3AFF]/15 border-[#6C3AFF]"
                          : "bg-[#0A0A14] hover:bg-[#1A1A2E] border-white/5 hover:border-[#6C3AFF]/40"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-10 h-10 rounded-lg border border-white/15 flex-shrink-0 shadow-inner"
                          style={{ backgroundColor: p.hex }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate flex items-center gap-1.5">
                            <span>{p.code}</span>
                            {crossBook && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-gray-300">
                                {crossBook}
                              </span>
                            )}
                            <span className="text-gray-400 font-medium">· L*{p.lab[0].toFixed(0)} a*{p.lab[1]} b*{p.lab[2]}</span>
                          </div>
                          <div className="text-[11px] font-mono text-gray-400 mt-0.5">
                            {p.hex} · C{p.cmyk[0]} M{p.cmyk[1]} Y{p.cmyk[2]} K{p.cmyk[3]}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs font-mono font-bold text-white">ΔE {p.dE.toFixed(2)}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Paper Substrate Simulator */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-white">3. Paper Stock &amp; Substrate Simulator</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SUBSTRATES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={substrate === s.id}
                    onClick={() => setSubstrate(s.id)}
                    className={`p-3 rounded-xl text-left border transition-all ${
                      substrate === s.id
                        ? "border-[#6C3AFF] bg-[#6C3AFF]/20 text-white"
                        : "border-white/10 bg-[#0A0A14] text-gray-300 hover:border-white/25"
                    }`}
                  >
                    <div className="text-xs font-bold">{s.label}</div>
                    <div className="text-[10px] text-gray-400 mt-0.5">Max TAC {s.tacLimit}%</div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-gray-400">{activeSub.note}</p>
            </div>
          </div>

          {/* RIGHT LIVE SWATCH CARD & EXPORTS (5 cols) */}
          <div className="lg:col-span-5 space-y-4 min-w-0 lg:sticky lg:top-20">
            {/* Compliance Banner */}
            <div
              className={`rounded-2xl p-4 border text-xs font-semibold ${
                gamutStatus.level === "ok"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-300"
              }`}
            >
              {gamutStatus.level === "ok" ? "✓ " : "⚠ "}
              {gamutStatus.text}
            </div>

            {/* Live Brand Swatch Card Preview */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-white">Live Brand Swatch Spec Card</span>
                <span className="text-xs font-mono text-[#00D4FF]">100 × 140 mm</span>
              </div>
              <div className="bg-[#0A0A14] rounded-xl p-5 flex items-center justify-center border border-white/5">
                <img
                  src={svgDataUrl}
                  alt={`${brandLabel} Pantone and CMYK swatch specification card`}
                  className="max-w-[270px] w-full h-auto rounded-lg shadow-2xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={copySpecs}
                  className="py-2.5 px-3 rounded-xl bg-[#1E1E32] hover:bg-[#2A2A44] text-white text-xs font-bold transition-all"
                >
                  {copied ? "✓ Copied Specs" : "📋 Copy Color Specs"}
                </button>
                <button
                  type="button"
                  onClick={downloadSvg}
                  className="py-2.5 px-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-extrabold transition-all"
                >
                  ⬇ Vector SVG (mm)
                </button>
                <button
                  type="button"
                  disabled={exporting !== null}
                  onClick={downloadPng}
                  className="py-2.5 px-3 rounded-xl bg-[#1E1E32] hover:bg-[#2A2A44] text-white text-xs font-bold transition-all disabled:opacity-50"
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
          </div>
        </div>

        {/* AdSense Slot */}
        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* Editorial AIO/SEO/GEO Guide */}
        <article className="mt-10 sm:mt-12 space-y-10 w-full">
          {/* Section 1: Human-Written Press-Floor Guide */}
          <section className="bg-[#13131F] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Why Screen HEX Colors Shift on Press — And How ΔE2000 Prevents Reprints
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Every packaging designer has been burned by the same surprise: a vibrant royal blue or coral orange looks razor-sharp on a backlit OLED laptop screen, then comes off the offset press looking flat, muddy, or two shades darker on uncoated kraft board. That gap happens because monitors emit light (additive RGB), whereas printing inks absorb light reflected off paper fibers (subtractive CMYK and spot pigments).
            </p>
            <p className="text-sm text-gray-300 leading-relaxed">
              Instead of guessing with basic RGB distance math, this studio converts your input through <strong>Bradford D65-to-D50 chromatic adaptation</strong> into the exact graphic-arts <strong>CIE L*a*b* (D50)</strong> viewing standard used in Adobe Illustrator, Esko ArtPro+, and press-side spectrophotometers. It then ranks all <strong>5,145 Pantone PMS colors</strong> across Solid Coated V4, Solid Uncoated V4, Metallics, and Pastels &amp; Neons by true <strong>CIEDE2000 (ΔE2000)</strong> perceptual distance — so you know in seconds whether standard 4-color CMYK will hold your brand tone or whether you need a dedicated 5th Pantone spot ink plate.
            </p>

            {/* 4-Step Brand Color Spec Workflow */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
              {[
                { step: "Step 1", title: "Paste HEX or Dial CMYK", desc: "Enter your digital brand HEX (#0033A0 or 3-digit shorthand) or slide C, M, Y, K ink percentages live." },
                { step: "Step 2", title: "Pick Your Swatch Book", desc: "Switch between Solid Coated V4 (2,140), Uncoated V4 (2,140), Metallics (655), or Pastels & Neons (210)." },
                { step: "Step 3", title: "Check TAC & Substrate", desc: "Verify Total Area Coverage stays under your paper limit (300% Coated, 250% Uncoated, 220% Kraft)." },
                { step: "Step 4", title: "Export Swatch Card", desc: "Download a 1:1 Vector SVG or Print PDF brand swatch card to attach directly to your printer's job ticket." },
              ].map((item) => (
                <div key={item.step} className="bg-[#0A0A14] border border-white/10 rounded-xl p-4 space-y-1.5">
                  <div className="text-[11px] font-mono font-bold text-[#00D4FF]">{item.step}</div>
                  <h3 className="text-sm font-bold text-white">{item.title}</h3>
                  <p className="text-xs text-gray-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 2: 4 Press-Room Color Mistakes */}
          <section className="bg-[#13131F] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="text-xl font-extrabold text-white">
              4 Color-Press Mistakes That Ruin Packaging Runs
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  title: "1. Printing Registration Black (400% TAC) on Large Panels",
                  body: "Setting C100 M100 Y100 K100 dumps 400% wet ink onto the sheet. It refuses to dry, tracks onto the back of the next sheet in the delivery pile (set-off), and smudges during die-cutting. Use Rich Black (C60 M40 Y40 K100 = 240% TAC) for solids and pure K100 for body copy.",
                },
                {
                  title: "2. Sending Coated PMS Numbers for Uncoated Kraft Boxes",
                  body: "Uncoated paperboard and natural kraft drink ink into the fibers, dropping saturation and shifting cool tones warmer. Always inspect your match inside the Solid Uncoated V4 book and preview the Uncoated/Kraft substrate simulator before approving proofs.",
                },
                {
                  title: "3. Expecting CMYK to Reproduce Neon Orange or Reflex Blue",
                  body: "Vibrant oranges (PMS 021 C), electric greens, and deep violet-blues sit outside the 4-color CMYK gamut (ΔE2000 > 5.0). When a brand logo depends on one of these hues, spec a dedicated 5th Pantone spot plate instead of fighting a muddy CMYK breakdown.",
                },
                {
                  title: "4. Ignoring Small-Text Knockouts on Rich Black Backgrounds",
                  body: "If 6 pt white ingredient text sits over a 4-color Rich Black background, even a 0.10 mm plate registration shift creates colored halos that blur the copy. Keep small dark text as 100% K overprint and trap knockouts in prepress.",
                },
              ].map((m) => (
                <div key={m.title} className="bg-[#0A0A14] border border-white/10 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-sm font-bold text-white">{m.title}</h3>
                  <p className="text-xs text-gray-300 leading-relaxed">{m.body}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3: ISO 12647 ΔE2000 & TAC Reference Table */}
          <section className="bg-[#13131F] border border-white/10 rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">
              ISO 12647 ΔE2000 Print Tolerance &amp; CMYK Ink Limit Reference
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Use these press-floor ΔE2000 thresholds to decide when a CMYK process breakdown is acceptable versus when a dedicated Pantone spot plate is worth the setup fee:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-gray-300">
                    <th className="py-2.5 pr-4">ΔE2000 Range</th>
                    <th className="py-2.5 pr-4">Visual Perception</th>
                    <th className="py-2.5">Commercial Print Recommendation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-gray-300">
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-emerald-300">&lt; 1.0</td>
                    <td className="py-2.5 pr-4">Imperceptible to human eye</td>
                    <td className="py-2.5">Safe for luxury packaging, cosmetics &amp; strict brand standards</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-cyan-300">1.0 – 2.0</td>
                    <td className="py-2.5 pr-4">Noticeable only on side-by-side loupe check</td>
                    <td className="py-2.5">ISO 12647 commercial offset match — standard for retail boxes</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-amber-300">2.0 – 3.5</td>
                    <td className="py-2.5 pr-4">Slight visible shift under D50 booth light</td>
                    <td className="py-2.5">Acceptable for secondary graphics; request a press proof for hero logos</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-rose-300">&gt; 3.5</td>
                    <td className="py-2.5 pr-4">Clearly distinct color (out-of-gamut CMYK)</td>
                    <td className="py-2.5">Run a dedicated Pantone spot ink plate instead of 4-color CMYK</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 4: Frequently Asked Questions */}
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-white">Frequently Asked Questions</h2>
            <div className="space-y-3">
              {FAQS.map((item) => (
                <details key={item.q} className="group bg-[#13131F] border border-white/10 rounded-2xl p-5">
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-4 text-sm font-bold text-white">
                    <span>{item.q}</span>
                    <span className="text-[#A78BFA] text-lg transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="text-xs sm:text-sm text-gray-300 leading-relaxed mt-3 pt-3 border-t border-white/5">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </section>

          {/* Section 5: Related Print & Packaging Tools */}
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-white">Complete Print &amp; Packaging Workflow</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { href: "/tools/packaging-dieline-generator", icon: "📦", name: "Packaging Dieline Studio", desc: "7 ECMA/FEFCO box styles with 3D fold preview, SVG, DXF R12 & CF2." },
                { href: "/tools/prepress-qc-inspector", icon: "🖨️", name: "Prepress QC Inspector", desc: "Inspect TAC ink heatmaps, plate registration & dot gain." },
                { href: "/tools/nutrition-label-generator", icon: "🥗", name: "Nutrition Label Studio", desc: "FDA 2020/2026 Nutrition & Supplement Facts vector SVGs." },
                { href: "/tools/gs1-digital-link-qr-generator", icon: "📲", name: "GS1 Digital Link QR", desc: "Sunrise 2027 retail POS QR codes with GTIN Modulo-10 check." },
              ].map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  className="bg-[#13131F] border border-white/10 hover:border-[#6C3AFF]/50 rounded-2xl p-4 transition-all block"
                >
                  <div className="text-2xl mb-2">{t.icon}</div>
                  <div className="text-sm font-bold text-white">{t.name}</div>
                  <p className="text-xs text-gray-400 mt-1">{t.desc}</p>
                </Link>
              ))}
            </div>
          </section>

          {/* Section 6: Related Guides & Tutorials (Structural Parity with Wave 2) */}
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold text-white">📖 Related Guides &amp; Tutorials</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  href: "/blog/pantone-to-cmyk-conversion-delta-e-print-guide",
                  tag: "Color Management",
                  title: "Pantone to CMYK Conversion & Delta E 2000 Print Guide",
                  desc: "Deep dive into CIELAB D50 tolerances, Rich Black CMYK recipes, and Coated vs Uncoated substrate shift.",
                },
                {
                  href: "/blog/packaging-dieline-design-guide-fefco-bleed-caliper",
                  tag: "Dieline Engineering",
                  title: "Packaging Dieline Design Guide: FEFCO 0427, Bleed & Board Caliper",
                  desc: "Build press-ready folding cartons and corrugated mailers with exact mm bleed, safe zones, and CAD layers.",
                },
                {
                  href: "/blog/prepress-tac-ink-limits-guide",
                  tag: "Prepress QC",
                  title: "Prepress TAC Ink Limits Explained (240% Flexo vs 300% Offset)",
                  desc: "How to spot ink overload, registration mis-traps, and flexo highlight breakout before sending plates to press.",
                },
              ].map((g) => (
                <Link
                  key={g.href}
                  href={g.href}
                  className="bg-[#13131F] border border-white/10 hover:border-[#00D4FF]/50 rounded-2xl p-5 transition-all flex flex-col justify-between gap-2"
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#00D4FF]">{g.tag}</span>
                    <h3 className="text-sm font-bold text-white mt-1 leading-snug">{g.title}</h3>
                    <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{g.desc}</p>
                  </div>
                  <span className="text-xs font-semibold text-[#C4B5FD] mt-2">Read guide →</span>
                </Link>
              ))}
            </div>
          </section>
        </article>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 mt-14">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
          <span>PursTech — 80+ Free Browser-Based Online Tools · 100% Private, Zero Uploads</span>
          <div className="flex items-center gap-4">
            <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
