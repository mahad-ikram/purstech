"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { PDFDocument } from "pdf-lib";
import AdSlot from "@/components/AdSlot";

type BoxStyle = "rte" | "ste" | "autolock" | "mailer" | "pouch";
type Unit = "mm" | "in";

interface SubstratePreset {
  id: string;
  label: string;
  bg: string;
  cut: string;
  crease: string;
  bleed: string;
  text: string;
}

const SUBSTRATE_PRESETS: SubstratePreset[] = [
  { id: "sbs", label: "White SBS", bg: "#FFFFFF", cut: "#E11D48", crease: "#0284C7", bleed: "#7C3AED", text: "#1E293B" },
  { id: "kraft", label: "Natural Kraft", bg: "#D4B48C", cut: "#991B1B", crease: "#0F766E", bleed: "#4C1D95", text: "#1C1917" },
  { id: "black", label: "Matte Black", bg: "#18181B", cut: "#FB7185", crease: "#38BDF8", bleed: "#C084FC", text: "#E4E4E7" },
  { id: "blueprint", label: "Prepress CAD", bg: "#0F172A", cut: "#FF3366", crease: "#00D4FF", bleed: "#A78BFA", text: "#CBD5E1" },
];

const BOARD_STOCKS = [
  { id: "sbs16", label: "16pt SBS Carton (0.4 mm)", mm: 0.4 },
  { id: "sbs24", label: "24pt Heavy Carton (0.6 mm)", mm: 0.6 },
  { id: "eflute", label: "E-Flute Corrugated (1.5 mm)", mm: 1.5 },
  { id: "bflute", label: "B-Flute Corrugated (3.0 mm)", mm: 3.0 },
  { id: "film", label: "Barrier Pouch Film (0.15 mm)", mm: 0.15 },
];

const STYLE_META: Record<BoxStyle, { label: string; badge: string; desc: string }> = {
  rte: { label: "Reverse Tuck End (RTE)", badge: "ECMA A20", desc: "Cosmetics, supplements & retail cartons" },
  ste: { label: "Straight Tuck End (STE)", badge: "ECMA A21", desc: "Clean front display & window boxes" },
  autolock: { label: "Auto-Lock Bottom", badge: "1-2-3 / Crash-Lock", desc: "Heavy jars, bottles & glass" },
  mailer: { label: "FEFCO 0427 Mailer", badge: "E-Commerce", desc: "Subscription & Shopify shipping boxes" },
  pouch: { label: "Stand-Up Pouch", badge: "Doypack", desc: "Coffee, snacks & protein pouches" },
};

const QUICK_PRESETS = [
  { id: "serum", label: "Serum Carton (RTE)", style: "rte" as BoxStyle, l: 45, w: 45, h: 120, cal: 0.4, bleed: 3 },
  { id: "supp", label: "Bottle Box (Auto-Lock)", style: "autolock" as BoxStyle, l: 65, w: 65, h: 135, cal: 0.6, bleed: 3 },
  { id: "mailer", label: "Shopify Mailer (0427)", style: "mailer" as BoxStyle, l: 220, w: 160, h: 70, cal: 1.5, bleed: 5 },
  { id: "coffee", label: "250g Coffee Pouch", style: "pouch" as BoxStyle, l: 130, w: 70, h: 210, cal: 0.15, bleed: 3 },
];

const FAQS = [
  {
    q: "What do the Cut, Crease, and Bleed colors mean in a packaging dieline?",
    a: "Solid lines represent die-cut rules where steel blades cut completely through the board. Dashed lines represent crease (score) folds where panels bend. Dotted outer lines mark the bleed extension (3 mm for folding cartons, 5 mm for corrugated mailers) so artwork extends past the cut edge without leaving white slivers.",
  },
  {
    q: "Can I place the exported SVG or PDF directly into Adobe Illustrator or Esko ArtPro+?",
    a: "Yes. Both the Vector SVG and Print PDF embed true physical millimeter dimensions (1:1 scale). Open the file in Illustrator, put the dieline strokes on a locked non-printing spot swatch (e.g. DieCut / Crease) set to Overprint Stroke, and build your CMYK artwork underneath extending to the Bleed line.",
  },
  {
    q: "How does board caliper or flute thickness affect my box dimensions?",
    a: "Internal dimensions define the product cavity. Thicker stocks like 1.5 mm E-Flute or 3.0 mm B-Flute add bend radius around every fold, so this generator automatically adds caliper-based glue tab, dust flap, and double-wall allowances.",
  },
  {
    q: "When should I pick Reverse Tuck End vs. Straight Tuck End vs. Auto-Lock Bottom?",
    a: "Choose Reverse Tuck End (RTE) for lightweight cartons and maximum print-sheet nesting economy. Choose Straight Tuck End (STE) when you want both raw tuck edges hidden at the back. Choose Auto-Lock Bottom when packaging heavy glass jars, serums, or bottles that could push through a standard tuck bottom.",
  },
];

const safeHex = (v: string, fb: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : fb);
const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

interface DielineResult {
  svg: string;
  blankWidthMm: number;
  blankHeightMm: number;
  canvasWidthMm: number;
  canvasHeightMm: number;
  recommendedSheet: string;
}

