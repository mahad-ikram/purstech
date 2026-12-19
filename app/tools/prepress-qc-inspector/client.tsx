"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import AdSlot from "@/components/AdSlot";
import { useTrackTool } from "@/hooks/useTrackTool";

type QcMode = "tac" | "registration" | "breakout" | "softproof";
type PaperStock = "coated" | "uncoated" | "kraft";

interface TacPreset {
  id: string;
  label: string;
  limit: number;
  standard: string;
  hint: string;
}

const TAC_PRESETS: TacPreset[] = [
  { id: "flexo", label: "Flexo / Corrugated", limit: 240, standard: "FIRST / Flexo", hint: "Labels, corrugated boxes, flexible pouches" },
  { id: "uncoated", label: "Uncoated Offset", limit: 280, standard: "ISO 12647-2 Uncoated", hint: "Booklets, letterheads, matte uncoated stock" },
  { id: "coated", label: "Coated Offset", limit: 300, standard: "FOGRA39 / GRACoL", hint: "Brochures, folding cartons, coated magazines" },
  { id: "sheetfed", label: "Sheetfed High-Ink", limit: 320, standard: "Sheetfed Coated", hint: "High-end gloss catalogs & luxury packaging" },
];

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB hard cap
const MAX_DECODED_PIXELS = 16_777_216; // 16 MP decompression bomb cap
const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);

interface QcStats {
  width: number;
  height: number;
  peakTac: number;
  avgTac: number;
  overLimitPct: number;
  criticalPct: number;
  breakoutPct: number;
  outOfGamutPct: number;
  status: "PASS" | "WARN" | "FAIL";
}

interface CursorProbe {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
  c: number;
  m: number;
  yPct: number;
  k: number;
  tac: number;
}

/**
 * Calibrated sRGB -> CMYK estimation with realistic GCR (Gray Component Replacement)
 * for rapid browser-side prepress preflight. Returns C, M, Y, K in 0..100 and TAC in 0..400.
 */
/**
 * Verify binary magic bytes for PNG, JPEG, or WebP to block MIME-spoofed uploads.
 */
async function hasValidRasterMagicBytes(file: File): Promise<boolean> {
  try {
    const buf = await file.slice(0, 12).arrayBuffer();
    const b = new Uint8Array(buf);
    if (b.length < 12) return false;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    // JPEG: FF D8 FF
    const isJpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    // WebP: RIFF....WEBP
    const isWebp =
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
    return isPng || isJpg || isWebp;
  } catch {
    return false;
  }
}

function rgbToCmykGcr(r: number, g: number, b: number, gcrStrength = 0.65) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const cRaw = 1 - rn;
  const mRaw = 1 - gn;
  const yRaw = 1 - bn;

  const minCmy = Math.min(cRaw, mRaw, yRaw);
  // Apply realistic GCR so dark shadows reflect rich black rather than naive 100% UCR
  const k = minCmy * gcrStrength + Math.pow(minCmy, 2.2) * (1 - gcrStrength);
  const denom = 1 - k * 0.85;

  const c = Math.max(0, Math.min(1, (cRaw - k * 0.82) / (denom || 1))) * 100;
  const m = Math.max(0, Math.min(1, (mRaw - k * 0.82) / (denom || 1))) * 100;
  const y = Math.max(0, Math.min(1, (yRaw - k * 0.82) / (denom || 1))) * 100;
  const kPct = Math.max(0, Math.min(1, k)) * 100;
  const tac = c + m + y + kPct;

  return { c, m, y, k: kPct, tac };
}

/**
 * Heuristic check for vivid sRGB colors that clip noticeably when converted to CMYK coated gamut
 */
function isOutOfCmykGamut(r: number, g: number, b: number): boolean {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const sat = max === 0 ? 0 : (max - min) / max;

  // Neon greens, electric blues, and hyper-saturated RGB violets clip hardest in CMYK
  const neonGreen = gn > 0.72 && rn < 0.42 && bn < 0.45 && sat > 0.55;
  const electricBlue = bn > 0.78 && rn < 0.35 && gn < 0.58 && sat > 0.62;
  const vividViolet = rn > 0.58 && bn > 0.78 && gn < 0.32 && sat > 0.6;
  const neonOrange = rn > 0.94 && gn > 0.38 && gn < 0.68 && bn < 0.14 && sat > 0.85;
  return neonGreen || electricBlue || vividViolet || neonOrange;
}

/**
 * Programmatically draws a realistic packaging label proof onto an offscreen canvas
 * so users get instant <1s interactive inspection with intentional prepress traps to discover.
 */
function createSamplePackagingCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 960;
  c.height = 600;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Warm cream stock base
  ctx.fillStyle = "#FBF8F3";
  ctx.fillRect(0, 0, 960, 600);

  // Subtle 2%–4% highlight fade band (triggers Breakout Dot Drop-Off detector)
  const fadeGrad = ctx.createLinearGradient(40, 40, 920, 40);
  fadeGrad.addColorStop(0, "#FAF6F0");
  fadeGrad.addColorStop(0.5, "#F2ECE4");
  fadeGrad.addColorStop(1, "#FFFFFF");
  ctx.fillStyle = fadeGrad;
  ctx.fillRect(36, 36, 888, 92);

  // Deep espresso rich-black left panel (intentionally ~320%+ TAC to demonstrate TAC Heatmap)
  const darkGrad = ctx.createLinearGradient(36, 145, 560, 560);
  darkGrad.addColorStop(0, "#050608");
  darkGrad.addColorStop(0.5, "#110B14");
  darkGrad.addColorStop(1, "#020305");
  ctx.fillStyle = darkGrad;
  ctx.fillRect(36, 145, 540, 415);

  // Deep crimson shadow vignette (high TAC zone)
  const rad = ctx.createRadialGradient(210, 350, 20, 210, 350, 220);
  rad.addColorStop(0, "#2A0812");
  rad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rad;
  ctx.fillRect(36, 145, 540, 415);

  // Right product specification card
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(600, 145, 324, 415);
  ctx.strokeStyle = "#1E293B";
  ctx.lineWidth = 2;
  ctx.strokeRect(600, 145, 324, 415);

  // Out-of-gamut neon RGB green organic badge (triggers Soft-Proof Gamut Warning)
  ctx.fillStyle = "#00FF66";
  ctx.beginPath();
  ctx.moveTo(634, 170);
  ctx.arcTo(900, 170, 900, 226, 10);
  ctx.arcTo(900, 226, 624, 226, 10);
  ctx.arcTo(624, 226, 624, 170, 10);
  ctx.arcTo(624, 170, 900, 170, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#042F1A";
  ctx.font = "bold 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("100% NEON RGB BADGE", 648, 205);

  // Electric RGB blue accent bar (also out-of-gamut)
  ctx.fillStyle = "#1D4ED8";
  ctx.fillRect(624, 246, 276, 12);

  // Soft 1–3% highlight vignette circle inside right card
  const dotGrad = ctx.createRadialGradient(762, 345, 6, 762, 345, 78);
  dotGrad.addColorStop(0, "#E7EEF8");
  dotGrad.addColorStop(0.7, "#F5F8FC");
  dotGrad.addColorStop(1, "#FFFFFF");
  ctx.fillStyle = dotGrad;
  ctx.beginPath();
  ctx.arc(762, 345, 78, 0, Math.PI * 2);
  ctx.fill();

  // Brand typography on dark panel (reversed white text — ideal for Registration Error test)
  ctx.fillStyle = "#F59E0B";
  ctx.font = "bold 16px system-ui, -apple-system, sans-serif";
  ctx.fillText("ARTISAN ROASTERS • PACKAGING PROOF", 70, 196);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 48px system-ui, -apple-system, sans-serif";
  ctx.fillText("OBSIDIAN", 68, 260);
  ctx.fillText("ESPRESSO", 68, 314);

  // Fine reversed text on rich black (shows misregistration immediately)
  ctx.fillStyle = "#E2E8F0";
  ctx.font = "500 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("NET WT 12 OZ (340g) • WHOLE BEAN SINGLE ORIGIN", 70, 354);
  ctx.fillStyle = "#CBD5E1";
  ctx.font = "400 11px system-ui, -apple-system, sans-serif";
  ctx.fillText("Fine 6pt reversed text on 4-color rich black — test ±0.25mm CMYK plate shift", 70, 380);

  // Thin CMYK registration crosshair + color bar at bottom of dark panel
  const swatches = ["#00AEEF", "#EC008C", "#FFF200", "#111111", "#FF5500"];
  swatches.forEach((hex, idx) => {
    ctx.fillStyle = hex;
    ctx.fillRect(70 + idx * 54, 492, 46, 26);
  });

  // Top header text on pale gradient
  ctx.fillStyle = "#334155";
  ctx.font = "bold 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("SAMPLE PACKAGING ARTWORK — 2% HIGHLIGHT FADE + 330% RICH BLACK + NEON RGB", 64, 90);

  // Right card fine spec lines
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("PREPRESS TEST TARGETS", 624, 458);
  ctx.fillStyle = "#475569";
  ctx.font = "400 12px system-ui, -apple-system, sans-serif";
  ctx.fillText("• Dark Panel: ~325% TAC (triggers 240–300% limits)", 624, 484);
  ctx.fillText("• Top & Circle: 1–4% highlight breakout zone", 624, 506);
  ctx.fillText("• Neon Badge: Out-of-CMYK-gamut sRGB warning", 624, 528);

  return c;
}

