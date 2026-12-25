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

type OverlayPaletteId = "standard" | "colorblind" | "highcontrast" | "custom";

interface StageTheme {
  id: string;
  label: string;
  hex: string;
}

const STAGE_THEMES: StageTheme[] = [
  { id: "darkroom", label: "Darkroom", hex: "#050811" },
  { id: "paper", label: "Paper White", hex: "#FFFFFF" },
  { id: "midgray", label: "Mid Gray", hex: "#64748B" },
  { id: "kraft", label: "Kraft Board", hex: "#D6BA92" },
];

function safeHex6(hex: string, fallback: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, "");
  return clean.length === 6 ? clean.toUpperCase() : fallback;
}

function hexToRgb255(hex: string, fallback: string): [number, number, number] {
  const c = safeHex6(hex, fallback);
  return [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
  ];
}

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

export default function PrepressQcClient({ children }: { children?: React.ReactNode }) {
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
  const [showOriginal, setShowOriginal] = useState<boolean>(false);

  // Recolor & Stage Theme controls
  const [stageBg, setStageBg] = useState<string>("#050811");
  const [overlayPalette, setOverlayPalette] = useState<OverlayPaletteId>("standard");
  const [customAlertColor, setCustomAlertColor] = useState<string>("#EF235F");

  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTokenRef = useRef<number>(0);
  const cmykCacheRef = useRef<{
    key: string;
    w: number;
    h: number;
    c: Float32Array;
    m: Float32Array;
    y: Float32Array;
    k: Float32Array;
    tac: Float32Array;
  } | null>(null);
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
    uploadTokenRef.current += 1;
    setErrorMsg("");
    setShowOriginal(false);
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
    if (file.type && !ALLOWED_MIME.has(file.type)) {
      setErrorMsg("Unsupported format. Please upload a PNG, JPEG, or WebP image.");
      return;
    }
    if (file.size === 0) {
      setErrorMsg("File is empty (0 bytes). Please upload a valid PNG, JPEG, or WebP print proof.");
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

    const myToken = ++uploadTokenRef.current;
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;

    const img = new Image();
    img.onload = () => {
      if (myToken !== uploadTokenRef.current) {
        URL.revokeObjectURL(url);
        return;
      }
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
        const safeName = file.name.replace(/[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069\\/]/g, "").slice(0, 60) || "artwork";
        setSourceName(`${safeName} (${img.naturalWidth}×${img.naturalHeight})`);
        setImageVersion((v) => v + 1);
      }

      URL.revokeObjectURL(url);
      objectUrlRef.current = null;
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (myToken === uploadTokenRef.current) {
        objectUrlRef.current = null;
        setErrorMsg("Could not decode image file. Please try another PNG, JPEG, or WebP proof.");
      }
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
    // Cache CMYK plate buffers per (imageVersion, gcrStrength) for instant 60fps sliders
    const cacheKey = `${imageVersion}-${gcrStrength.toFixed(2)}-${w}x${h}`;
    let cache = cmykCacheRef.current;
    if (!cache || cache.key !== cacheKey) {
      const cBuf = new Float32Array(totalPx);
      const mBuf = new Float32Array(totalPx);
      const yBuf = new Float32Array(totalPx);
      const kBuf = new Float32Array(totalPx);
      const tacBuf = new Float32Array(totalPx);
      for (let pIdx = 0; pIdx < totalPx; pIdx++) {
        const i4 = pIdx * 4;
        const cmyk = rgbToCmykGcr(s[i4], s[i4 + 1], s[i4 + 2], gcrStrength);
        cBuf[pIdx] = cmyk.c;
        mBuf[pIdx] = cmyk.m;
        yBuf[pIdx] = cmyk.y;
        kBuf[pIdx] = cmyk.k;
        tacBuf[pIdx] = cmyk.tac;
      }
      cache = { key: cacheKey, w, h, c: cBuf, m: mBuf, y: yBuf, k: kBuf, tac: tacBuf };
      cmykCacheRef.current = cache;
    }

    const { c: cBuf, m: mBuf, y: yBuf, k: kBuf, tac: tacBuf } = cache;
    const bMin = Math.min(breakoutMin, breakoutMax);
    const bMax = Math.max(breakoutMin, breakoutMax);

    // Resolve Recolor Overlay Palette
    const [critR, critG, critB]: [number, number, number] =
      overlayPalette === "colorblind"
        ? [0, 114, 178] // Okabe-Ito Blue
        : overlayPalette === "highcontrast"
        ? [0, 255, 136] // Electric Green
        : overlayPalette === "custom"
        ? hexToRgb255(customAlertColor, "EF235F")
        : [239, 35, 95]; // Standard Vivid Red-Magenta

    const [warnR, warnG, warnB]: [number, number, number] =
      overlayPalette === "colorblind"
        ? [230, 159, 0] // Okabe-Ito Orange
        : overlayPalette === "highcontrast"
        ? [255, 0, 255] // Electric Magenta
        : [250, 204, 21]; // Standard Amber-Yellow

    const [brkR, brkG, brkB]: [number, number, number] =
      overlayPalette === "colorblind"
        ? [86, 180, 233] // Sky Blue
        : overlayPalette === "custom"
        ? hexToRgb255(customAlertColor, "06D6F5")
        : [6, 214, 245]; // Standard Cyan

    const [gamR, gamG, gamB]: [number, number, number] =
      overlayPalette === "colorblind"
        ? [204, 121, 167] // Reddish Purple
        : overlayPalette === "custom"
        ? hexToRgb255(customAlertColor, "A3E635")
        : [163, 230, 53]; // Standard Lime

    const pxPerMm = (dpi / 25.4) * (w / 1400);
    const offCx = Math.round(shiftC.x * pxPerMm * 2.2);
    const offCy = Math.round(shiftC.y * pxPerMm * 2.2);
    const offMx = Math.round(shiftM.x * pxPerMm * 2.2);
    const offMy = Math.round(shiftM.y * pxPerMm * 2.2);
    const offYx = Math.round(shiftY.x * pxPerMm * 2.2);
    const offYy = Math.round(shiftY.y * pxPerMm * 2.2);
    const offKx = Math.round(shiftK.x * pxPerMm * 2.2);
    const offKy = Math.round(shiftK.y * pxPerMm * 2.2);

    const paper =
      paperStock === "coated"
        ? { pr: 251, pg: 251, pb: 252, dmax: 0.94 }
        : paperStock === "uncoated"
        ? { pr: 244, pg: 240, pb: 232, dmax: 0.84 }
        : { pr: 214, pg: 186, pb: 146, dmax: 0.78 };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pIdx = y * w + x;
        const i = pIdx * 4;
        const r = s[i];
        const g = s[i + 1];
        const b = s[i + 2];

        const cPct = cBuf[pIdx];
        const mPct = mBuf[pIdx];
        const yPct = yBuf[pIdx];
        const kPct = kBuf[pIdx];
        const tac = tacBuf[pIdx];

        if (tac > peakTac) peakTac = tac;
        sumTac += tac;

        if (tac > tacLimit) overCount++;
        if (tac > tacLimit + 25) critCount++;

        const inBreakout =
          (cPct >= bMin && cPct <= bMax) ||
          (mPct >= bMin && mPct <= bMax) ||
          (yPct >= bMin && yPct <= bMax) ||
          (kPct >= bMin && kPct <= bMax);
        if (inBreakout) breakoutCount++;

        const outGamut = isOutOfCmykGamut(r, g, b);
        if (outGamut) gamutCount++;

        if (showOriginal) {
          o[i] = r;
          o[i + 1] = g;
          o[i + 2] = b;
          o[i + 3] = 255;
        } else if (mode === "tac") {
          const gray = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
          const dimR = Math.round(gray * 0.45 + r * 0.25);
          const dimG = Math.round(gray * 0.45 + g * 0.25);
          const dimB = Math.round(gray * 0.45 + b * 0.25);

          if (tac > tacLimit + 25) {
            o[i] = Math.round(dimR * (1 - overlayOpacity) + critR * overlayOpacity);
            o[i + 1] = Math.round(dimG * (1 - overlayOpacity) + critG * overlayOpacity);
            o[i + 2] = Math.round(dimB * (1 - overlayOpacity) + critB * overlayOpacity);
          } else if (tac > tacLimit) {
            o[i] = Math.round(dimR * (1 - overlayOpacity) + warnR * overlayOpacity);
            o[i + 1] = Math.round(dimG * (1 - overlayOpacity) + warnG * overlayOpacity);
            o[i + 2] = Math.round(dimB * (1 - overlayOpacity) + warnB * overlayOpacity);
          } else {
            o[i] = dimR;
            o[i + 1] = dimG;
            o[i + 2] = dimB;
          }
          o[i + 3] = 255;
        } else if (mode === "registration") {
          const cIdx = Math.max(0, Math.min(h - 1, y - offCy)) * w + Math.max(0, Math.min(w - 1, x - offCx));
          const mIdx = Math.max(0, Math.min(h - 1, y - offMy)) * w + Math.max(0, Math.min(w - 1, x - offMx));
          const yIdx = Math.max(0, Math.min(h - 1, y - offYy)) * w + Math.max(0, Math.min(w - 1, x - offYx));
          const kIdx = Math.max(0, Math.min(h - 1, y - offKy)) * w + Math.max(0, Math.min(w - 1, x - offKx));

          const cVal = platesOn.c ? cBuf[cIdx] / 100 : 0;
          const mVal = platesOn.m ? mBuf[mIdx] / 100 : 0;
          const yVal = platesOn.y ? yBuf[yIdx] / 100 : 0;
          const kVal = platesOn.k ? kBuf[kIdx] / 100 : 0;

          o[i] = Math.round(255 * (1 - Math.min(1, cVal)) * (1 - kVal * 0.92));
          o[i + 1] = Math.round(255 * (1 - Math.min(1, mVal)) * (1 - kVal * 0.92));
          o[i + 2] = Math.round(255 * (1 - Math.min(1, yVal)) * (1 - kVal * 0.92));
          o[i + 3] = 255;
        } else if (mode === "breakout") {
          const gray = Math.round(r * 0.3 + g * 0.59 + b * 0.11);
          if (inBreakout) {
            o[i] = Math.round(gray * 0.25 + brkR * 0.75);
            o[i + 1] = Math.round(gray * 0.25 + brkG * 0.75);
            o[i + 2] = Math.round(gray * 0.25 + brkB * 0.75);
          } else {
            o[i] = Math.round(gray * 0.55 + r * 0.45);
            o[i + 1] = Math.round(gray * 0.55 + g * 0.45);
            o[i + 2] = Math.round(gray * 0.55 + b * 0.45);
          }
          o[i + 3] = 255;
        } else {
          const applyTvi = (inkPct: number) => {
            const pv = inkPct / 100;
            const gain = (tviGain / 100) * 4 * pv * (1 - pv);
            return Math.min(1, pv + gain);
          };

          const cT = applyTvi(cPct);
          const mT = applyTvi(mPct);
          const yT = applyTvi(yPct);
          const kT = applyTvi(kPct);

          let pr = Math.round(paper.pr * (1 - cT * paper.dmax) * (1 - kT * paper.dmax));
          let pg = Math.round(paper.pg * (1 - mT * paper.dmax) * (1 - kT * paper.dmax));
          let pb = Math.round(paper.pb * (1 - yT * paper.dmax) * (1 - kT * paper.dmax));

          if (showGamutWarn && outGamut) {
            pr = Math.round(pr * 0.35 + gamR * 0.65);
            pg = Math.round(pg * 0.35 + gamG * 0.65);
            pb = Math.round(pb * 0.35 + gamB * 0.65);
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
    showOriginal,
    overlayPalette,
    customAlertColor,
    imageVersion,
  ]);

  // Live Cursor & Touch Pixel Loupe
  const probeAtClientPoint = (clientX: number, clientY: number) => {
    const src = sourceCanvasRef.current;
    const dst = displayCanvasRef.current;
    if (!src || !dst) return;
    const rect = dst.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = Math.floor(((clientX - rect.left) / rect.width) * src.width);
    const y = Math.floor(((clientY - rect.top) / rect.height) * src.height);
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

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    probeAtClientPoint(e.clientX, e.clientY);
  };

  const handleCanvasTouch = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const t = e.touches[0];
    if (t) probeAtClientPoint(t.clientX, t.clientY);
  };

  // Export Annotated QC Report PNG (with 4096px Safari OOM cap & auto-fit header text)
  const exportQcPng = () => {
    const dst = displayCanvasRef.current;
    if (!dst || dst.width === 0 || dst.height === 0) return;

    const bannerH = 72;
    const rawW = Math.max(dst.width, 640);
    const rawH = dst.height + bannerH;
    const clampScale = Math.min(1, 4096 / rawW, 4096 / rawH);

    const exp = document.createElement("canvas");
    exp.width = Math.max(1, Math.round(rawW * clampScale));
    exp.height = Math.max(1, Math.round(rawH * clampScale));
    const ctx = exp.getContext("2d");
    if (!ctx) return;

    ctx.scale(clampScale, clampScale);
    ctx.fillStyle = "#0F172A";
    ctx.fillRect(0, 0, rawW, rawH);

    const titleLine = `PursTech Prepress QC Report — Mode: ${mode.toUpperCase()} (${stats.status})`;
    let titlePx = 18;
    ctx.font = `bold ${titlePx}px system-ui, -apple-system, sans-serif`;
    while (titlePx > 11 && ctx.measureText(titleLine).width > rawW - 36) {
      titlePx -= 1;
      ctx.font = `bold ${titlePx}px system-ui, -apple-system, sans-serif`;
    }
    ctx.fillStyle = "#F8FAFC";
    ctx.fillText(titleLine, 18, 30);

    const metaLine = `File: ${sourceName.slice(0, 48)} | Limit: ${tacLimit}% | Peak TAC: ${stats.peakTac}% | Over-Limit: ${stats.overLimitPct}% | Breakout: ${stats.breakoutPct}% | Gamut: ${stats.outOfGamutPct}%`;
    let metaPx = 13;
    ctx.font = `${metaPx}px system-ui, -apple-system, sans-serif`;
    while (metaPx > 9 && ctx.measureText(metaLine).width > rawW - 36) {
      metaPx -= 1;
      ctx.font = `${metaPx}px system-ui, -apple-system, sans-serif`;
    }
    ctx.fillStyle = "#94A3B8";
    ctx.fillText(metaLine, 18, 54);

    const drawX = Math.round((rawW - dst.width) / 2);
    ctx.drawImage(dst, drawX, bannerH);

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
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans flex flex-col overflow-x-hidden w-full">
      {/* Standard PursTech Navbar */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/tools" className="text-sm text-gray-400 hover:text-white transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">All Tools</Link>
            <Link href="/blog" className="hidden sm:inline text-sm text-gray-400 hover:text-white transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Blog</Link>
            <Link href="/about" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">About</Link>
            <Link href="/contact" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Contact</Link>
            <Link href="/blog" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
              Guides 📖
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex-grow w-full min-w-0">
        {/* Standard PursTech Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-500 mb-6 flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/tools" className="hover:text-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Tools</Link>
          <span aria-hidden="true">›</span>
          <Link href="/categories/print" className="hover:text-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Print &amp; Packaging</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-300">Prepress QC Inspector</span>
        </nav>

        {/* Server-rendered Hero */}
        {children}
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
              className="hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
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
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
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
                  <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-mono tabular-nums text-sm font-bold text-amber-300">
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
                      <div className="text-[11px] text-amber-300 font-mono tabular-nums">{p.limit}% TAC</div>
                    </button>
                  ))}
                </div>
                <div>
                  <label className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Custom TAC Limit</span>
                    <span className="font-mono tabular-nums text-slate-200">{tacLimit}%</span>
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
                    <span className="font-mono tabular-nums text-slate-200">{Math.round(overlayOpacity * 100)}%</span>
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
                      <span className="font-mono tabular-nums">{shiftC.x.toFixed(2)} / {shiftC.y.toFixed(2)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftC.x} onChange={(e) => setShiftC({ ...shiftC, x: Number(e.target.value) })} className="accent-cyan-400" />
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftC.y} onChange={(e) => setShiftC({ ...shiftC, y: Number(e.target.value) })} className="accent-cyan-400" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-pink-300">
                      <span>Magenta X / Y (mm)</span>
                      <span className="font-mono tabular-nums">{shiftM.x.toFixed(2)} / {shiftM.y.toFixed(2)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftM.x} onChange={(e) => setShiftM({ ...shiftM, x: Number(e.target.value) })} className="accent-pink-400" />
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftM.y} onChange={(e) => setShiftM({ ...shiftM, y: Number(e.target.value) })} className="accent-pink-400" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-yellow-300">
                      <span>Yellow X / Y (mm)</span>
                      <span className="font-mono tabular-nums">{shiftY.x.toFixed(2)} / {shiftY.y.toFixed(2)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftY.x} onChange={(e) => setShiftY({ ...shiftY, x: Number(e.target.value) })} className="accent-yellow-400" />
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftY.y} onChange={(e) => setShiftY({ ...shiftY, y: Number(e.target.value) })} className="accent-yellow-400" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-slate-300">
                      <span>Black (K) X / Y (mm)</span>
                      <span className="font-mono tabular-nums">{shiftK.x.toFixed(2)} / {shiftK.y.toFixed(2)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftK.x} onChange={(e) => setShiftK({ ...shiftK, x: Number(e.target.value) })} className="accent-slate-300" />
                      <input type="range" min={-0.5} max={0.5} step={0.02} value={shiftK.y} onChange={(e) => setShiftK({ ...shiftK, y: Number(e.target.value) })} className="accent-slate-300" />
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
                    <span className="font-mono tabular-nums text-cyan-300">{breakoutMin}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.5}
                    value={breakoutMin}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBreakoutMin(val);
                      if (val >= breakoutMax) setBreakoutMax(Math.min(8, val + 0.5));
                    }}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs text-slate-300 mb-1">
                    <span>Breakout Danger Ceiling (%)</span>
                    <span className="font-mono tabular-nums text-cyan-300">{breakoutMax}%</span>
                  </label>
                  <input
                    type="range"
                    min={2}
                    max={8}
                    step={0.5}
                    value={breakoutMax}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setBreakoutMax(val);
                      if (val <= breakoutMin) setBreakoutMin(Math.max(0.5, val - 0.5));
                    }}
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
                    <span className="font-mono tabular-nums text-amber-300">+{tviGain}%</span>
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
                      <span className="font-mono tabular-nums text-slate-200">{Math.round(gcrStrength * 100)}%</span>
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
                      <span className="font-mono tabular-nums text-slate-200">{dpi} DPI</span>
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
              <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-white">{stats.peakTac}%</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Over {tacLimit}%</div>
              <div className={`mt-0.5 font-mono tabular-nums text-lg font-bold ${stats.overLimitPct > 0.5 ? "text-rose-400" : "text-emerald-400"}`}>
                {stats.overLimitPct}%
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Breakout Zone</div>
              <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-cyan-300">{stats.breakoutPct}%</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Out of Gamut</div>
              <div className="mt-0.5 font-mono tabular-nums text-lg font-bold text-lime-300">{stats.outOfGamutPct}%</div>
            </div>
          </div>

          {/* Canvas Preview Stage (Fixed min-height prevents CLS) */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-300">{sourceName}</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={showOriginal}
                  onClick={() => setShowOriginal((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1.5 font-semibold transition cursor-pointer ${
                    showOriginal
                      ? "border-amber-400 bg-amber-500/20 text-amber-200"
                      : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  }`}
                >
                  {showOriginal ? "Showing Original" : "Compare Original"}
                </button>
                <button
                  type="button"
                  onClick={exportQcPng}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-400 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
                >
                  Download QC Report PNG
                </button>
                <button
                  type="button"
                  onClick={exportQcJson}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
                >
                  Export JSON
                </button>
              </div>
            </div>

            {/* Stage Backdrop & QC Overlay Recolor Bar */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400 font-semibold mr-1">Stage:</span>
                {STAGE_THEMES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStageBg(st.hex)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border transition cursor-pointer ${
                      stageBg.toUpperCase() === st.hex
                        ? "border-amber-400 bg-amber-500/15 text-white"
                        : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/30"
                      style={{ backgroundColor: st.hex }}
                      aria-hidden="true"
                    />
                    {st.label}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-slate-800 bg-slate-900 text-slate-300 cursor-pointer" title="Custom Stage Background">
                  <input
                    type="color"
                    value={stageBg}
                    onChange={(e) => setStageBg(e.target.value)}
                    className="w-4 h-4 rounded bg-transparent cursor-pointer"
                  />
                  <span className="font-mono tabular-nums text-[10px]">{stageBg.toUpperCase()}</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400 font-semibold mr-1">Overlay:</span>
                {(
                  [
                    { id: "standard", label: "Standard" },
                    { id: "colorblind", label: "Colorblind-Safe" },
                    { id: "highcontrast", label: "Neon" },
                    { id: "custom", label: "Custom" },
                  ] as { id: OverlayPaletteId; label: string }[]
                ).map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => setOverlayPalette(pal.id)}
                    className={`px-2 py-1 rounded-md border transition cursor-pointer ${
                      overlayPalette === pal.id
                        ? "border-amber-400 bg-amber-500/15 text-white"
                        : "border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    {pal.label}
                  </button>
                ))}
                {overlayPalette === "custom" && (
                  <input
                    type="color"
                    aria-label="Custom overlay alert color"
                    value={customAlertColor}
                    onChange={(e) => setCustomAlertColor(e.target.value)}
                    className="w-5 h-5 rounded bg-transparent cursor-pointer"
                  />
                )}
              </div>
            </div>

            <div
              style={{ backgroundColor: `#${safeHex6(stageBg, "050811")}` }}
              className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-xl border border-slate-800/90 p-2 transition-colors"
            >
              <canvas
                ref={displayCanvasRef}
                aria-label="Interactive Prepress QC Inspection Canvas"
                onMouseMove={handleCanvasMove}
                onClick={handleCanvasMove}
                onTouchStart={handleCanvasTouch}
                onTouchMove={handleCanvasTouch}
                onMouseLeave={() => setProbe(null)}
                className="max-h-[500px] w-auto max-w-full cursor-crosshair rounded shadow-2xl touch-none"
              />
            </div>

            {/* Live Pixel CMYK + TAC Loupe Footer */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3.5 py-2 text-xs">
              {probe ? (
                <>
                  <span className="font-mono tabular-nums text-slate-400">
                    XY ({probe.x}, {probe.y}) • RGB({probe.r}, {probe.g}, {probe.b})
                  </span>
                  <div className="flex flex-wrap items-center gap-2.5 font-mono tabular-nums font-bold">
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

      {/* ── AIO / SEO / GEO Deep-Dive Editorial Content ── */}
      <article className="mt-10 space-y-10 text-gray-300 leading-relaxed">
        {/* Calibrated Preflight Scope & Accuracy Notice */}
        <section className="rounded-2xl border border-amber-500/25 bg-amber-950/15 p-6">
          <h2 className="text-base font-bold text-amber-300 mb-2">
            Important Prepress Engineering Note (Browser sRGB vs. Press RIP CMYK)
          </h2>
          <p className="text-xs text-gray-300 leading-relaxed">
            HTML5 Canvas decodes uploaded PNG, JPEG, and WebP proofs in sRGB and estimates CMYK channels using a
            calibrated Gray Component Replacement (GCR) ink model for rapid visual preflight. Actual ink percentages on
            press depend on your specific ICC output profile (such as <strong className="text-white">ISO Coated v2 / FOGRA39</strong>{" "}
            or <strong className="text-white">GRACoL 2013</strong>) and RIP screening tables. Always verify final
            plate separations in <strong className="text-white">Adobe Acrobat Output Preview</strong> or your press
            RIP before burning plates.
          </p>
        </section>

        {/* Direct-Answer Section 1: What Is TAC & Why Does It Cause Press Rejections? */}
        <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8">
          <h2 className="text-2xl font-extrabold text-white mb-3">
            What Is Total Area Coverage (TAC) in Prepress Printing and Why Does Exceeding It Ruin Runs?
          </h2>
          <p className="text-sm text-gray-300 leading-relaxed mb-4">
            <strong className="text-white">Total Area Coverage (TAC)</strong>—also called Total Ink Limit (TIL)—is the
            sum of Cyan, Magenta, Yellow, and Black ink percentages printed on top of each other at a single spot, up to
            a theoretical maximum of 400%. When artwork exceeds a substrate&rsquo;s absorption ceiling (such as 240% on
            flexographic corrugated board or 300% on coated offset stock), wet ink fails to dry in the delivery pile,
            causing back-trapping, smudged sheets, ink set-off, and cracked fold creases.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
            <div className="rounded-xl bg-[#0A0A14] border border-white/5 p-4">
              <h3 className="text-sm font-bold text-white mb-1.5">Safe Rich Black Formula for Large Solids</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                For deep packaging backgrounds over 18pt, avoid Photoshop&rsquo;s default 320%–340% RGB-to-CMYK black.
                Use a balanced cool rich black such as <code className="text-[#00D4FF]">C40 M30 Y30 K100</code> (200%
                TAC) for flexo or <code className="text-[#00D4FF]">C60 M40 Y40 K100</code> (240% TAC) for offset.
              </p>
            </div>
            <div className="rounded-xl bg-[#0A0A14] border border-white/5 p-4">
              <h3 className="text-sm font-bold text-white mb-1.5">100% K-Only Black for Body Copy &amp; Barcodes</h3>
              <p className="text-xs text-gray-400 leading-relaxed">
                Never set fine typography under 12pt, ingredient panels, or retail UPC/EAN/FNSKU barcodes in 4-color
                black. Always assign <code className="text-[#00D4FF]">0C 0M 0Y 100K</code> with overprint enabled on
                fine text so ±0.12 mm plate shifts never create colored halos.
              </p>
            </div>
          </div>
        </section>

        {/* ISO 12647-2 & Flexo Prepress Reference Table */}
        <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8">
          <h2 className="text-2xl font-extrabold text-white mb-2">
            ISO 12647-2 &amp; Flexo Prepress Ink Limit, TVI Dot Gain, and Registration Reference
          </h2>
          <p className="text-sm text-gray-400 mb-5">
            Select the matching preset in the inspector above based on your print process and paperboard substrate:
          </p>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#0A0A14] text-gray-300 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 border-b border-white/10">Print Process / Stock</th>
                  <th className="px-4 py-3 border-b border-white/10">Max TAC Limit</th>
                  <th className="px-4 py-3 border-b border-white/10">Safe Rich Black</th>
                  <th className="px-4 py-3 border-b border-white/10">Typical TVI (50%)</th>
                  <th className="px-4 py-3 border-b border-white/10">Registration Tolerance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-300">
                <tr>
                  <td className="px-4 py-3 font-semibold text-white tabular-nums">Flexo / Corrugated (FIRST)</td>
                  <td className="px-4 py-3 font-mono tabular-nums text-amber-300">240%</td>
                  <td className="px-4 py-3 font-mono tabular-nums">C30 M20 Y20 K100</td>
                  <td className="px-4 py-3 tabular-nums">22% – 28%</td>
                  <td className="px-4 py-3 tabular-nums">±0.20 mm – ±0.35 mm</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-white tabular-nums">Uncoated Offset (ISO 12647-2)</td>
                  <td className="px-4 py-3 font-mono tabular-nums text-amber-300">280%</td>
                  <td className="px-4 py-3 font-mono tabular-nums">C40 M30 Y30 K100</td>
                  <td className="px-4 py-3 tabular-nums">18% – 22%</td>
                  <td className="px-4 py-3 tabular-nums">±0.10 mm – ±0.15 mm</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-white tabular-nums">Coated Offset (FOGRA39 / GRACoL)</td>
                  <td className="px-4 py-3 font-mono tabular-nums text-amber-300">300%</td>
                  <td className="px-4 py-3 font-mono tabular-nums">C60 M40 Y40 K100</td>
                  <td className="px-4 py-3 tabular-nums">13% – 16%</td>
                  <td className="px-4 py-3 tabular-nums">±0.08 mm – ±0.12 mm</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-white tabular-nums">Sheetfed Gloss Packaging</td>
                  <td className="px-4 py-3 font-mono tabular-nums text-amber-300">320%</td>
                  <td className="px-4 py-3 font-mono tabular-nums">C60 M50 Y40 K100</td>
                  <td className="px-4 py-3 tabular-nums">12% – 15%</td>
                  <td className="px-4 py-3 tabular-nums">±0.05 mm – ±0.10 mm</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Press-Room Defect Diagnostic Matrix */}
        <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 md:p-8">
          <h2 className="text-2xl font-extrabold text-white mb-2">
            How to Fix Common Prepress Defects Found by the QC Inspector
          </h2>
          <p className="text-sm text-gray-400 mb-5">
            When any of the four inspection modes flags red or amber hotspots, apply the corresponding prepress fix in
            Adobe Illustrator, Photoshop, or InDesign before exporting your final PDF/X-4:
          </p>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#0A0A14] text-gray-300 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 border-b border-white/10">Inspector Alert</th>
                  <th className="px-4 py-3 border-b border-white/10">Press-Room Defect</th>
                  <th className="px-4 py-3 border-b border-white/10">Exact Prepress Remedy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-gray-300">
                <tr>
                  <td className="px-4 py-3 font-semibold text-white tabular-nums">TAC Red Zones (&gt;Limit)</td>
                  <td className="px-4 py-3 tabular-nums">Ink set-off, slow drying, sheet sticking, cracked box scores</td>
                  <td className="px-4 py-3 tabular-nums">Convert raster imagery to a 300% or 240% GCR ICC profile; replace 4-color blacks.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-white tabular-nums">CMYK Shift Halos</td>
                  <td className="px-4 py-3 tabular-nums">Blurry knock-out text, ghosted edges, un-scannable barcodes</td>
                  <td className="px-4 py-3 tabular-nums">Add 0.15–0.25 mm choke/spread trapping; keep fine type ≥7pt and 100% K-only.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-white tabular-nums">1%–4% Breakout Highlight</td>
                  <td className="px-4 py-3 tabular-nums">Harsh visible step where gradients drop to 0% on flexo plates</td>
                  <td className="px-4 py-3 tabular-nums">Clamp minimum gradient stops to 3%–5% or fade cleanly to 0% inside a clipped shape.</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-white tabular-nums">Out-of-Gamut Neon Pixels</td>
                  <td className="px-4 py-3 tabular-nums">Vibrant RGB blues/greens shift dull &amp; muddy in CMYK</td>
                  <td className="px-4 py-3 tabular-nums">Specify a dedicated Pantone spot ink plate or soft-proof early with client sign-off.</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* FAQ Section (<details>/<summary> matching PursTech Rule 8) */}
        <section>
          <h2 className="text-2xl font-extrabold text-white mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {[
              {
                q: "What is Total Area Coverage (TAC) in prepress printing?",
                a: "Total Area Coverage (TAC), also called Total Ink Limit (TIL), is the sum of Cyan, Magenta, Yellow, and Black ink percentages at any single point on a printed sheet (maximum 400%). Exceeding the press TAC limit causes ink set-off, smudging, slow drying, and cracked score lines.",
              },
              {
                q: "What are the standard TAC ink limits for Flexo, Uncoated, and Coated Offset?",
                a: "Standard industry TAC ceilings are 240% for flexographic and corrugated packaging (FIRST), 280% for uncoated offset (ISO 12647-2 uncoated), 300% for coated offset (FOGRA39 / GRACoL 2013 / SWOP), and up to 320% for high-end sheetfed gloss packaging presses.",
              },
              {
                q: "Why should small black text never be set in 4-color rich black?",
                a: "4-color rich black prints across all four CMYK plates. Even a normal ±0.10 mm to ±0.15 mm press registration shift creates visible cyan or magenta halos around fine typography and blurs barcode edges. Keep all body copy under 12pt and barcodes at 100% K-only black (0C 0M 0Y 100K).",
              },
              {
                q: "Why do 1% to 4% highlight dots break out on flexographic presses?",
                a: "Flexographic photopolymer plates have a physical minimum printable dot (typically 1%–3%). Below that threshold, microscopic dots fail to hold on the plate or bridge with ink, creating an abrupt visible edge (breakout or hard vignette step) instead of a smooth fade to paper white.",
              },
              {
                q: "How does TVI dot gain change printed artwork compared to a backlit screen?",
                a: "Tone Value Increase (TVI), or dot gain, occurs when liquid ink spreads into paper fibers under press impression. Uncoated and kraft stocks exhibit 18%–28% dot gain at the 50% midtone, making shadows print noticeably darker and flatter than on an RGB monitor.",
              },
              {
                q: "Are my client packaging proofs uploaded to a server?",
                a: "No. Every pixel calculation, TAC heatmap, plate shift simulation, and PNG/JSON QC report export runs 100% locally in your browser via HTML5 Canvas. Your unreleased packaging artwork never leaves your device.",
              },
              {
                q: "Is a browser sRGB TAC estimate identical to an Adobe Acrobat or RIP CMYK separation?",
                a: "No. Browser canvases read RGB pixels and estimate CMYK via a calibrated GCR conversion model for rapid visual preflight. Because exact plate percentages depend on your ICC output profile (such as ISO Coated v2 or GRACoL 2013) and RIP separation tables, always confirm final plate values in Adobe Acrobat Output Preview before platemaking.",
              },
            ].map((faq) => (
              <details
                key={faq.q}
                className="group bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/30 rounded-2xl p-5 transition-all"
              >
                <summary className="font-semibold text-sm text-white cursor-pointer list-none flex items-center justify-between gap-4">
                  <span>{faq.q}</span>
                  <span className="text-[#6C3AFF] group-open:rotate-45 transition-transform text-lg leading-none flex-shrink-0">
                    +
                  </span>
                </summary>
                <p className="text-sm text-gray-400 mt-3 leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Related Print & Packaging Tools */}
        <section>
          <h2 className="text-lg font-extrabold text-white mb-4">Related Print &amp; Packaging Tools</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { name: "Amazon FBA Barcode Studio", slug: "amazon-barcode-generator", icon: "📦", desc: "Generate FNSKU, UPC-A, EAN-13 & Avery 5160 PDF sheets." },
              { name: "Nutrition Label Studio", slug: "nutrition-label-generator", icon: "🥗", desc: "FDA Nutrition & Supplement Facts vector SVG/PDF labels." },
              { name: "GS1 Digital Link QR", slug: "gs1-digital-link-qr-generator", icon: "📱", desc: "Sunrise 2027 2D retail QR codes with GTIN auto-fix." },
              { name: "Color Code Converter", slug: "color-code-converter", icon: "🎨", desc: "Convert HEX, RGB, HSL & CMYK with WCAG contrast." },
            ].map((tool) => (
              <Link
                key={tool.slug}
                href={`/tools/${tool.slug}`}
                className="rounded-2xl border border-white/5 bg-[#13131F] p-4 hover:border-[#6C3AFF]/40 transition group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
              >
                <div className="flex items-center gap-2 font-bold text-sm text-white group-hover:text-[#00D4FF] transition-colors">
                  <span>{tool.icon}</span>
                  <span>{tool.name}</span>
                </div>
                <p className="mt-1.5 text-xs text-gray-400">{tool.desc}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Related PursTech Blog Guides */}
        <section className="min-w-0 w-full">
          <h2 className="text-lg font-extrabold text-white mb-4">📖 Related Guides &amp; Tutorials</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 w-full">
            <Link
              href="/blog/prepress-tac-ink-limits-guide"
              className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">
                  Prepress TAC Ink Limits Explained: 240% Flexo vs 280% Uncoated vs 300% Coated
                </div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
            <Link
              href="/blog/amazon-fnsku-barcode-requirements"
              className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6C3AFF] mb-1">In-Depth Guide</div>
                <div className="text-sm font-bold text-white group-hover:text-[#00D4FF] transition-colors truncate">
                  Amazon FBA FNSKU Barcode Requirements: Sizes, Quiet Zones &amp; Avery 5160
                </div>
              </div>
              <span className="text-gray-600 group-hover:text-[#6C3AFF] transition-colors flex-shrink-0">→</span>
            </Link>
          </div>
        </section>

        {/* Editorial E-E-A-T & Verification Attribution */}
        <div className="bg-[#13131F]/80 border border-white/5 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#6C3AFF]/20 border border-[#6C3AFF]/40 flex items-center justify-center text-[#00D4FF] font-bold flex-shrink-0">
              MI
            </span>
            <div>
              <span className="text-white font-semibold">
                Engineered &amp; Verified by{" "}
                <Link href="/about" className="text-[#00D4FF] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
                  Mahad Ikram
                </Link>
              </span>
              <span className="block text-[11px] text-gray-500">
                Founder &amp; Prepress Packaging Specialist at PursTech · 100% Client-Side Browser Execution Verified (Dec 2026)
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-gray-500 flex-shrink-0">
            <Link href="/about" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Editorial Standards</Link>
            <span>·</span>
            <Link href="/privacy" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Privacy Architecture</Link>
          </div>
        </div>
      </article>
      </main>

      {/* Standard PursTech Footer */}
      <footer className="border-t border-white/5 mt-20 py-10 pb-24 sm:pb-14 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            84+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 text-xs text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Blog &amp; Guides</Link>
            <Link href="/about" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">About Us</Link>
            <Link href="/contact" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Contact</Link>
            <Link href="/privacy" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Terms of Service</Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">Disclaimer</Link>
          </div>
          <p className="text-gray-600 text-xs mt-4">
            © 2026 PursTech · Engineered by{" "}
            <Link href="/about" className="text-gray-500 hover:text-gray-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6C3AFF] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0A0A14]">
              Mahad Ikram
            </Link>
            . All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