function buildDielineSvg(params: {
  style: BoxStyle;
  L: number;
  W: number;
  H: number;
  caliper: number;
  bleed: number;
  showBleed: boolean;
  showDimensions: boolean;
  showLabels: boolean;
  bgColor: string;
  cutColor: string;
  creaseColor: string;
  bleedColor: string;
  textColor: string;
}): DielineResult {
  const L = Math.max(20, Math.min(600, params.L));
  const W = Math.max(15, Math.min(400, params.W));
  const H = Math.max(20, Math.min(600, params.H));
  const cal = Math.max(0.1, Math.min(5, params.caliper));
  const bleed = Math.max(0, Math.min(15, params.bleed));

  const bg = safeHex(params.bgColor, "#FFFFFF");
  const cut = safeHex(params.cutColor, "#E11D48");
  const crease = safeHex(params.creaseColor, "#0284C7");
  const bleedCol = safeHex(params.bleedColor, "#7C3AED");
  const txt = safeHex(params.textColor, "#1E293B");

  const cutPaths: string[] = [];
  const creasePaths: string[] = [];
  const bleedPaths: string[] = [];
  const labelEls: string[] = [];

  let blankW = 0;
  let blankH = 0;

  const glueW = Math.max(12, Math.min(22, Math.round(W * 0.25 + cal * 2)));
  const tuckLip = Math.max(12, Math.min(24, Math.round(W * 0.28 + cal * 2)));
  const dustH = Math.max(12, Math.round(W * 0.52));

  if (params.style === "rte" || params.style === "ste" || params.style === "autolock") {
    // 4 body panels: glueW | L (Front) | W (Right) | L (Back) | W (Left)
    const x0 = glueW;
    const x1 = x0 + L;
    const x2 = x1 + W;
    const x3 = x2 + L;
    const x4 = x3 + W;
    blankW = x4;

    const topFlapH = W + tuckLip;
    const botFlapH = params.style === "autolock" ? Math.round(W * 0.72) : W + tuckLip;
    const yTop = topFlapH;
    const yBot = yTop + H;
    blankH = yBot + botFlapH;

    // Glue tab (left)
    const bevel = Math.min(8, H * 0.1);
    cutPaths.push(`M ${x0},${yTop} L 0,${yTop + bevel} L 0,${yBot - bevel} L ${x0},${yBot}`);
    creasePaths.push(`M ${x0},${yTop} L ${x0},${yBot}`);

    // Vertical body creases
    creasePaths.push(`M ${x1},${yTop} L ${x1},${yBot}`);
    creasePaths.push(`M ${x2},${yTop} L ${x2},${yBot}`);
    creasePaths.push(`M ${x3},${yTop} L ${x3},${yBot}`);
    cutPaths.push(`M ${x4},${yTop} L ${x4},${yBot}`);

    // Top tuck flap (on Back panel [x2..x3] for STE/AutoLock, on Front [x0..x1] for RTE)
    const topTuckX = params.style === "rte" ? x0 : x2;
    const topOtherX = params.style === "rte" ? x2 : x0;
    const r = Math.min(6, tuckLip * 0.4);

    // Top tuck panel + rounded lip
    cutPaths.push(
      `M ${topTuckX},${yTop} L ${topTuckX},${yTop - W} L ${topTuckX + 1.5},${yTop - W} ` +
      `L ${topTuckX + 1.5},${yTop - W - tuckLip + r} Q ${topTuckX + 1.5},${yTop - W - tuckLip} ${topTuckX + 1.5 + r},${yTop - W - tuckLip} ` +
      `L ${topTuckX + L - 1.5 - r},${yTop - W - tuckLip} Q ${topTuckX + L - 1.5},${yTop - W - tuckLip} ${topTuckX + L - 1.5},${yTop - W - tuckLip + r} ` +
      `L ${topTuckX + L - 1.5},${yTop - W} L ${topTuckX + L},${yTop - W} L ${topTuckX + L},${yTop}`
    );
    creasePaths.push(`M ${topTuckX},${yTop} L ${topTuckX + L},${yTop}`);
    creasePaths.push(`M ${topTuckX + 1.5},${yTop - W} L ${topTuckX + L - 1.5},${yTop - W}`);
    // Top open edge on opposite L panel
    cutPaths.push(`M ${topOtherX},${yTop} L ${topOtherX + L},${yTop}`);

    // Top dust flaps on W panels [x1..x2] and [x3..x4]
    for (const dx of [x1, x3]) {
      const slope = Math.min(8, W * 0.18);
      cutPaths.push(`M ${dx},${yTop} L ${dx + slope},${yTop - dustH} L ${dx + W - slope},${yTop - dustH} L ${dx + W},${yTop}`);
      creasePaths.push(`M ${dx},${yTop} L ${dx + W},${yTop}`);
    }

    // Bottom section
    if (params.style === "autolock") {
      // Auto-lock interlocking bottom flaps across all 4 panels
      const fH = botFlapH;
      // Front L panel: crash-lock primary flap with 45-deg diagonal score
      cutPaths.push(`M ${x0},${yBot} L ${x0},${yBot + fH} L ${x0 + L * 0.65},${yBot + fH} L ${x1},${yBot + fH * 0.45} L ${x1},${yBot}`);
      creasePaths.push(`M ${x0},${yBot} L ${x1},${yBot}`);
      creasePaths.push(`M ${x0},${yBot} L ${x0 + L * 0.45},${yBot + fH}`);
      // Side W1 flap
      cutPaths.push(`M ${x1},${yBot} L ${x1 + 3},${yBot + fH * 0.82} L ${x2 - 3},${yBot + fH * 0.82} L ${x2},${yBot}`);
      creasePaths.push(`M ${x1},${yBot} L ${x2},${yBot}`);
      // Back L panel: crash-lock secondary flap
      cutPaths.push(`M ${x2},${yBot} L ${x2},${yBot + fH} L ${x2 + L * 0.65},${yBot + fH} L ${x3},${yBot + fH * 0.45} L ${x3},${yBot}`);
      creasePaths.push(`M ${x2},${yBot} L ${x3},${yBot}`);
      creasePaths.push(`M ${x2},${yBot} L ${x2 + L * 0.45},${yBot + fH}`);
      // Side W2 flap
      cutPaths.push(`M ${x3},${yBot} L ${x3 + 3},${yBot + fH * 0.82} L ${x4 - 3},${yBot + fH * 0.82} L ${x4},${yBot}`);
      creasePaths.push(`M ${x3},${yBot} L ${x4},${yBot}`);
    } else {
      // Bottom tuck flap on Back [x2..x3] (for both RTE and STE!)
      const botTuckX = x2;
      const botOtherX = x0;
      cutPaths.push(
        `M ${botTuckX},${yBot} L ${botTuckX},${yBot + W} L ${botTuckX + 1.5},${yBot + W} ` +
        `L ${botTuckX + 1.5},${yBot + W + tuckLip - r} Q ${botTuckX + 1.5},${yBot + W + tuckLip} ${botTuckX + 1.5 + r},${yBot + W + tuckLip} ` +
        `L ${botTuckX + L - 1.5 - r},${yBot + W + tuckLip} Q ${botTuckX + L - 1.5},${yBot + W + tuckLip} ${botTuckX + L - 1.5},${yBot + W + tuckLip - r} ` +
        `L ${botTuckX + L - 1.5},${yBot + W} L ${botTuckX + L},${yBot + W} L ${botTuckX + L},${yBot}`
      );
      creasePaths.push(`M ${botTuckX},${yBot} L ${botTuckX + L},${yBot}`);
      creasePaths.push(`M ${botTuckX + 1.5},${yBot + W} L ${botTuckX + L - 1.5},${yBot + W}`);
      cutPaths.push(`M ${botOtherX},${yBot} L ${botOtherX + L},${yBot}`);

      for (const dx of [x1, x3]) {
        const slope = Math.min(8, W * 0.18);
        cutPaths.push(`M ${dx},${yBot} L ${dx + slope},${yBot + dustH} L ${dx + W - slope},${yBot + dustH} L ${dx + W},${yBot}`);
        creasePaths.push(`M ${dx},${yBot} L ${dx + W},${yBot}`);
      }
    }

    if (params.showLabels) {
      labelEls.push(`<text x="${x0 + L / 2}" y="${yTop + H / 2}" text-anchor="middle" font-size="${Math.max(4, Math.min(11, L * 0.14))}" font-weight="700" fill="${txt}">FRONT (${L}×${H})</text>`);
      labelEls.push(`<text x="${x1 + W / 2}" y="${yTop + H / 2}" text-anchor="middle" font-size="${Math.max(3.5, Math.min(9, W * 0.16))}" fill="${txt}">SIDE</text>`);
      labelEls.push(`<text x="${x2 + L / 2}" y="${yTop + H / 2}" text-anchor="middle" font-size="${Math.max(4, Math.min(11, L * 0.14))}" font-weight="700" fill="${txt}">BACK (${L}×${H})</text>`);
      labelEls.push(`<text x="${x3 + W / 2}" y="${yTop + H / 2}" text-anchor="middle" font-size="${Math.max(3.5, Math.min(9, W * 0.16))}" fill="${txt}">SIDE</text>`);
      labelEls.push(`<text x="${glueW / 2}" y="${yTop + H / 2}" text-anchor="middle" font-size="${Math.max(3, Math.min(6, glueW * 0.3))}" fill="${txt}" transform="rotate(-90 ${glueW / 2} ${yTop + H / 2})">GLUE</text>`);
    }

    if (params.showBleed && bleed > 0) {
      bleedPaths.push(`M ${-bleed},${-bleed} H ${blankW + bleed} V ${blankH + bleed} H ${-bleed} Z`);
    }
  } else if (params.style === "mailer") {
    // FEFCO 0427 Roll-End Tuck-Front Mailer Box
    const wall = H + cal * 2;
    const wing = Math.max(16, Math.round(H * 0.85));
    const ear = Math.max(14, Math.round(H * 0.55));
    const xBase = wall * 2;
    blankW = L + wall * 4;
    blankH = H + W + H + W + H;

    const y0 = 0;
    const y1 = H; // Front tuck flap
    const y2 = y1 + W; // Lid
    const y3 = y2 + H; // Back wall
    const y4 = y3 + W; // Base
    const y5 = y4 + H; // Front roll wall

    // Lid + Front Tuck
    cutPaths.push(`M ${xBase},${y2} L ${xBase},${y1} L ${xBase + 4},${y0} L ${xBase + L - 4},${y0} L ${xBase + L},${y1} L ${xBase + L},${y2}`);
    creasePaths.push(`M ${xBase},${y1} L ${xBase + L},${y1}`);
    creasePaths.push(`M ${xBase},${y2} L ${xBase + L},${y2}`);

    // Dust wings on Lid
    cutPaths.push(`M ${xBase},${y1 + 4} L ${xBase - ear},${y1 + 10} L ${xBase - ear},${y2 - 4} L ${xBase},${y2}`);
    cutPaths.push(`M ${xBase + L},${y1 + 4} L ${xBase + L + ear},${y1 + 10} L ${xBase + L + ear},${y2 - 4} L ${xBase + L},${y2}`);
    creasePaths.push(`M ${xBase},${y1 + 4} L ${xBase},${y2}`);
    creasePaths.push(`M ${xBase + L},${y1 + 4} L ${xBase + L},${y2}`);

    // Back wall
    cutPaths.push(`M ${xBase},${y2} L ${xBase},${y3}`);
    cutPaths.push(`M ${xBase + L},${y2} L ${xBase + L},${y3}`);
    creasePaths.push(`M ${xBase},${y3} L ${xBase + L},${y3}`);

    // Base + Left/Right Double Roll Walls
    cutPaths.push(`M 0,${y3 + 4} L ${xBase},${y3} M 0,${y3 + 4} L 0,${y4 - 4} L ${xBase},${y4}`);
    cutPaths.push(`M ${xBase + L},${y3} L ${blankW},${y3 + 4} L ${blankW},${y4 - 4} L ${xBase + L},${y4}`);
    creasePaths.push(`M ${wall},${y3 + 2} L ${wall},${y4 - 2}`);
    creasePaths.push(`M ${xBase},${y3} L ${xBase},${y4}`);
    creasePaths.push(`M ${xBase + L},${y3} L ${xBase + L},${y4}`);
    creasePaths.push(`M ${xBase + L + wall},${y3 + 2} L ${xBase + L + wall},${y4 - 2}`);

    // Front roll wall + locking tabs
    cutPaths.push(`M ${xBase},${y4} L ${xBase},${y5} L ${xBase + L},${y5} L ${xBase + L},${y4}`);
    creasePaths.push(`M ${xBase},${y4} L ${xBase + L},${y4}`);
    // Front locking slots on base
    cutPaths.push(`M ${xBase + L * 0.22},${y4 + 1} H ${xBase + L * 0.34}`);
    cutPaths.push(`M ${xBase + L * 0.66},${y4 + 1} H ${xBase + L * 0.78}`);

    if (params.showLabels) {
      labelEls.push(`<text x="${xBase + L / 2}" y="${y1 + W / 2}" text-anchor="middle" font-size="${Math.max(5, Math.min(12, L * 0.08))}" font-weight="700" fill="${txt}">TOP LID (${L}×${W})</text>`);
      labelEls.push(`<text x="${xBase + L / 2}" y="${y3 + W / 2}" text-anchor="middle" font-size="${Math.max(5, Math.min(12, L * 0.08))}" font-weight="700" fill="${txt}">BASE (${L}×${W})</text>`);
      labelEls.push(`<text x="${xBase + L / 2}" y="${y2 + H / 2}" text-anchor="middle" font-size="${Math.max(4, Math.min(9, H * 0.2))}" fill="${txt}">BACK (${H})</text>`);
      labelEls.push(`<text x="${xBase + L / 2}" y="${y4 + H / 2}" text-anchor="middle" font-size="${Math.max(4, Math.min(9, H * 0.2))}" fill="${txt}">FRONT (${H})</text>`);
    }
    if (params.showBleed && bleed > 0) {
      bleedPaths.push(`M ${-bleed},${-bleed} H ${blankW + bleed} V ${blankH + bleed} H ${-bleed} Z`);
    }
    void wing;
  } else {
    // Stand-Up Pouch (Doypack): Front Panel | Back Panel + Bottom Gusset + Zipper & Tear Notch
    const seal = 8;
    const gusset = W;
    const zipY = 26;
    const gap = 12;
    blankW = L * 2 + gap;
    blankH = H + gusset;

    // Front pouch outline
    cutPaths.push(`M 0,0 H ${L} V ${H} H 0 Z`);
    // Back pouch outline
    cutPaths.push(`M ${L + gap},0 H ${L * 2 + gap} V ${H} H ${L + gap} Z`);
    // Bottom gusset fold
    cutPaths.push(`M 0,${H} H ${L} V ${H + gusset} H 0 Z`);
    creasePaths.push(`M 0,${H + gusset / 2} H ${L}`);

    // Heat-seal safe zones + zipper + tear notches
    for (const ox of [0, L + gap]) {
      creasePaths.push(`M ${ox + seal},${seal} H ${ox + L - seal} V ${H - seal} H ${ox + seal} Z`);
      creasePaths.push(`M ${ox + seal},${zipY} H ${ox + L - seal}`);
      // Tear notches
      cutPaths.push(`M ${ox},18 L ${ox + 4},20 L ${ox},22`);
      cutPaths.push(`M ${ox + L},18 L ${ox + L - 4},20 L ${ox + L},22`);
    }

    if (params.showLabels) {
      labelEls.push(`<text x="${L / 2}" y="${H / 2}" text-anchor="middle" font-size="${Math.max(5, Math.min(11, L * 0.1))}" font-weight="700" fill="${txt}">FRONT PANEL (${L}×${H})</text>`);
      labelEls.push(`<text x="${L + gap + L / 2}" y="${H / 2}" text-anchor="middle" font-size="${Math.max(5, Math.min(11, L * 0.1))}" font-weight="700" fill="${txt}">BACK PANEL (${L}×${H})</text>`);
      labelEls.push(`<text x="${L / 2}" y="${H + gusset / 2 - 2}" text-anchor="middle" font-size="${Math.max(4, Math.min(8, gusset * 0.2))}" fill="${txt}">BOTTOM GUSSET (${gusset} mm)</text>`);
      labelEls.push(`<text x="${L / 2}" y="${zipY - 3}" text-anchor="middle" font-size="4.5" fill="${crease}">ZIPPER / TEAR ZONE</text>`);
    }
    if (params.showBleed && bleed > 0) {
      bleedPaths.push(`M ${-bleed},${-bleed} H ${L + bleed} V ${H + gusset + bleed} H ${-bleed} Z`);
      bleedPaths.push(`M ${L + gap - bleed},${-bleed} H ${L * 2 + gap + bleed} V ${H + bleed} H ${L + gap - bleed} Z`);
    }
  }

  const margin = Math.max(18, bleed + 14);
  const canvasW = Math.round((blankW + margin * 2) * 10) / 10;
  const canvasH = Math.round((blankH + margin * 2 + 16) * 10) / 10;
  const strokeW = Math.max(0.45, Math.min(1.4, Math.max(blankW, blankH) / 420));

  const dimEls: string[] = [];
  if (params.showDimensions) {
    dimEls.push(
      `<line x1="0" y1="${-margin * 0.45}" x2="${blankW}" y2="${-margin * 0.45}" stroke="${txt}" stroke-width="${strokeW * 0.7}" opacity="0.6" />`,
      `<text x="${blankW / 2}" y="${-margin * 0.55}" text-anchor="middle" font-size="${Math.max(4.5, strokeW * 7)}" font-weight="700" fill="${txt}">Flat Blank Width: ${blankW.toFixed(1)} mm (${(blankW / 25.4).toFixed(2)} in)</text>`,
      `<text x="${blankW / 2}" y="${blankH + margin * 0.85}" text-anchor="middle" font-size="${Math.max(4, strokeW * 6)}" fill="${txt}" opacity="0.85">Style: ${escapeXml(STYLE_META[params.style].label)} · Internal: ${L}×${W}×${H} mm · Caliper: ${cal} mm · Bleed: ${bleed} mm</text>`
    );
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasW}mm" height="${canvasH}mm" viewBox="${-margin} ${-margin} ${canvasW} ${canvasH}">`,
    `<rect x="${-margin}" y="${-margin}" width="${canvasW}" height="${canvasH}" fill="${bg}" />`,
    `<g id="bleed-layer" fill="none" stroke="${bleedCol}" stroke-width="${strokeW * 0.85}" stroke-dasharray="${strokeW * 3} ${strokeW * 3}">`,
    ...bleedPaths.map((d) => `<path d="${d}" />`),
    `</g>`,
    `<g id="crease-layer" fill="none" stroke="${crease}" stroke-width="${strokeW}" stroke-dasharray="${strokeW * 5} ${strokeW * 3.5}">`,
    ...creasePaths.map((d) => `<path d="${d}" />`),
    `</g>`,
    `<g id="cut-layer" fill="none" stroke="${cut}" stroke-width="${strokeW * 1.15}" stroke-linejoin="round" stroke-linecap="round">`,
    ...cutPaths.map((d) => `<path d="${d}" />`),
    `</g>`,
    `<g id="annotations" font-family="Helvetica, Arial, sans-serif">`,
    ...labelEls,
    ...dimEls,
    `</g>`,
    `</svg>`,
  ].join("\n");

  let recommendedSheet = "SRA3 (320 × 450 mm)";
  const maxDim = Math.max(blankW + bleed * 2, blankH + bleed * 2);
  const minDim = Math.min(blankW + bleed * 2, blankH + bleed * 2);
  if (maxDim > 700 || minDim > 500) recommendedSheet = "B1 / 28×40 in Offset Sheet (707 × 1000 mm)";
  else if (maxDim > 450 || minDim > 320) recommendedSheet = "B2 Press Sheet (500 × 707 mm)";

  return {
    svg,
    blankWidthMm: Math.round(blankW * 10) / 10,
    blankHeightMm: Math.round(blankH * 10) / 10,
    canvasWidthMm: canvasW,
    canvasHeightMm: canvasH,
    recommendedSheet,
  };
}