export default function PrepressQcClient() {
  useTrackTool("prepress-qc-inspector", "print");

  const [mode, setMode] = useState<QcMode>("tac");
  const [sourceName, setSourceName] = useState<string>("sample-packaging-proof.png");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Mode 1: TAC Ink Limit controls
  const [tacLimit, setTacLimit] = useState<number>(280);
  const [gcrStrength, setGcrStrength] = useState<number>(0.65);
  const [overlayOpacity, setOverlayOpacity] = useState<number>(0.78);

  // Mode 2: CMYK Registration Error controls (mm)
  const [dpi, setDpi] = useState<number>(300);
  const [shiftC, setShiftC] = useState<{ x: number; y: number }>({ x: 0.18, y: -0.08 });
  const [shiftM, setShiftM] = useState<{ x: number; y: number }>({ x: -0.14, y: 0.14 });
  const [shiftY, setShiftY] = useState<{ x: number; y: number }>({ x: 0.08, y: 0.12 });
  const [shiftK, setShiftK] = useState<{ x: number; y: number }>({ x: 0.0, y: 0.0 });
  const [platesOn, setPlatesOn] = useState<{ c: boolean; m: boolean; y: boolean; k: boolean }>({
    c: true,
    m: true,
    y: true,
    k: true,
  });

  // Mode 3: Breakout Highlight Dot Drop-Off controls
  const [breakoutMin, setBreakoutMin] = useState<number>(1);
  const [breakoutMax, setBreakoutMax] = useState<number>(4);

  // Mode 4: Print Soft-Proof controls
  const [tviGain, setTviGain] = useState<number>(16); // % midtone dot gain
  const [paperStock, setPaperStock] = useState<PaperStock>("uncoated");
  const [showGamutWarn, setShowGamutWarn] = useState<boolean>(true);

  const [stats, setStats] = useState<QcStats>({
    width: 960,
    height: 600,
    peakTac: 0,
    avgTac: 0,
    overLimitPct: 0,
    criticalPct: 0,
    breakoutPct: 0,
    outOfGamutPct: 0,
    status: "PASS",
  });
  const [probe, setProbe] = useState<CursorProbe | null>(null);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageVersion, setImageVersion] = useState<number>(0);

  // Cleanup any object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  // Load instant packaging sample on initial mount
  const loadSampleArtwork = useCallback(() => {
    setErrorMsg("");
    sourceCanvasRef.current = createSamplePackagingCanvas();
    setSourceName("sample-packaging-proof.png (Built-in Test Target)");
    setImageVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    loadSampleArtwork();
  }, [loadSampleArtwork]);

  // Secure image upload handler (PNG/JPG/WebP magic-byte verified, <= 20 MB, <= 16 MP)
  const handleFile = useCallback(async (file: File) => {
    setErrorMsg("");

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".svg") || file.type === "image/svg+xml") {
      setErrorMsg("SVG files are blocked for security. Please upload a raster PNG, JPEG, or WebP print proof.");
      return;
    }
    if (!ALLOWED_MIME.has(file.type)) {
      setErrorMsg("Unsupported format. Please upload a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorMsg(`File exceeds the 20 MB browser safety limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`);
      return;
    }
    const validBytes = await hasValidRasterMagicBytes(file);
    if (!validBytes) {
      setErrorMsg("Invalid or spoofed image header. Only genuine binary PNG, JPEG, or WebP files are accepted.");
      return;
    }

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }

    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;

    const img = new Image();
    img.onload = () => {
      const totalPixels = img.naturalWidth * img.naturalHeight;
      if (totalPixels > MAX_DECODED_PIXELS) {
        URL.revokeObjectURL(url);
        objectUrlRef.current = null;
        setErrorMsg(
          `Image resolution (${img.naturalWidth}×${img.naturalHeight} = ${(totalPixels / 1_000_000).toFixed(1)} MP) exceeds the 16 MP browser safety cap. Resize it first with our Image Resizer.`
        );
        return;
      }

      // Scale preview buffer smoothly if larger than 1600px on longest side for 60fps sliders
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const ctx = off.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        sourceCanvasRef.current = off;
        setSourceName(`${file.name} (${img.naturalWidth}×${img.naturalHeight})`);
        setImageVersion((v) => v + 1);
      }

      URL.revokeObjectURL(url);
      objectUrlRef.current = null;
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      objectUrlRef.current = null;
      setErrorMsg("Could not decode image file. Please try another PNG, JPEG, or WebP proof.");
    };
    img.src = url;
  }, []);

  // Core Inspection Rendering Pipeline
  useEffect(() => {
    const src = sourceCanvasRef.current;
    const dst = displayCanvasRef.current;
    if (!src || !dst) return;

    const w = src.width;
    const h = src.height;
    dst.width = w;
    dst.height = h;

    const sCtx = src.getContext("2d", { willReadFrequently: true });
    const dCtx = dst.getContext("2d");
    if (!sCtx || !dCtx) return;

    const srcData = sCtx.getImageData(0, 0, w, h);
    const s = srcData.data;
    const outImg = dCtx.createImageData(w, h);
    const o = outImg.data;
    const totalPx = w * h;

    let peakTac = 0;
    let sumTac = 0;
    let overCount = 0;
    let critCount = 0;
    let breakoutCount = 0;
    let gamutCount = 0;

    // Precompute registration pixel offsets (mm -> pixels at active DPI, scaled relative to artwork width)
    const pxPerMm = (dpi / 25.4) * (w / 1400);
    const offCx = Math.round(shiftC.x * pxPerMm * 2.2);
    const offCy = Math.round(shiftC.y * pxPerMm * 2.2);
    const offMx = Math.round(shiftM.x * pxPerMm * 2.2);
    const offMy = Math.round(shiftM.y * pxPerMm * 2.2);
    const offYx = Math.round(shiftY.x * pxPerMm * 2.2);
    const offYy = Math.round(shiftY.y * pxPerMm * 2.2);
    const offKx = Math.round(shiftK.x * pxPerMm * 2.2);
    const offKy = Math.round(shiftK.y * pxPerMm * 2.2);

    const samplePlate = (px: number, py: number) => {
      const cx = Math.max(0, Math.min(w - 1, px));
      const cy = Math.max(0, Math.min(h - 1, py));
      const idx = (cy * w + cx) * 4;
      return rgbToCmykGcr(s[idx], s[idx + 1], s[idx + 2], gcrStrength);
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = s[i];
        const g = s[i + 1];
        const b = s[i + 2];

        const cmyk = rgbToCmykGcr(r, g, b, gcrStrength);
        const tac = cmyk.tac;
        if (tac > peakTac) peakTac = tac;
        sumTac += tac;

        if (tac > tacLimit) overCount++;
        if (tac > tacLimit + 25) critCount++;

        const inBreakout =
          (cmyk.c >= breakoutMin && cmyk.c <= breakoutMax) ||
          (cmyk.m >= breakoutMin && cmyk.m <= breakoutMax) ||
          (cmyk.y >= breakoutMin && cmyk.y <= breakoutMax) ||
          (cmyk.k >= breakoutMin && cmyk.k <= breakoutMax);
        if (inBreakout) breakoutCount++;

        const outGamut = isOutOfCmykGamut(r, g, b);
        if (outGamut) gamutCount++;

        if (mode === "tac") {
          const gray = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
          const dimR = Math.round(gray * 0.45 + r * 0.25);
          const dimG = Math.round(gray * 0.45 + g * 0.25);
          const dimB = Math.round(gray * 0.45 + b * 0.25);

          if (tac > tacLimit + 25) {
            // Critical over-ink: Vivid Red-Magenta
            o[i] = Math.round(dimR * (1 - overlayOpacity) + 239 * overlayOpacity);
            o[i + 1] = Math.round(dimG * (1 - overlayOpacity) + 35 * overlayOpacity);
            o[i + 2] = Math.round(dimB * (1 - overlayOpacity) + 95 * overlayOpacity);
          } else if (tac > tacLimit) {
            // Warning over-ink: Bright Amber-Yellow
            o[i] = Math.round(dimR * (1 - overlayOpacity) + 250 * overlayOpacity);
            o[i + 1] = Math.round(dimG * (1 - overlayOpacity) + 204 * overlayOpacity);
            o[i + 2] = Math.round(dimB * (1 - overlayOpacity) + 21 * overlayOpacity);
          } else {
            o[i] = dimR;
            o[i + 1] = dimG;
            o[i + 2] = dimB;
          }
          o[i + 3] = 255;
        } else if (mode === "registration") {
          const cVal = platesOn.c ? samplePlate(x - offCx, y - offCy).c / 100 : 0;
          const mVal = platesOn.m ? samplePlate(x - offMx, y - offMy).m / 100 : 0;
          const yVal = platesOn.y ? samplePlate(x - offYx, y - offYy).y / 100 : 0;
          const kVal = platesOn.k ? samplePlate(x - offKx, y - offKy).k / 100 : 0;

          o[i] = Math.round(255 * (1 - Math.min(1, cVal)) * (1 - kVal * 0.92));
          o[i + 1] = Math.round(255 * (1 - Math.min(1, mVal)) * (1 - kVal * 0.92));
          o[i + 2] = Math.round(255 * (1 - Math.min(1, yVal)) * (1 - kVal * 0.92));
          o[i + 3] = 255;
        } else if (mode === "breakout") {
          const gray = Math.round(r * 0.3 + g * 0.59 + b * 0.11);
          if (inBreakout) {
            // Highlight vulnerable 1-4% dots in electric cyan
            o[i] = Math.round(gray * 0.25 + 6 * 0.75);
            o[i + 1] = Math.round(gray * 0.25 + 214 * 0.75);
            o[i + 2] = Math.round(gray * 0.25 + 245 * 0.75);
          } else {
            o[i] = Math.round(gray * 0.55 + r * 0.45);
            o[i + 1] = Math.round(gray * 0.55 + g * 0.45);
            o[i + 2] = Math.round(gray * 0.55 + b * 0.45);
          }
          o[i + 3] = 255;
        } else {
          // Soft-Proof Preview: TVI Midtone Dot Gain + Paper White Point + Gamut Warning
          const applyTvi = (inkPct: number) => {
            const p = inkPct / 100;
            const gain = (tviGain / 100) * 4 * p * (1 - p);
            return Math.min(1, p + gain);
          };

          const cT = applyTvi(cmyk.c);
          const mT = applyTvi(cmyk.m);
          const yT = applyTvi(cmyk.y);
          const kT = applyTvi(cmyk.k);

          // Paper stock tint & max ink density (black point compression)
          const paper =
            paperStock === "coated"
              ? { pr: 251, pg: 251, pb: 252, dmax: 0.94 }
              : paperStock === "uncoated"
              ? { pr: 244, pg: 240, pb: 232, dmax: 0.84 }
              : { pr: 214, pg: 186, pb: 146, dmax: 0.78 };

          let pr = Math.round(paper.pr * (1 - cT * paper.dmax) * (1 - kT * paper.dmax));
          let pg = Math.round(paper.pg * (1 - mT * paper.dmax) * (1 - kT * paper.dmax));
          let pb = Math.round(paper.pb * (1 - yT * paper.dmax) * (1 - kT * paper.dmax));

          if (showGamutWarn && outGamut) {
            pr = Math.round(pr * 0.35 + 163 * 0.65);
            pg = Math.round(pg * 0.35 + 230 * 0.65);
            pb = Math.round(pb * 0.35 + 53 * 0.65);
          }

          o[i] = pr;
          o[i + 1] = pg;
          o[i + 2] = pb;
          o[i + 3] = 255;
        }
      }
    }

    dCtx.putImageData(outImg, 0, 0);

    const overLimitPct = (overCount / totalPx) * 100;
    const criticalPct = (critCount / totalPx) * 100;
    const breakoutPct = (breakoutCount / totalPx) * 100;
    const outOfGamutPct = (gamutCount / totalPx) * 100;

    let status: "PASS" | "WARN" | "FAIL" = "PASS";
    if (mode === "tac") {
      if (criticalPct > 0.5 || overLimitPct > 3) status = "FAIL";
      else if (overLimitPct > 0.1) status = "WARN";
    } else if (mode === "breakout") {
      if (breakoutPct > 5) status = "FAIL";
      else if (breakoutPct > 1) status = "WARN";
    } else if (mode === "softproof") {
      if (outOfGamutPct > 2) status = "WARN";
    } else {
      const maxShift = Math.max(
        Math.abs(shiftC.x), Math.abs(shiftC.y),
        Math.abs(shiftM.x), Math.abs(shiftM.y),
        Math.abs(shiftY.x), Math.abs(shiftY.y),
        Math.abs(shiftK.x), Math.abs(shiftK.y)
      );
      if (maxShift >= 0.25) status = "FAIL";
      else if (maxShift >= 0.12) status = "WARN";
    }

    setStats({
      width: w,
      height: h,
      peakTac: Math.round(peakTac),
      avgTac: Math.round(sumTac / totalPx),
      overLimitPct: Number(overLimitPct.toFixed(2)),
      criticalPct: Number(criticalPct.toFixed(2)),
      breakoutPct: Number(breakoutPct.toFixed(2)),
      outOfGamutPct: Number(outOfGamutPct.toFixed(2)),
      status,
    });
  }, [
    mode,
    tacLimit,
    gcrStrength,
    overlayOpacity,
    dpi,
    shiftC,
    shiftM,
    shiftY,
    shiftK,
    platesOn,
    breakoutMin,
    breakoutMax,
    tviGain,
    paperStock,
    showGamutWarn,
    imageVersion,
  ]);

  // Live Cursor Pixel Loupe
  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const src = sourceCanvasRef.current;
    const dst = displayCanvasRef.current;
    if (!src || !dst) return;
    const rect = dst.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * src.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * src.height);
    if (x < 0 || y < 0 || x >= src.width || y >= src.height) return;
    const ctx = src.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const px = ctx.getImageData(x, y, 1, 1).data;
    const cmyk = rgbToCmykGcr(px[0], px[1], px[2], gcrStrength);
    setProbe({
      x,
      y,
      r: px[0],
      g: px[1],
      b: px[2],
      c: Math.round(cmyk.c),
      m: Math.round(cmyk.m),
      yPct: Math.round(cmyk.y),
      k: Math.round(cmyk.k),
      tac: Math.round(cmyk.tac),
    });
  };

  // Export Annotated QC Report PNG
  const exportQcPng = () => {
    const dst = displayCanvasRef.current;
    if (!dst || dst.width === 0 || dst.height === 0) return;

    const bannerH = 72;
    const exp = document.createElement("canvas");
    exp.width = dst.width;
    exp.height = dst.height + bannerH;
    const ctx = exp.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0F172A";
    ctx.fillRect(0, 0, exp.width, bannerH);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "bold 18px system-ui, -apple-system, sans-serif";
    ctx.fillText(`PursTech Prepress QC Report — Mode: ${mode.toUpperCase()} (${stats.status})`, 20, 30);

    ctx.fillStyle = "#94A3B8";
    ctx.font = "13px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `File: ${sourceName.slice(0, 48)} | Limit: ${tacLimit}% | Peak TAC: ${stats.peakTac}% | Over-Limit: ${stats.overLimitPct}% | Breakout: ${stats.breakoutPct}% | Gamut Warn: ${stats.outOfGamutPct}%`,
      20,
      54
    );

    ctx.drawImage(dst, 0, bannerH);

    exp.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.download = `purstech-prepress-qc-${mode}.png`;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  // Export Structured JSON Preflight Summary
  const exportQcJson = () => {
    const payload = {
      tool: "PursTech Prepress QC Inspector",
      url: "https://www.purstech.com/tools/prepress-qc-inspector",
      timestamp: new Date().toISOString(),
      sourceFile: sourceName,
      activeMode: mode,
      settings: {
        tacLimitPct: tacLimit,
        gcrStrength,
        dpi,
        breakoutRangePct: [breakoutMin, breakoutMax],
        softProof: { tviGainPct: tviGain, paperStock },
      },
      metrics: stats,
      disclosure:
        "Browser sRGB-to-CMYK GCR preflight estimate. Verify final plate separations in an ICC-certified RIP or Adobe Acrobat Output Preview before platemaking.",
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purstech-prepress-qc-${mode}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const applyRegPreset = (preset: "ok" | "flexo" | "web" | "severe") => {
    if (preset === "ok") {
      setShiftC({ x: 0, y: 0 });
      setShiftM({ x: 0, y: 0 });
      setShiftY({ x: 0, y: 0 });
      setShiftK({ x: 0, y: 0 });
    } else if (preset === "flexo") {
      setShiftC({ x: 0.15, y: -0.06 });
      setShiftM({ x: -0.12, y: 0.12 });
      setShiftY({ x: 0.08, y: 0.1 });
      setShiftK({ x: 0, y: 0 });
    } else if (preset === "web") {
      setShiftC({ x: 0.28, y: -0.14 });
      setShiftM({ x: -0.24, y: 0.22 });
      setShiftY({ x: 0.16, y: 0.18 });
      setShiftK({ x: -0.05, y: 0.05 });
    } else {
      setShiftC({ x: 0.45, y: -0.25 });
      setShiftM({ x: -0.4, y: 0.35 });
      setShiftY({ x: 0.3, y: 0.3 });
      setShiftK({ x: -0.1, y: 0.1 });
    }
  };

  const statusColors =
    stats.status === "PASS"
      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
      : stats.status === "WARN"
      ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
      : "border-rose-500/40 bg-rose-500/10 text-rose-300";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Mode Selector Bar */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 mb-6">
        {[
          { id: "tac" as QcMode, icon: "🔥", title: "TAC Ink Limit", sub: "240%–320% Heatmap" },
          { id: "registration" as QcMode, icon: "🎯", title: "Registration Shift", sub: "±0.50 mm CMYK Plates" },
          { id: "breakout" as QcMode, icon: "🫧", title: "Breakout Dots", sub: "1–4% Flexo Drop-Off" },
          { id: "softproof" as QcMode, icon: "📄", title: "Print Soft-Proof", sub: "TVI Gain & Gamut" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMode(tab.id)}
            className={`rounded-xl border p-3.5 text-left transition ${
              mode === tab.id
                ? "border-amber-400/70 bg-amber-500/15 shadow-lg shadow-amber-950/30"
                : "border-slate-800 bg-slate-900/70 hover:border-slate-700 hover:bg-slate-900"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg">{tab.icon}</span>
              <span className="font-semibold text-sm text-white">{tab.title}</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">{tab.sub}</p>
          </button>
        ))}
      </div>

      {/* Main 2-Column Interactive Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Controls & Upload (4 cols) */}
        <div className="space-y-5 lg:col-span-4">
          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
              isDragging
                ? "border-amber-400 bg-amber-500/10"
                : "border-slate-700/80 bg-slate-900/60 hover:border-slate-600"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = "";
              }}
            />
            <p className="text-sm font-semibold text-white">Drop Print Proof (PNG, JPG, WebP)</p>
            <p className="mt-1 text-xs text-slate-400">Max 20 MB &amp; 16 MP • SVG blocked • 100% Local</p>
            <div className="mt-3.5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
              >
                Choose Artwork
              </button>
              <button
                type="button"
                onClick={loadSampleArtwork}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
              >
                Load Sample Proof
              </button>
            </div>
            {errorMsg && (
              <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 text-left">
                {errorMsg}
              </p>
            )}
          </div>

          {/* Active Mode Controls */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            {mode === "tac" && (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">TAC Ink Limit Threshold</h2>
                  <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono text-sm font-bold text-amber-300">
                    {tacLimit}%
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TAC_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setTacLimit(p.limit)}
                      className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                        tacLimit === p.limit
                          ? "border-amber-400 bg-amber-500/15 text-white"
                          : "border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                      }`}
                    >
                      <div className="font-semibold">{p.label}</div>
                      <div className="text-[11px] text-amber-300 font-mono">{p.limit}% TAC</div>
                    </button>
                  ))}
                </div>
                <div>
                  <label className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Custom TAC Limit</span>
                    <span className="font-mono text-slate-200">{tacLimit}%</span>
                  </label>
                  <input
                    type="range"
                    min={180}
                    max={380}
                    step={5}
                    value={tacLimit}
                    onChange={(e) => setTacLimit(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Heatmap Overlay Intensity</span>
                    <span className="font-mono text-slate-200">{Math.round(overlayOpacity * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.35}
                    max={1}
                    step={0.05}
                    value={overlayOpacity}
                    onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
                <div className="rounded-lg bg-slate-950/70 p-3 text-[11px] text-slate-300 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm bg-yellow-400 inline-block" />
                    <span>Warning: {tacLimit + 1}% – {tacLimit + 25}% TAC</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-500 inline-block" />
                    <span>Critical: &gt;{tacLimit + 25}% TAC (Ink set-off risk)</span>
                  </div>
                </div>
              </>
            )}

            {mode === "registration" && (
              <>
                <h2 className="text-sm font-bold text-white">CMYK Plate Registration Shift</h2>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: "ok" as const, label: "Press OK (0.00mm)" },
                    { id: "flexo" as const, label: "Flexo (±0.15mm)" },
                    { id: "web" as const, label: "Web Offset (±0.28mm)" },
                    { id: "severe" as const, label: "Severe (±0.45mm)" },
                  ].map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => applyRegPreset(pr.id)}
                      className="rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-2 text-xs text-slate-200 hover:border-amber-400 transition"
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>

                {/* Plate Toggles */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  {(["c", "m", "y", "k"] as const).map((pl) => (
                    <button
                      key={pl}
                      type="button"
                      onClick={() => setPlatesOn((prev) => ({ ...prev, [pl]: !prev[pl] }))}
                      className={`flex-1 rounded-lg border py-1.5 text-xs font-bold uppercase transition ${
                        platesOn[pl]
                          ? pl === "c"
                            ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                            : pl === "m"
                            ? "border-pink-400 bg-pink-500/20 text-pink-200"
                            : pl === "y"
                            ? "border-yellow-400 bg-yellow-500/20 text-yellow-200"
                            : "border-slate-400 bg-slate-700 text-white"
                          : "border-slate-800 bg-slate-950 text-slate-500"
                      }`}
                    >
                      {pl.toUpperCase()}
                    </button>
                  ))}
                </div>

                {/* Cyan / Magenta / Yellow X-Y Sliders */}
                <div className="space-y-2.5 text-xs">
                  <div>
                    <div className="flex justify-between text-cyan-300">
                      <span>Cyan X / Y (mm)</span>
                      <span className="font-mono">{shiftC.x.toFixed(2)} / {shiftC.y.toFixed(2)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftC.x} onChange={(e) => setShiftC({ ...shiftC, x: Number(e.target.value) })} className="accent-cyan-400" />
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftC.y} onChange={(e) => setShiftC({ ...shiftC, y: Number(e.target.value) })} className="accent-cyan-400" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-pink-300">
                      <span>Magenta X / Y (mm)</span>
                      <span className="font-mono">{shiftM.x.toFixed(2)} / {shiftM.y.toFixed(2)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftM.x} onChange={(e) => setShiftM({ ...shiftM, x: Number(e.target.value) })} className="accent-pink-400" />
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftM.y} onChange={(e) => setShiftM({ ...shiftM, y: Number(e.target.value) })} className="accent-pink-400" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-yellow-300">
                      <span>Yellow X / Y (mm)</span>
                      <span className="font-mono">{shiftY.x.toFixed(2)} / {shiftY.y.toFixed(2)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftY.x} onChange={(e) => setShiftY({ ...shiftY, x: Number(e.target.value) })} className="accent-yellow-400" />
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftY.y} onChange={(e) => setShiftY({ ...shiftY, y: Number(e.target.value) })} className="accent-yellow-400" />
                    </div>
                  </div>
                </div>
              </>
            )}

            {mode === "breakout" && (
              <>
                <h2 className="text-sm font-bold text-white">Highlight Breakout Dot Range</h2>
                <p className="text-xs text-slate-400">
                  Flags pixels where any CMYK channel falls inside the minimum printable dot zone (typically 1%–4% on flexo plates).
                </p>
                <div>
                  <label className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>Minimum Dot Floor (%)</span>
                    <span className="font-mono text-cyan-300">{breakoutMin}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.5}
                    value={breakoutMin}
                    onChange={(e) => setBreakoutMin(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>Breakout Danger Ceiling (%)</span>
                    <span className="font-mono text-cyan-300">{breakoutMax}%</span>
                  </label>
                  <input
                    type="range"
                    min={2}
                    max={8}
                    step={0.5}
                    value={breakoutMax}
                    onChange={(e) => setBreakoutMax(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div className="rounded-lg bg-slate-950/70 p-3 text-[11px] text-slate-300 flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400 inline-block shrink-0" />
                  <span>Cyan zones indicate {breakoutMin}%–{breakoutMax}% highlights at risk of hard-edge drop-off on flexo press.</span>
                </div>
              </>
            )}

            {mode === "softproof" && (
              <>
                <h2 className="text-sm font-bold text-white">Print Soft-Proof &amp; TVI Dot Gain</h2>
                <div className="grid grid-cols-3 gap-2">
                  {(["coated", "uncoated", "kraft"] as PaperStock[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setPaperStock(st);
                        setTviGain(st === "coated" ? 14 : st === "uncoated" ? 20 : 24);
                      }}
                      className={`rounded-lg border py-2 text-xs font-semibold capitalize transition ${
                        paperStock === st
                          ? "border-amber-400 bg-amber-500/15 text-white"
                          : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div>
                  <label className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>Midtone Dot Gain (TVI)</span>
                    <span className="font-mono text-amber-300">+{tviGain}%</span>
                  </label>
                  <input
                    type="range"
                    min={8}
                    max={28}
                    step={1}
                    value={tviGain}
                    onChange={(e) => setTviGain(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
                <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={showGamutWarn}
                    onChange={(e) => setShowGamutWarn(e.target.checked)}
                    className="h-4 w-4 rounded accent-lime-400"
                  />
                  <span>Highlight Out-of-CMYK-Gamut RGB pixels (Lime)</span>
                </label>
              </>
            )}

            {/* Collapsible Pro Prepress Calibration Drawer */}
            <div className="border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setShowAdvanced((s) => !s)}
                className="flex w-full items-center justify-between text-xs font-semibold text-slate-400 hover:text-white"
              >
                <span>⚙️ Advanced Prepress Calibration</span>
                <span>{showAdvanced ? "▲" : "▼"}</span>
              </button>
              {showAdvanced && (
                <div className="mt-3 space-y-3 text-xs">
                  <div>
                    <label className="flex justify-between text-slate-400 mb-1">
                      <span>GCR Black Generation</span>
                      <span className="font-mono text-slate-200">{Math.round(gcrStrength * 100)}%</span>
                    </label>
                    <input
                      type="range"
                      min={0.3}
                      max={0.95}
                      step={0.05}
                      value={gcrStrength}
                      onChange={(e) => setGcrStrength(Number(e.target.value))}
                      className="w-full accent-amber-400"
                    />
                  </div>
                  <div>
                    <label className="flex justify-between text-slate-400 mb-1">
                      <span>Reference Proof DPI</span>
                      <span className="font-mono text-slate-200">{dpi} DPI</span>
                    </label>
                    <select
                      value={dpi}
                      onChange={(e) => setDpi(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value={150}>150 DPI (Large Format)</option>
                      <option value={300}>300 DPI (Offset / Packaging Standard)</option>
                      <option value={600}>600 DPI (Fine Line / Security Print)</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Live Inspection Canvas + KPI Strip (8 cols) */}
        <div className="space-y-4 lg:col-span-8">
          {/* Live Telemetry & Verdict Bar */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className={`rounded-xl border px-3 py-2.5 ${statusColors}`}>
              <div className="text-[10px] uppercase tracking-wider opacity-80">Preflight Verdict</div>
              <div className="mt-0.5 text-lg font-extrabold">{stats.status}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Peak TAC</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-white">{stats.peakTac}%</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Over {tacLimit}%</div>
              <div className={`mt-0.5 font-mono text-lg font-bold ${stats.overLimitPct > 0.5 ? "text-rose-400" : "text-emerald-400"}`}>
                {stats.overLimitPct}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Breakout Zone</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-cyan-300">{stats.breakoutPct}%</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Out of Gamut</div>
              <div className="mt-0.5 font-mono text-lg font-bold text-lime-300">{stats.outOfGamutPct}%</div>
            </div>
          </div>

          {/* Canvas Preview Stage (Fixed min-height prevents CLS) */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-300">{sourceName}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportQcPng}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-400 transition"
                >
                  Download QC Report PNG
                </button>
                <button
                  type="button"
                  onClick={exportQcJson}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700 transition"
                >
                  Export JSON
                </button>
              </div>
            </div>

            <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-xl border border-slate-800/90 bg-[#050811] p-2">
              <canvas
                ref={displayCanvasRef}
                aria-label="Interactive Prepress QC Inspection Canvas"
                onMouseMove={handleCanvasMove}
                onClick={handleCanvasMove}
                onMouseLeave={() => setProbe(null)}
                className="max-h-[500px] w-auto max-w-full cursor-crosshair rounded shadow-2xl"
              />
            </div>

            {/* Live Pixel CMYK + TAC Loupe Footer */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3.5 py-2 text-xs">
              {probe ? (
                <>
                  <span className="font-mono text-slate-400">
                    XY ({probe.x}, {probe.y}) • RGB({probe.r}, {probe.g}, {probe.b})
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5 font-mono font-bold">
                    <span className="text-cyan-300">C:{probe.c}%</span>
                    <span className="text-pink-300">M:{probe.m}%</span>
                    <span className="text-yellow-300">Y:{probe.yPct}%</span>
                    <span className="text-slate-200">K:{probe.k}%</span>
                    <span
                      className={`rounded px-2 py-0.5 ${
                        probe.tac > tacLimit
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-emerald-500/20 text-emerald-300"
                      }`}
                    >
                      TAC: {probe.tac}%
                    </span>
                  </div>
                </>
              ) : (
                <span className="text-slate-400">
                  Hover anywhere over the artwork to inspect live pixel C / M / Y / K &amp; Total Area Coverage (TAC).
                </span>
              )}
            </div>

            {/* Technical sRGB Preflight Disclosure */}
            <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
              <strong className="text-slate-300">Prepress Verification Notice:</strong> Browser canvases read RGB pixel data and compute CMYK via a calibrated GCR estimation model for fast visual preflight. Always confirm final CMYK plate percentages and ICC output intents (e.g., FOGRA39, GRACoL 2013, or press-specific flexo profiles) inside Adobe Acrobat Output Preview or your print house RIP before platemaking.
            </p>
          </div>
        </div>
      </div>

      {/* Monetization Slot with 40px vertical buffer */}
      <AdSlot slot="1704266115" variant="display" className="my-10" />

      {/* AEO Direct Answer Box */}
      <section className="rounded-2xl border border-amber-500/25 bg-amber-950/10 p-6 mb-10">
        <h2 className="text-lg font-bold text-white mb-2">
          Quick Prepress Reference: What Is a Safe TAC Ink Limit?
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Total Area Coverage (TAC) is the sum of Cyan, Magenta, Yellow, and Black ink density at any single point on a press sheet. Standard safe maximums are <strong className="text-amber-300">240% for flexographic and corrugated packaging</strong>, <strong className="text-amber-300">280% for uncoated offset (ISO 12647-2)</strong>, <strong className="text-amber-300">300% for coated offset (FOGRA39 / GRACoL)</strong>, and <strong className="text-amber-300">320% for sheetfed coated presses</strong>. Exceeding these thresholds causes ink set-off, slow drying, cracking on folds, and rejected press runs.
        </p>
      </section>

      {/* 4-Column Print Process Comparison Table */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-4">
          Print Process TAC Limits, Dot Gain (TVI) &amp; Registration Tolerances
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-900 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Print Process</th>
                <th className="px-4 py-3">Max TAC Limit</th>
                <th className="px-4 py-3">Typical TVI (50%)</th>
                <th className="px-4 py-3">Registration Tolerance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-950/50 text-slate-300">
              <tr>
                <td className="px-4 py-3 font-semibold text-white">Flexographic / Corrugated</td>
                <td className="px-4 py-3 font-mono text-amber-300">240%</td>
                <td className="px-4 py-3">18% – 26%</td>
                <td className="px-4 py-3">±0.15 mm – ±0.25 mm</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-white">Uncoated Offset (ISO 12647-2)</td>
                <td className="px-4 py-3 font-mono text-amber-300">280%</td>
                <td className="px-4 py-3">18% – 22%</td>
                <td className="px-4 py-3">±0.10 mm – ±0.15 mm</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-white">Coated Offset (FOGRA39 / GRACoL)</td>
                <td className="px-4 py-3 font-mono text-amber-300">300%</td>
                <td className="px-4 py-3">13% – 16%</td>
                <td className="px-4 py-3">±0.08 mm – ±0.12 mm</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold text-white">Sheetfed Gloss Packaging</td>
                <td className="px-4 py-3 font-mono text-amber-300">320%</td>
                <td className="px-4 py-3">12% – 15%</td>
                <td className="px-4 py-3">±0.05 mm – ±0.10 mm</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQs */}
      <section className="mb-12">
        <h2 className="text-2xl font-bold text-white mb-5">Frequently Asked Questions</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            {
              q: "What is Total Area Coverage (TAC) in prepress printing?",
              a: "TAC (Total Ink Limit) is the combined C+M+Y+K ink percentage at any single pixel. Keeping TAC within your substrate's absorption limit prevents smudging, set-off on stacked sheets, and cracked score lines.",
            },
            {
              q: "Why should fine black text never be 4-color rich black?",
              a: "4-color rich black prints across all four plates. Even a tiny ±0.15 mm registration shift causes visible cyan/magenta halos around small text. Set body copy under 12pt to 100% K-only black.",
            },
            {
              q: "What causes 1%–4% highlight breakout in flexo printing?",
              a: "Photopolymer flexo plates cannot hold microscopic dots below 1%–3%. Gradients fading to 0% abruptly snap from the minimum printable dot to bare substrate, creating a harsh visible band.",
            },
            {
              q: "How does TVI dot gain affect my printed artwork?",
              a: "As liquid ink hits paper fibers, halftone dots physically expand—especially on uncoated and kraft stocks. Midtones print darker than on a backlit screen, so soft-proofing at 16%–24% TVI helps prevent muddy shadows.",
            },
            {
              q: "Are my client packaging files uploaded anywhere?",
              a: "Never. All image decoding, GCR ink modeling, plate shifting, and PNG report generation run strictly inside your browser's local memory.",
            },
            {
              q: "Should I still check Adobe Acrobat Output Preview before press?",
              a: "Yes. Browser canvases work in sRGB and estimate CMYK via GCR math. Use this tool for fast visual preflighting and client QA, then verify exact ICC-profiled plate values in Acrobat or your press RIP.",
            },
          ].map((faq, idx) => (
            <div key={idx} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
              <h3 className="text-sm font-bold text-white">{faq.q}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Companion Prepress Guide CTA (Bidirectional Topic Cluster) */}
      <section className="mb-10 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-950/30 via-slate-900/70 to-slate-900/70 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">Deep-Dive Print Guide</span>
          <h2 className="mt-1 text-lg font-bold text-white">Prepress TAC Ink Limits Explained: 240% Flexo vs 280% Uncoated vs 300% Coated</h2>
          <p className="mt-1 text-xs text-slate-300">Learn safe rich-black CMYK formulas, ISO 12647-2 ink ceilings, and how to eliminate 1–4% flexo breakout bands.</p>
        </div>
        <Link
          href="/blog/prepress-tac-ink-limits-guide"
          className="shrink-0 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition text-center"
        >
          Read Full Guide →
        </Link>
      </section>

      {/* Related Print & Packaging Tools */}
      <section className="border-t border-slate-800 pt-8">
        <h2 className="text-lg font-bold text-white mb-4">Related Print &amp; Packaging Tools</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: "Amazon FBA Barcode Studio", slug: "amazon-barcode-generator", icon: "📦", desc: "Generate FNSKU, UPC-A, EAN-13 & Avery 5160 PDF sheets." },
            { name: "Color Code Converter", slug: "color-code-converter", icon: "🎨", desc: "Convert HEX, RGB, HSL & CMYK with WCAG contrast." },
            { name: "Image Resizer", slug: "image-resizer", icon: "📐", desc: "Resize large proofs cleanly under 16 MP before preflight." },
            { name: "PDF Compressor", slug: "pdf-compressor", icon: "🗜️", desc: "Optimize print-ready PDF proofs locally in browser." },
          ].map((tool) => (
            <Link
              key={tool.slug}
              href={`/tools/${tool.slug}`}
              className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 hover:border-amber-400/50 transition"
            >
              <div className="flex items-center gap-2 font-semibold text-sm text-white">
                <span>{tool.icon}</span>
                <span>{tool.name}</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">{tool.desc}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