export default function PackagingDielineClient({ children }: { children?: React.ReactNode }) {
  const [style, setStyle] = useState<BoxStyle>("rte");
  const [unit, setUnit] = useState<Unit>("mm");
  const [lengthMm, setLengthMm] = useState<number>(60);
  const [widthMm, setWidthMm] = useState<number>(45);
  const [heightMm, setHeightMm] = useState<number>(125);
  const [lenStr, setLenStr] = useState<string>("60");
  const [widStr, setWidStr] = useState<string>("45");
  const [hgtStr, setHgtStr] = useState<string>("125");
  const [caliperMm, setCaliperMm] = useState<number>(0.4);
  const [bleedMm, setBleedMm] = useState<number>(3);
  const [showBleed, setShowBleed] = useState<boolean>(true);
  const [showDimensions, setShowDimensions] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);

  const [substrateId, setSubstrateId] = useState<string>("sbs");
  const [bgColor, setBgColor] = useState<string>("#FFFFFF");
  const [cutColor, setCutColor] = useState<string>("#E11D48");
  const [creaseColor, setCreaseColor] = useState<string>("#0284C7");
  const [bleedColor, setBleedColor] = useState<string>("#7C3AED");
  const [textColor, setTextColor] = useState<string>("#1E293B");

  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const applySubstrate = (preset: SubstratePreset) => {
    setSubstrateId(preset.id);
    setBgColor(preset.bg);
    setCutColor(preset.cut);
    setCreaseColor(preset.crease);
    setBleedColor(preset.bleed);
    setTextColor(preset.text);
  };

  const formatDim = (mm: number, u: Unit) => (u === "mm" ? String(Math.round(mm * 10) / 10) : (mm / 25.4).toFixed(2));

  const switchUnit = (nextUnit: Unit) => {
    setUnit(nextUnit);
    setLenStr(formatDim(lengthMm, nextUnit));
    setWidStr(formatDim(widthMm, nextUnit));
    setHgtStr(formatDim(heightMm, nextUnit));
  };

  const applyQuickPreset = (p: (typeof QUICK_PRESETS)[number]) => {
    setStyle(p.style);
    setLengthMm(p.l);
    setWidthMm(p.w);
    setHeightMm(p.h);
    setLenStr(formatDim(p.l, unit));
    setWidStr(formatDim(p.w, unit));
    setHgtStr(formatDim(p.h, unit));
    setCaliperMm(p.cal);
    setBleedMm(p.bleed);
  };

  const parseDim = (raw: string, fallback: number, min: number, max: number) => {
    const n = parseFloat(raw);
    if (!Number.isFinite(n) || n <= 0) return fallback;
    const mm = unit === "mm" ? n : n * 25.4;
    return Math.max(min, Math.min(max, Math.round(mm * 10) / 10));
  };

  const built = useMemo(
    () =>
      buildDielineSvg({
        style,
        L: lengthMm,
        W: widthMm,
        H: heightMm,
        caliper: caliperMm,
        bleed: bleedMm,
        showBleed,
        showDimensions,
        showLabels,
        bgColor,
        cutColor,
        creaseColor,
        bleedColor,
        textColor,
      }),
    [style, lengthMm, widthMm, heightMm, caliperMm, bleedMm, showBleed, showDimensions, showLabels, bgColor, cutColor, creaseColor, bleedColor, textColor]
  );

  const svgDataUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(built.svg)}`,
    [built.svg]
  );

  const fileSlug = `purstech-dieline-${style}-${Math.round(lengthMm)}x${Math.round(widthMm)}x${Math.round(heightMm)}mm`;

  const copySvg = async () => {
    try {
      await navigator.clipboard.writeText(built.svg);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setExportErr("Clipboard blocked by browser permissions. Use Vector SVG download instead.");
    }
  };

  const downloadSvg = () => {
    setExportErr(null);
    const blob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileSlug}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderPngBytes = async (): Promise<Uint8Array> => {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not rasterize SVG dieline"));
      img.src = svgDataUrl;
    });
    const maxPx = 3600;
    const rawW = Math.max(1, Math.round((built.canvasWidthMm / 25.4) * 300));
    const rawH = Math.max(1, Math.round((built.canvasHeightMm / 25.4) * 300));
    const maxDim = Math.max(rawW, rawH);
    const scale = maxDim > maxPx ? maxPx / maxDim : maxDim < 1200 ? 1200 / maxDim : 1;
    const cw = Math.max(1, Math.round(rawW * scale));
    const ch = Math.max(1, Math.round(rawH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.fillStyle = safeHex(bgColor, "#FFFFFF");
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(img, 0, 0, cw, ch);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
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
      a.download = `${fileSlug}-300dpi.png`;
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
      const ptW = (built.canvasWidthMm / 25.4) * 72;
      const ptH = (built.canvasHeightMm / 25.4) * 72;
      const page = pdf.addPage([ptW, ptH]);
      const embedded = await pdf.embedPng(pngBytes);
      page.drawImage(embedded, { x: 0, y: 0, width: ptW, height: ptH });
      const pdfBytes = await pdf.save();
      const blob = new Blob([pdfBytes.buffer as ArrayBuffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileSlug}-1to1.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PDF export failed");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col">
      {/* Top Navbar */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-4">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0">
            Purs<span className="text-[#A78BFA]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6 text-sm">
            <Link href="/tools" className="text-gray-400 hover:text-white transition-colors font-medium py-1.5">All Tools</Link>
            <Link href="/categories/print-packaging" className="hidden sm:inline text-gray-400 hover:text-white transition-colors font-medium py-1.5">Print &amp; Packaging</Link>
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
          <Link href="/categories/print-packaging" className="hover:text-white transition-colors">Print &amp; Packaging</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300">Packaging Dieline Generator</span>
        </nav>

        {children}

        {/* Quick Presets Bar */}
        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4 mb-6 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(STYLE_META) as BoxStyle[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={style === key}
                onClick={() => setStyle(key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  style === key
                    ? "bg-[#6C3AFF] text-white shadow-lg shadow-[#6C3AFF]/25"
                    : "bg-[#1A1A2E] text-gray-300 hover:text-white border border-white/10"
                }`}
              >
                {STYLE_META[key].label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-gray-400 mr-1 font-semibold">Presets:</span>
            {QUICK_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyQuickPreset(p)}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main 2-Column Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT CONTROLS (5 cols) */}
          <div className="lg:col-span-5 space-y-5 min-w-0">
            {/* 1. Internal Dimensions */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">1. Internal Dimensions &amp; Units</h2>
                <div className="inline-flex rounded-lg bg-[#0A0A14] p-0.5 border border-white/10">
                  {(["mm", "in"] as Unit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      aria-pressed={unit === u}
                      onClick={() => switchUnit(u)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors ${
                        unit === u ? "bg-[#6C3AFF] text-white" : "text-gray-400 hover:text-white"
                      }`}
                    >
                      {u.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="dieline-length" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    {style === "pouch" ? `Width (${unit})` : `Length L (${unit})`}
                  </label>
                  <input
                    id="dieline-length"
                    type="number"
                    inputMode="decimal"
                    min={unit === "mm" ? 20 : 0.8}
                    max={unit === "mm" ? 600 : 23.6}
                    step={unit === "mm" ? "1" : "0.1"}
                    value={lenStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setLenStr(raw);
                      const n = parseFloat(raw);
                      if (Number.isFinite(n) && n > 0) setLengthMm(parseDim(raw, lengthMm, 20, 600));
                    }}
                    onBlur={() => {
                      const clamped = parseDim(lenStr, lengthMm, 20, 600);
                      setLengthMm(clamped);
                      setLenStr(formatDim(clamped, unit));
                    }}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                  />
                </div>
                <div>
                  <label htmlFor="dieline-width" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    {style === "pouch" ? `Gusset (${unit})` : `Width W (${unit})`}
                  </label>
                  <input
                    id="dieline-width"
                    type="number"
                    inputMode="decimal"
                    min={unit === "mm" ? 15 : 0.6}
                    max={unit === "mm" ? 400 : 15.7}
                    step={unit === "mm" ? "1" : "0.1"}
                    value={widStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setWidStr(raw);
                      const n = parseFloat(raw);
                      if (Number.isFinite(n) && n > 0) setWidthMm(parseDim(raw, widthMm, 15, 400));
                    }}
                    onBlur={() => {
                      const clamped = parseDim(widStr, widthMm, 15, 400);
                      setWidthMm(clamped);
                      setWidStr(formatDim(clamped, unit));
                    }}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                  />
                </div>
                <div>
                  <label htmlFor="dieline-height" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    {style === "pouch" ? `Height (${unit})` : `Depth H (${unit})`}
                  </label>
                  <input
                    id="dieline-height"
                    type="number"
                    inputMode="decimal"
                    min={unit === "mm" ? 20 : 0.8}
                    max={unit === "mm" ? 600 : 23.6}
                    step={unit === "mm" ? "1" : "0.1"}
                    value={hgtStr}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setHgtStr(raw);
                      const n = parseFloat(raw);
                      if (Number.isFinite(n) && n > 0) setHeightMm(parseDim(raw, heightMm, 20, 600));
                    }}
                    onBlur={() => {
                      const clamped = parseDim(hgtStr, heightMm, 20, 600);
                      setHeightMm(clamped);
                      setHgtStr(formatDim(clamped, unit));
                    }}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                  />
                </div>
              </div>
            </div>

            {/* 2. Board Stock, Caliper & Bleed */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-white">2. Board Caliper, Bleed &amp; Layers</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="dieline-stock" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    Board / Flute Stock
                  </label>
                  <select
                    id="dieline-stock"
                    value={caliperMm}
                    onChange={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) setCaliperMm(Math.max(0.1, Math.min(6, v))); }}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#6C3AFF]"
                  >
                    {BOARD_STOCKS.map((s) => (
                      <option key={s.id} value={s.mm}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="dieline-bleed" className="block text-[11px] text-gray-400 font-semibold mb-1">
                    Bleed Margin: <strong className="text-[#00D4FF]">{bleedMm} mm</strong>
                  </label>
                  <input
                    id="dieline-bleed"
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={bleedMm}
                    onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v)) setBleedMm(Math.max(0, Math.min(15, Math.round(v)))); }}
                    className="w-full accent-[#6C3AFF] mt-1.5"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-gray-300 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showBleed} onChange={(e) => setShowBleed(e.target.checked)} className="accent-[#6C3AFF]" />
                  Show Bleed Layer
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} className="accent-[#6C3AFF]" />
                  Panel Labels
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showDimensions} onChange={(e) => setShowDimensions(e.target.checked)} className="accent-[#6C3AFF]" />
                  Dimension Spec Footer
                </label>
              </div>
            </div>

            {/* 3. Recolor & Substrate Studio */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-white">3. Substrate &amp; Layer Colors</h2>
                <button
                  type="button"
                  onClick={() => applySubstrate(SUBSTRATE_PRESETS[0])}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 transition-colors"
                >
                  ↺ Reset Default
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {SUBSTRATE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={substrateId === preset.id}
                    onClick={() => applySubstrate(preset)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      substrateId === preset.id
                        ? "border-[#6C3AFF] bg-[#6C3AFF]/20 text-white"
                        : "border-white/10 bg-[#0A0A14] text-gray-300 hover:border-white/25"
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-white/30" style={{ backgroundColor: preset.bg }} />
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-2.5 py-2 text-[11px] text-gray-300">
                  <span>Cut</span>
                  <input type="color" aria-label="Cut line color" value={cutColor} onChange={(e) => setCutColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                </label>
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-2.5 py-2 text-[11px] text-gray-300">
                  <span>Crease</span>
                  <input type="color" aria-label="Crease line color" value={creaseColor} onChange={(e) => setCreaseColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                </label>
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-2.5 py-2 text-[11px] text-gray-300">
                  <span>Bleed</span>
                  <input type="color" aria-label="Bleed line color" value={bleedColor} onChange={(e) => setBleedColor(e.target.value)} className="w-6 h-5 bg-transparent cursor-pointer" />
                </label>
              </div>
            </div>
          </div>

          {/* RIGHT LIVE PROOF & EXPORTS (7 cols) */}
          <div className="lg:col-span-7 space-y-4 min-w-0 lg:sticky lg:top-20">
            {/* Press Sheet & Flat Blank Telemetry */}
            <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-emerald-300 uppercase tracking-wider">
                  ✓ 1:1 Press-Ready Vector Dieline ({STYLE_META[style].badge})
                </div>
                <div className="text-xs text-gray-300 mt-1">
                  Flat Blank: <strong className="text-white">{built.blankWidthMm} × {built.blankHeightMm} mm</strong>{" "}
                  ({(built.blankWidthMm / 25.4).toFixed(2)} × {(built.blankHeightMm / 25.4).toFixed(2)} in) · Min Sheet:{" "}
                  <strong className="text-[#00D4FF]">{built.recommendedSheet}</strong>
                </div>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 text-gray-300">
                  <span className="w-3.5 h-0.5 inline-block" style={{ backgroundColor: cutColor }} /> Cut
                </span>
                <span className="inline-flex items-center gap-1.5 text-gray-300">
                  <span className="w-3.5 h-0.5 inline-block border-t-2 border-dashed" style={{ borderColor: creaseColor }} /> Crease
                </span>
                <span className="inline-flex items-center gap-1.5 text-gray-300">
                  <span className="w-3.5 h-0.5 inline-block border-t-2 border-dotted" style={{ borderColor: bleedColor }} /> Bleed
                </span>
              </div>
            </div>

            {/* Live Vector Preview Canvas */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-white">Live Vector Dieline Proof (Exact mm)</span>
                <span className="text-xs font-mono text-[#00D4FF]">
                  {built.canvasWidthMm} × {built.canvasHeightMm} mm
                </span>
              </div>
              <div className="bg-[#0A0A14] rounded-xl p-4 flex items-center justify-center min-h-[340px] border border-white/5 overflow-hidden">
                <img
                  src={svgDataUrl}
                  alt={`${STYLE_META[style].label} vector dieline proof`}
                  className="max-w-full max-h-[420px] w-auto h-auto rounded shadow-2xl"
                />
              </div>

              {/* Export Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
                <button
                  type="button"
                  onClick={copySvg}
                  className="py-2.5 px-3 rounded-xl bg-[#1E1E32] hover:bg-[#2A2A44] text-white text-xs font-bold transition-all"
                >
                  {copied ? "✓ Copied SVG" : "📋 Copy SVG"}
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
          <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">
              Packaging Dieline Prepress Specifications (FEFCO, ECMA &amp; Print Tolerance)
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              Accurate structural dielines prevent the most expensive packaging press mistakes: misaligned fold
              panels, crushed dust flaps, and artwork cut short of the trim edge. Every template exported from this
              studio uses true physical millimeters with separate Cut, Crease, and Bleed stroke groups ready for
              Adobe Illustrator, Esko ArtPro+, and commercial die-cutting plotters.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-gray-400">
                    <th className="py-2.5 pr-4">Structural Style</th>
                    <th className="py-2.5 pr-4">Recommended Stock</th>
                    <th className="py-2.5 pr-4">Bleed Margin</th>
                    <th className="py-2.5">Best Commercial Use Case</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-gray-300">
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Reverse Tuck End (RTE)</td>
                    <td className="py-2.5 pr-4">16pt–20pt SBS (0.4–0.5 mm)</td>
                    <td className="py-2.5 pr-4 text-[#00D4FF]">3 mm</td>
                    <td className="py-2.5">Cosmetics, dropper bottles, lightweight pharma &amp; retail cartons</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Auto-Lock Bottom</td>
                    <td className="py-2.5 pr-4">20pt–24pt SBS (0.5–0.6 mm)</td>
                    <td className="py-2.5 pr-4 text-[#00D4FF]">3 mm</td>
                    <td className="py-2.5">Heavy glass jars, supplement bottles, candles &amp; cosmetics</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">FEFCO 0427 Mailer</td>
                    <td className="py-2.5 pr-4">E-Flute (1.5 mm) or B-Flute (3.0 mm)</td>
                    <td className="py-2.5 pr-4 text-[#00D4FF]">5 mm</td>
                    <td className="py-2.5">Shopify D2C shipping boxes, influencer kits &amp; subscription mailers</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Stand-Up Pouch (Doypack)</td>
                    <td className="py-2.5 pr-4">Mylar / Barrier Film (0.15 mm)</td>
                    <td className="py-2.5 pr-4 text-[#00D4FF]">3 mm + 8 mm seal</td>
                    <td className="py-2.5">Coffee beans, protein powders, snacks &amp; botanical refills</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* FAQs */}
          <section className="space-y-3">
            <h2 className="text-xl font-extrabold text-white">Frequently Asked Questions</h2>
            {FAQS.map((f, i) => (
              <details key={i} className="group bg-[#13131F] border border-white/5 rounded-2xl overflow-hidden hover:border-[#6C3AFF]/30 transition-all">
                <summary className="px-6 py-4 cursor-pointer flex items-center justify-between gap-4 text-white font-semibold text-sm list-none">
                  <span>{f.q}</span>
                  <span className="text-[#A78BFA] text-xl flex-shrink-0 transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="px-6 pb-5 text-gray-400 text-sm leading-relaxed">{f.a}</div>
              </details>
            ))}
          </section>

          {/* Related Print & Packaging Suite */}
          <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#00D4FF]">
              Complete Print &amp; Packaging Workflow
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { href: "/tools/cmyk-pantone-converter", icon: "🎨", name: "Pantone & CMYK Converter", desc: "Match spot Pantone PMS, ΔE2000 & TAC ink limits" },
                { href: "/tools/prepress-qc-inspector", icon: "🖨️", name: "Prepress QC Inspector", desc: "Check CMYK TAC %, bleed & 300 DPI before press" },
                { href: "/tools/nutrition-label-generator", icon: "🥗", name: "Nutrition & Supplement Studio", desc: "FDA 21 CFR 101.9 & 101.36 vector panels" },
                { href: "/tools/amazon-barcode-generator", icon: "🏷️", name: "Amazon FNSKU & UPC Studio", desc: "GS1-compliant 1D retail & FBA barcodes" },
                { href: "/tools/gs1-digital-link-qr-generator", icon: "📱", name: "GS1 Digital Link QR Studio", desc: "Sunrise 2027 2D retail POS QR codes" },
                { href: "/blog/packaging-dieline-design-guide-fefco-bleed-caliper", icon: "📖", name: "Packaging Dieline Guide", desc: "Complete FEFCO, bleed & caliper prepress manual" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="bg-[#0A0A14] border border-white/5 hover:border-[#6C3AFF]/40 rounded-xl p-4 transition-all group"
                >
                  <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors">
                    {item.icon} {item.name}
                  </div>
                  <div className="text-xs text-gray-400 mt-1">{item.desc}</div>
                </Link>
              ))}
            </div>
          </section>
        </article>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 mt-16 py-10 text-center bg-[#0A0A14] w-full">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight">
            Purs<span className="text-[#A78BFA]">Tech</span>
          </Link>
          <p className="text-xs text-gray-400 mt-1.5">
            80+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
          </p>
        </div>
      </footer>
    </div>
  );
}
