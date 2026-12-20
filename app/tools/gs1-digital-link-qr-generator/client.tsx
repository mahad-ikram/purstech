"use client";

import AdSlot from "@/components/AdSlot";
import { useState, useMemo, useCallback } from "react";
import QRCode from "qrcode";
import Link from "next/link";
import { useTrackTool } from "@/hooks/useTrackTool";

// ─── Types & Constants ────────────────────────────────────────────────────────

type EccLevel = "L" | "M" | "Q" | "H";
type CaptionMode = "none" | "gtin" | "gtin_lot" | "uri";

interface PrintTheme {
  id: string;
  label: string;
  bar: string;
  bg: string;
  text: string;
}

const PRINT_THEMES: PrintTheme[] = [
  { id: "gs1", label: "Classic GS1", bar: "#000000", bg: "#FFFFFF", text: "#000000" },
  { id: "navy", label: "Navy Retail", bar: "#0F294A", bg: "#FFFFFF", text: "#0F294A" },
  { id: "eco", label: "Forest Eco", bar: "#143D28", bg: "#F4F1EA", text: "#143D28" },
  { id: "kraft", label: "Kraft Tag", bar: "#1E140A", bg: "#D4B48C", text: "#1E140A" },
  { id: "dark", label: "Inverted Dark", bar: "#FFFFFF", bg: "#111118", text: "#FFFFFF" },
];

const LINK_TYPES = [
  { value: "", label: "Default Resolver (None)" },
  { value: "gs1:pip", label: "gs1:pip — Product Information Page" },
  { value: "gs1:allergenInfo", label: "gs1:allergenInfo — Allergen Info" },
  { value: "gs1:certificationInfo", label: "gs1:certificationInfo — Certifications" },
  { value: "gs1:sustainabilityInfo", label: "gs1:sustainabilityInfo — Sustainability" },
  { value: "gs1:recipeInfo", label: "gs1:recipeInfo — Recipes & Usage" },
  { value: "gs1:traceability", label: "gs1:traceability — Batch Traceability" },
] as const;

const RELATED_TOOLS = [
  { name: "Nutrition Label Studio", slug: "nutrition-label-generator", icon: "🥗" },
  { name: "Amazon Barcode Studio", slug: "amazon-barcode-generator", icon: "📦" },
  { name: "Prepress QC Inspector", slug: "prepress-qc-inspector", icon: "🖨️" },
  { name: "QR Code Generator", slug: "qr-code-generator", icon: "⬛" },
  { name: "URL Encoder / Decoder", slug: "url-encoder", icon: "🔗" },
];

const FAQS = [
  {
    q: "What is GS1 Sunrise 2027 and why does it use a QR code?",
    a: "GS1 Sunrise 2027 is the global retail industry milestone by which point-of-sale (POS) checkout scanners are expected to read 2D barcodes carrying GS1 Digital Link URIs alongside legacy 1D UPC/EAN barcodes. A single GS1 Digital Link QR code works both at retail checkout (beeping the GTIN, lot, and expiry) and on consumer smartphones (opening product details, allergens, or sustainability pages).",
  },
  {
    q: "What is the exact syntax of a GS1 Digital Link URI?",
    a: "A standard uncompressed GS1 Digital Link URI begins with an HTTPS domain followed by primary key /01/{GTIN}, optional key qualifiers in strict order (/22/{CPV}, /10/{Lot}, /21/{Serial}), and optional data attributes as query parameters such as ?17={YYMMDD} for expiration date or ?15={YYMMDD} for best-before date.",
  },
  {
    q: "Should my GTIN in /01/ be zero-padded to 14 digits?",
    a: "Yes. While GS1 Digital Link parsers accept 8-, 12-, 13-, or 14-digit GTINs, GS1 strongly recommends normalizing /01/ to a 14-digit GTIN by prepending leading zeros (for example, 12-digit UPC 012345678905 becomes 00012345678905) so resolvers and POS systems map every scan to one canonical URI.",
  },
  {
    q: "What is the minimum X-dimension and print size for a retail POS GS1 QR code?",
    a: "For general retail point-of-sale (POS) scanning, GS1 specifies a minimum X-dimension (single square module width) of 0.396 mm (nominal 0.495 mm) and a full 4-module blank quiet zone on all four sides. Keeping your URI concise (under 100 characters) reduces module count so the QR code stays compact (typically 20–28 mm square) while meeting the 0.396 mm X-dimension threshold.",
  },
  {
    q: "Should I use my own brand domain or id.gs1.org in the GS1 Digital Link?",
    a: "Commercial brands should use a short HTTPS domain they control (such as https://go.yourbrand.com) configured with a GS1-compliant resolver or redirect rules. Using a short domain keeps the QR matrix less dense and ensures consumer scans land directly on your own branded product experience.",
  },
  {
    q: "Which QR Error Correction Level does GS1 recommend?",
    a: "GS1 recommends Error Correction Level M (15% recovery capacity) as the default balance between print compactness and scuff resilience. Use Level Q (25%) or H (30%) only on harsh curved/flexo surfaces when you have enough physical space to keep the X-dimension at or above 0.396 mm.",
  },
  {
    q: "Can I invert or color a GS1 Digital Link QR code on dark packaging?",
    a: "Legacy retail POS imagers and ISO/IEC 15415 verification grading strongly favor dark modules (100% K-only black) on a matte white or light neutral background. Inverted light-on-dark QR codes may scan on modern smartphones but can fail high-speed retail checkout scanners — always test with a physical verifier before printing.",
  },
  {
    q: "Does PursTech send my GTINs, batch numbers, or serial numbers to a server?",
    a: "No. URI construction, Modulo-10 check-digit math, QR matrix encoding, SVG assembly, 300 DPI PNG rendering, and PDF export run 100% locally in your browser. Your unreleased SKUs, lot numbers, and serial ranges never leave your device.",
  },
];

// ─── Pure GS1 & Color Helpers ─────────────────────────────────────────────────

function escapeXml(str: string): string {
  return String(str)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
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
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** Standard GS1 Modulo-10 check digit calculation for the payload (without check digit). */
function computeGs1CheckDigit(digitsWithoutCheck: string): number {
  let sum = 0;
  const rev = digitsWithoutCheck.split("").reverse();
  for (let i = 0; i < rev.length; i++) {
    const d = Number(rev[i]);
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

interface GtinCheckResult {
  digits: string;
  validLength: boolean;
  validCheckDigit: boolean;
  expectedCheckDigit: number | null;
  fixedGtin: string;
  normalized14: string;
}

function validateGtin(raw: string): GtinCheckResult {
  const digits = raw.replace(/\D/g, "");
  const validLength = [8, 12, 13, 14].includes(digits.length);
  if (!validLength) {
    return {
      digits,
      validLength: false,
      validCheckDigit: false,
      expectedCheckDigit: null,
      fixedGtin: digits,
      normalized14: digits.padStart(14, "0"),
    };
  }
  const body = digits.slice(0, -1);
  const actual = Number(digits.slice(-1));
  const expected = computeGs1CheckDigit(body);
  const fixedGtin = `${body}${expected}`;
  return {
    digits,
    validLength: true,
    validCheckDigit: actual === expected,
    expectedCheckDigit: expected,
    fixedGtin,
    normalized14: digits.padStart(14, "0"),
  };
}

const GS1_AI_CHARSET_82 = /^[A-Za-z0-9!"%&'()*+,\-./:;<=>?_]{1,20}$/;

function sanitizeDomain(raw: string): { ok: boolean; base: string; err?: string; missingProto?: boolean } {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return { ok: false, base: "https://id.gs1.org", err: "Resolver domain is required." };
  if (!/^https?:\/\//i.test(trimmed) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) {
    return {
      ok: false,
      base: `https://${trimmed.split(/[?#]/)[0]}`,
      err: "Resolver domain must start with https:// (click Fix HTTPS).",
      missingProto: true,
    };
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol !== "https:") {
      return { ok: false, base: "https://id.gs1.org", err: "GS1 Digital Link strictly requires an https:// resolver domain." };
    }
    if (!u.hostname || !u.hostname.includes(".")) {
      return { ok: false, base: "https://id.gs1.org", err: "Enter a valid domain name (e.g. https://id.gs1.org)." };
    }
    if (u.search || u.hash) {
      return {
        ok: false,
        base: `${u.origin}${u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "")}`,
        err: "Remove ?query or #hash from the resolver domain so /01/GTIN stays in the URL path.",
      };
    }
    return { ok: true, base: `${u.origin}${u.pathname === "/" ? "" : u.pathname.replace(/\/+$/, "")}` };
  } catch {
    return { ok: false, base: "https://id.gs1.org", err: "Invalid HTTPS URL format (example: https://go.brand.com)." };
  }
}

function dateIsoToYyMmDd(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return "";
  return `${m[1].slice(2)}${m[2]}${m[3]}`;
}

interface QrMatrix {
  size: number;
  data: Uint8Array;
  version: number;
}

function buildQrSvg(params: {
  matrix: QrMatrix;
  sizeMm: number;
  quietModules: number;
  barColor: string;
  bgColor: string;
  textColor: string;
  captionLines: string[];
}): { svg: string; widthMm: number; heightMm: number } {
  const { matrix, sizeMm, quietModules, captionLines } = params;
  const bar = safeHex(params.barColor, "#000000");
  const bg = safeHex(params.bgColor, "#FFFFFF");
  const txt = safeHex(params.textColor, "#000000");

  const n = matrix.size;
  const totalMods = n + quietModules * 2;
  const modPx = 10;
  const qrPx = totalMods * modPx;
  const captionH = captionLines.length > 0 ? captionLines.length * 22 + 16 : 0;
  const totalH = qrPx + captionH;
  const heightMm = Number(((totalH / qrPx) * sizeMm).toFixed(2));

  // Build single compact SVG path for all dark modules (fastest & cleanest in Adobe Illustrator)
  const pathParts: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix.data[r * n + c]) {
        const x = (c + quietModules) * modPx;
        const y = (r + quietModules) * modPx;
        pathParts.push(`M${x},${y}h${modPx}v${modPx}h-${modPx}z`);
      }
    }
  }

  const textEls = captionLines
    .map((ln, idx) => {
      const baseSize = idx === 0 ? 15 : 12;
      const fittedSize = Math.max(8, Math.min(baseSize, Math.floor((qrPx - 16) / (Math.max(1, ln.length) * 0.62))));
      return `<text x="${qrPx / 2}" y="${qrPx + 14 + idx * 20}" font-family="'Courier New', Courier, monospace" font-size="${fittedSize}" font-weight="${idx === 0 ? "700" : "500"}" fill="${txt}" text-anchor="middle">${escapeXml(ln)}</text>`;
    })
    .join("\n  ");

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sizeMm}mm" height="${heightMm}mm" viewBox="0 0 ${qrPx} ${totalH}" shape-rendering="crispEdges">`,
    `  <rect x="0" y="0" width="${qrPx}" height="${totalH}" fill="${bg}" />`,
    `  <path d="${pathParts.join("")}" fill="${bar}" />`,
    textEls ? `  ${textEls}` : "",
    `</svg>`,
  ]
    .filter(Boolean)
    .join("\n");

  return { svg, widthMm: sizeMm, heightMm };
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Gs1DigitalLinkQrClient({ children }: { children?: React.ReactNode }) {
  useTrackTool("gs1-digital-link-qr-generator", "print");

  // GS1 Digital Link URI fields
  const [domain, setDomain] = useState("https://id.gs1.org");
  const [gtin, setGtin] = useState("09506000134352");
  const [pad14, setPad14] = useState(true);
  const [cpv, setCpv] = useState("");
  const [lot, setLot] = useState("LOT26A");
  const [serial, setSerial] = useState("");
  const [expDateIso, setExpDateIso] = useState("2027-12-31");
  const [bestBeforeIso, setBestBeforeIso] = useState("");
  const [linkType, setLinkType] = useState("");

  // QR Print & Recolor Controls
  const [ecc, setEcc] = useState<EccLevel>("M");
  const [sizeMm, setSizeMm] = useState<number>(24);
  const [quietModules, setQuietModules] = useState<number>(4);
  const [captionMode, setCaptionMode] = useState<CaptionMode>("gtin_lot");

  const [barColor, setBarColor] = useState<string>("#000000");
  const [bgColor, setBgColor] = useState<string>("#FFFFFF");
  const [textColor, setTextColor] = useState<string>("#000000");
  const [syncTextColor, setSyncTextColor] = useState<boolean>(true);

  const [copied, setCopied] = useState(false);
  const [copiedSvg, setCopiedSvg] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const resolvedTextColor = syncTextColor ? barColor : textColor;

  const gtinInfo = useMemo(() => validateGtin(gtin), [gtin]);
  const domainInfo = useMemo(() => sanitizeDomain(domain), [domain]);

  // Construct canonical GS1 Digital Link URI
  const digitalLinkUri = useMemo(() => {
    const base = domainInfo.base || "https://id.gs1.org";
    const gtinPath = pad14 ? gtinInfo.normalized14 : gtinInfo.digits || "00000000000000";
    let uri = `${base}/01/${encodeURIComponent(gtinPath)}`;
    if (cpv.trim()) uri += `/22/${encodeURIComponent(cpv.trim())}`;
    if (lot.trim()) uri += `/10/${encodeURIComponent(lot.trim())}`;
    if (serial.trim()) uri += `/21/${encodeURIComponent(serial.trim())}`;

    const q: string[] = [];
    const exp = dateIsoToYyMmDd(expDateIso);
    const bb = dateIsoToYyMmDd(bestBeforeIso);
    if (exp) q.push(`17=${exp}`);
    if (bb) q.push(`15=${bb}`);
    if (linkType) q.push(`linkType=${encodeURIComponent(linkType)}`);
    if (q.length > 0) uri += `?${q.join("&")}`;
    return uri;
  }, [domainInfo.base, pad14, gtinInfo.normalized14, gtinInfo.digits, cpv, lot, serial, expDateIso, bestBeforeIso, linkType]);

  // Generate QR matrix synchronously via installed `qrcode` package (zero flicker)
  const { matrix, qrError } = useMemo((): { matrix: QrMatrix | null; qrError: string | null } => {
    try {
      const res = QRCode.create(digitalLinkUri, { errorCorrectionLevel: ecc });
      return {
        matrix: {
          size: res.modules.size,
          data: new Uint8Array(res.modules.data),
          version: res.version,
        },
        qrError: null,
      };
    } catch (e) {
      return {
        matrix: null,
        qrError: e instanceof Error ? e.message : "Failed to encode QR matrix.",
      };
    }
  }, [digitalLinkUri, ecc]);

  const captionLines = useMemo(() => {
    const gStr = pad14 ? gtinInfo.normalized14 : gtinInfo.digits;
    if (captionMode === "none") return [];
    if (captionMode === "gtin") return [`(01) ${gStr}`];
    if (captionMode === "gtin_lot") {
      const lines = [`(01) ${gStr}`];
      const extras: string[] = [];
      if (lot.trim()) extras.push(`(10) ${lot.trim().slice(0, 14)}`);
      const exp = dateIsoToYyMmDd(expDateIso);
      if (exp) extras.push(`(17) ${exp}`);
      if (extras.length > 0) lines.push(extras.join("  "));
      return lines;
    }
    return [digitalLinkUri.length > 42 ? `${digitalLinkUri.slice(0, 39)}...` : digitalLinkUri];
  }, [captionMode, pad14, gtinInfo.normalized14, gtinInfo.digits, lot, expDateIso, digitalLinkUri]);

  const built = useMemo(() => {
    if (!matrix) return null;
    return buildQrSvg({
      matrix,
      sizeMm,
      quietModules,
      barColor,
      bgColor,
      textColor: resolvedTextColor,
      captionLines,
    });
  }, [matrix, sizeMm, quietModules, barColor, bgColor, resolvedTextColor, captionLines]);

  // X-dimension calculation (mm per module)
  const xDimMm = useMemo(() => {
    if (!matrix) return 0;
    return sizeMm / (matrix.size + quietModules * 2);
  }, [matrix, sizeMm, quietModules]);

  // Live GS1 Sunrise 2027 Compliance Diagnostics
  const compliance = useMemo(() => {
    const notes: Array<{ level: "ok" | "warn" | "err"; text: string }> = [];
    if (!domainInfo.ok && domainInfo.err) {
      notes.push({ level: "err", text: domainInfo.err });
    }
    if (!gtinInfo.validLength) {
      notes.push({
        level: "err",
        text: `GTIN must be 8, 12, 13, or 14 digits (currently ${gtinInfo.digits.length} digits).`,
      });
    } else if (!gtinInfo.validCheckDigit) {
      notes.push({
        level: "err",
        text: `Invalid GS1 Modulo-10 check digit (expected ${gtinInfo.expectedCheckDigit}). Click Auto-Fix GTIN.`,
      });
    }

    if (lot.trim() && !GS1_AI_CHARSET_82.test(lot.trim())) {
      notes.push({ level: "err", text: "Batch/Lot (AI 10) contains invalid characters or spaces (GS1 allows ASCII AI Set 82, max 20 chars)." });
    }
    if (serial.trim() && !GS1_AI_CHARSET_82.test(serial.trim())) {
      notes.push({ level: "err", text: "Serial (AI 21) contains invalid characters or spaces (GS1 allows ASCII AI Set 82, max 20 chars)." });
    }
    if (cpv.trim() && !GS1_AI_CHARSET_82.test(cpv.trim())) {
      notes.push({ level: "err", text: "Variant/CPV (AI 22) contains invalid characters or spaces (GS1 allows ASCII AI Set 82, max 20 chars)." });
    }
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (expDateIso && expDateIso < todayIso) {
      notes.push({ level: "warn", text: `Expiration Date (${expDateIso}) is in the past — retail POS scanners will block sale at checkout.` });
    }
    if (bestBeforeIso && expDateIso && bestBeforeIso > expDateIso) {
      notes.push({ level: "warn", text: `Best Before (${bestBeforeIso}) is later than Expiration Date (${expDateIso}).` });
    }
    const expYr = expDateIso ? Number(expDateIso.slice(0, 4)) : 2027;
    const bbYr = bestBeforeIso ? Number(bestBeforeIso.slice(0, 4)) : 2027;
    if ((expDateIso && (expYr < 2000 || expYr > 2099)) || (bestBeforeIso && (bbYr < 2000 || bbYr > 2099))) {
      notes.push({ level: "warn", text: "GS1 AI 15/17 uses 2-digit YYMMDD dates — keep years within 2000–2099 to avoid century wrap-around." });
    }

    if (matrix) {
      if (xDimMm < 0.396) {
        notes.push({
          level: "warn",
          text: `X-dimension is ${xDimMm.toFixed(3)} mm (below 0.396 mm GS1 retail POS minimum). Increase physical size or shorten URI.`,
        });
      }
      if (quietModules < 4) {
        notes.push({
          level: "warn",
          text: `Quiet zone is ${quietModules} modules (ISO/IEC 18004 requires ≥ 4 modules on all four sides).`,
        });
      }
    }

    const barContrast = contrastRatio(barColor, bgColor);
    const barLum = relativeLuminance(barColor);
    const bgLum = relativeLuminance(bgColor);

    if (barContrast < 4.5) {
      notes.push({
        level: "err",
        text: `Low QR contrast (${barContrast.toFixed(1)}:1). POS scanners require ≥ 7:1 dark-on-light contrast.`,
      });
    } else if (barLum > bgLum) {
      notes.push({
        level: "warn",
        text: `Inverted light-on-dark QR (${barContrast.toFixed(1)}:1). Smartphones scan inverted QR, but legacy retail POS imagers often reject it.`,
      });
    }

    if (captionLines.length > 0 && contrastRatio(resolvedTextColor, bgColor) < 4.5) {
      notes.push({
        level: "warn",
        text: `Human-readable caption has low contrast against background — sync text color with dark bars.`,
      });
    }

    if (digitalLinkUri.length > 120) {
      notes.push({
        level: "warn",
        text: `URI is ${digitalLinkUri.length} chars — long URIs create dense QR grids. Use a shorter domain to keep retail symbols compact.`,
      });
    }

    const hasErr = notes.some((x) => x.level === "err");
    const hasWarn = notes.some((x) => x.level === "warn");
    if (notes.length === 0 && matrix) {
      notes.push({
        level: "ok",
        text: `Sunrise 2027 POS Ready · QR v${matrix.version} (${matrix.size}×${matrix.size}) · X-dim ${xDimMm.toFixed(3)} mm · Contrast ${barContrast.toFixed(1)}:1.`,
      });
    }
    return { status: hasErr ? "err" : hasWarn ? "warn" : "ok", notes, barContrast };
  }, [domainInfo, gtinInfo, lot, serial, cpv, expDateIso, bestBeforeIso, matrix, xDimMm, quietModules, barColor, bgColor, resolvedTextColor, captionLines.length, digitalLinkUri.length]);

  const isNonStandardColors =
    safeHex(barColor, "#000000") !== "#000000" ||
    safeHex(bgColor, "#FFFFFF") !== "#FFFFFF" ||
    safeHex(resolvedTextColor, "#000000") !== "#000000";

  const applyPreset = (preset: "grocery" | "coffee" | "supplement" | "apparel") => {
    if (preset === "grocery") {
      setDomain("https://id.gs1.org");
      setGtin("09506000134352");
      setPad14(true);
      setCpv("");
      setLot("LOT26A");
      setSerial("");
      setExpDateIso("2027-12-31");
      setBestBeforeIso("");
      setLinkType("");
      setSizeMm(24);
    } else if (preset === "coffee") {
      setDomain("https://go.roastco.com");
      setGtin("0012345678905");
      setPad14(true);
      setCpv("ROAST2");
      setLot("B409");
      setSerial("");
      setExpDateIso("");
      setBestBeforeIso("2027-06-30");
      setLinkType("gs1:recipeInfo");
      setSizeMm(28);
    } else if (preset === "supplement") {
      setDomain("https://id.gs1.org");
      setGtin("00810012345678");
      setPad14(true);
      setCpv("");
      setLot("SUP992");
      setSerial("SN88412");
      setExpDateIso("2028-03-31");
      setBestBeforeIso("");
      setLinkType("gs1:certificationInfo");
      setSizeMm(30);
    } else {
      setDomain("https://id.gs1.org");
      setGtin("0036000291452");
      setPad14(true);
      setCpv("BLK-XL");
      setLot("");
      setSerial("991042");
      setExpDateIso("");
      setBestBeforeIso("");
      setLinkType("gs1:sustainabilityInfo");
      setSizeMm(26);
    }
  };

  const copyUri = async () => {
    try {
      await navigator.clipboard.writeText(digitalLinkUri);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setExportErr("Clipboard access blocked by browser.");
    }
  };

  const copySvg = async () => {
    if (!built) return;
    try {
      await navigator.clipboard.writeText(built.svg);
      setCopiedSvg(true);
      setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      setExportErr("Clipboard access blocked by browser.");
    }
  };

  const downloadSvg = () => {
    if (!built) return;
    const blob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `purstech-gs1-qr-${gtinInfo.normalized14}-${built.widthMm}mm.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderPngBlob = useCallback(async (): Promise<Blob> => {
    if (!built) throw new Error("QR not ready.");
    const pxW = Math.min(4096, Math.max(800, Math.round((built.widthMm / 25.4) * 300)));
    const pxH = Math.min(4096, Math.max(800, Math.round((built.heightMm / 25.4) * 300)));
    const svgBlob = new Blob([built.svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("SVG rasterization failed."));
        el.src = url;
      });
      const canvas = document.createElement("canvas");
      canvas.width = pxW;
      canvas.height = pxH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = safeHex(bgColor, "#FFFFFF");
      ctx.fillRect(0, 0, pxW, pxH);
      ctx.drawImage(img, 0, 0, pxW, pxH);
      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encode failed."))), "image/png");
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }, [built, bgColor]);

  const downloadPng = async () => {
    if (!built) return;
    setExporting("png");
    setExportErr(null);
    try {
      const blob = await renderPngBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-gs1-qr-${gtinInfo.normalized14}-300dpi.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PNG export failed.");
    } finally {
      setExporting(null);
    }
  };

  const downloadPdf = async () => {
    if (!built) return;
    setExporting("pdf");
    setExportErr(null);
    try {
      const blob = await renderPngBlob();
      const pngBytes = new Uint8Array(await blob.arrayBuffer());
      const { PDFDocument } = await import("pdf-lib");
      const pdfDoc = await PDFDocument.create();
      const ptW = (built.widthMm / 25.4) * 72;
      const ptH = (built.heightMm / 25.4) * 72;
      const marginPt = 18;
      const page = pdfDoc.addPage([ptW + marginPt * 2, ptH + marginPt * 2]);
      const img = await pdfDoc.embedPng(pngBytes);
      page.drawImage(img, { x: marginPt, y: marginPt, width: ptW, height: ptH });
      const bytes = await pdfDoc.save();
      const out = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(out);
      const a = document.createElement("a");
      a.href = url;
      a.download = `purstech-gs1-qr-${gtinInfo.normalized14}-${built.widthMm}mm.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setExportErr(e instanceof Error ? e.message : "PDF export failed.");
    } finally {
      setExporting(null);
    }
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
              href="/blog/gs1-digital-link-sunrise-2027-qr-guide"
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
          <span className="text-gray-300">GS1 Digital Link QR Generator</span>
        </nav>

        {/* Server-rendered Hero */}
        {children}

        {/* Presets Bar */}
        <div className="bg-[#13131F] border border-white/10 rounded-2xl p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-gray-400 font-bold">Quick Presets:</span>
            <button type="button" onClick={() => applyPreset("grocery")} className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-[#6C3AFF]/30 border border-white/10 text-gray-200">🛒 Retail Grocery</button>
            <button type="button" onClick={() => applyPreset("coffee")} className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-[#6C3AFF]/30 border border-white/10 text-gray-200">☕ Craft Coffee</button>
            <button type="button" onClick={() => applyPreset("supplement")} className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-[#6C3AFF]/30 border border-white/10 text-gray-200">💊 Supplement Serial</button>
            <button type="button" onClick={() => applyPreset("apparel")} className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-[#6C3AFF]/30 border border-white/10 text-gray-200">👕 Apparel CPV</button>
          </div>
          <span className="text-[11px] text-[#00D4FF] font-mono">GS1 Digital Link 1.2+</span>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT CONTROLS (7 cols) */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            {/* 1. Primary Key & Resolver */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-white">1. Resolver Domain &amp; Primary GTIN (AI 01)</h2>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] text-gray-400">HTTPS Resolver Domain</label>
                  {domainInfo.missingProto && (
                    <button
                      type="button"
                      onClick={() => setDomain(domainInfo.base)}
                      className="text-[11px] px-2.5 py-0.5 rounded-lg bg-amber-500 text-black font-extrabold hover:bg-amber-400"
                    >
                      Fix → https://
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value.slice(0, 120))}
                  placeholder="https://id.gs1.org or https://go.yourbrand.com"
                  className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-[#6C3AFF] focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] text-gray-400">GTIN-8 / UPC-12 / EAN-13 / GTIN-14</label>
                  {gtinInfo.validLength && !gtinInfo.validCheckDigit && (
                    <button
                      type="button"
                      onClick={() => setGtin(gtinInfo.fixedGtin)}
                      className="text-[11px] px-2.5 py-0.5 rounded-lg bg-amber-500 text-black font-extrabold hover:bg-amber-400"
                    >
                      Auto-Fix Check Digit → {gtinInfo.expectedCheckDigit}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={gtin}
                  onChange={(e) => setGtin(e.target.value.replace(/[^\d\s-]/g, "").slice(0, 18))}
                  placeholder="09506000134352"
                  className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-mono tracking-wider focus:border-[#6C3AFF] focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pad14}
                      onChange={(e) => setPad14(e.target.checked)}
                      className="accent-[#6C3AFF]"
                    />
                    Zero-pad to canonical 14-digit GTIN (Recommended)
                  </label>
                  {gtinInfo.validLength && gtinInfo.validCheckDigit && (
                    <span className="text-emerald-400 font-semibold">✓ Valid Modulo-10 Check Digit</span>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Key Qualifiers & Data Attributes */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-white">2. Traceability Qualifiers &amp; Query Attributes</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Batch / Lot (AI 10)</label>
                  <input
                    type="text"
                    value={lot}
                    onChange={(e) => setLot(e.target.value.slice(0, 20))}
                    placeholder="e.g. LOT26A"
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-[#6C3AFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Serial Number (AI 21)</label>
                  <input
                    type="text"
                    value={serial}
                    onChange={(e) => setSerial(e.target.value.slice(0, 20))}
                    placeholder="Optional"
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-[#6C3AFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Variant / CPV (AI 22)</label>
                  <input
                    type="text"
                    value={cpv}
                    onChange={(e) => setCpv(e.target.value.slice(0, 20))}
                    placeholder="Optional"
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white font-mono focus:border-[#6C3AFF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Expiration Date (AI 17)</label>
                  <input
                    type="date"
                    value={expDateIso}
                    onChange={(e) => setExpDateIso(e.target.value)}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Best Before (AI 15)</label>
                  <input
                    type="date"
                    value={bestBeforeIso}
                    onChange={(e) => setBestBeforeIso(e.target.value)}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">GS1 linkType (Optional)</label>
                  <select
                    value={linkType}
                    onChange={(e) => setLinkType(e.target.value)}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                  >
                    {LINK_TYPES.map((lt) => (
                      <option key={lt.value} value={lt.value}>
                        {lt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 3. Print Geometry & Error Correction */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-white">3. Print Geometry, Quiet Zone &amp; ECC</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-400">Physical Print Size</span>
                    <span className="text-white font-bold font-mono">{sizeMm} × {sizeMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min={16}
                    max={60}
                    step={1}
                    value={sizeMm}
                    onChange={(e) => setSizeMm(Number(e.target.value))}
                    className="w-full accent-[#6C3AFF]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-400">Quiet Zone Margin</span>
                    <span className="text-white font-bold font-mono">{quietModules} modules</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={6}
                    step={1}
                    value={quietModules}
                    onChange={(e) => setQuietModules(Number(e.target.value))}
                    className="w-full accent-[#6C3AFF]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Error Correction Level</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(["L", "M", "Q", "H"] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setEcc(lvl)}
                        className={`py-1.5 rounded-xl text-xs font-bold border transition-all ${
                          ecc === lvl
                            ? "bg-[#6C3AFF] border-[#6C3AFF] text-white"
                            : "bg-[#0A0A14] border-white/10 text-gray-400 hover:text-white"
                        }`}
                      >
                        {lvl} {lvl === "M" ? "★" : ""}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Human-Readable Caption</label>
                  <select
                    value={captionMode}
                    onChange={(e) => setCaptionMode(e.target.value as CaptionMode)}
                    className="w-full bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:border-[#6C3AFF] focus:outline-none"
                  >
                    <option value="gtin_lot">(01) GTIN + (10) Lot / (17) Exp</option>
                    <option value="gtin">(01) GTIN Only</option>
                    <option value="uri">Short URI Preview</option>
                    <option value="none">QR Symbol Only (No Caption)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 4. Recolor & Print Theme Studio */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-white">4. Recolor &amp; Print Theme</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const prevBar = barColor;
                      setBarColor(bgColor);
                      setBgColor(prevBar);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300"
                  >
                    ⇄ Swap
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBarColor("#000000");
                      setBgColor("#FFFFFF");
                      setTextColor("#000000");
                      setSyncTextColor(true);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300"
                  >
                    ↺ Reset GS1
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {PRINT_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setBarColor(t.bar);
                      setBgColor(t.bg);
                      setTextColor(t.text);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF] text-[11px] text-gray-200"
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-white/30 flex items-center justify-center" style={{ backgroundColor: t.bg }}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: t.bar }} />
                    </span>
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs">
                  <span className="text-gray-400">QR Modules</span>
                  <input type="color" value={barColor} onChange={(e) => setBarColor(e.target.value)} className="w-7 h-6 bg-transparent cursor-pointer" />
                </label>
                <label className="flex items-center justify-between bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs">
                  <span className="text-gray-400">Background</span>
                  <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="w-7 h-6 bg-transparent cursor-pointer" />
                </label>
                <div className="bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-gray-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncTextColor}
                      onChange={(e) => setSyncTextColor(e.target.checked)}
                      className="accent-[#6C3AFF]"
                    />
                    Sync Text
                  </label>
                  <input
                    type="color"
                    value={resolvedTextColor}
                    disabled={syncTextColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="w-7 h-6 bg-transparent cursor-pointer disabled:opacity-40"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT LIVE PROOF & URI INSPECTOR (5 cols) */}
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
                    ? "⛔ GS1 Validation Error"
                    : compliance.status === "warn"
                    ? "⚠️ Sunrise 2027 Prepress Notice"
                    : "✅ GS1 Sunrise 2027 Ready"}
                </span>
                {isNonStandardColors && (
                  <button
                    type="button"
                    onClick={() => {
                      setBarColor("#000000");
                      setBgColor("#FFFFFF");
                      setTextColor("#000000");
                      setSyncTextColor(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white text-black font-bold text-[10px] hover:bg-gray-200 flex-shrink-0"
                  >
                    Fix Colors → Black on White
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {compliance.notes.map((n, i) => (
                  <li key={i} className="leading-relaxed">• {n.text}</li>
                ))}
              </ul>
            </div>

            {/* Live QR Proof Card */}
            <div className="bg-[#13131F] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-300">Live Print Proof (Vector SVG)</span>
                {matrix && (
                  <span className="text-[11px] font-mono text-[#00D4FF]">
                    v{matrix.version} · X={xDimMm.toFixed(3)} mm
                  </span>
                )}
              </div>

              <div
                className="rounded-xl p-6 flex items-center justify-center min-h-[260px] border border-white/10"
                style={{ backgroundColor: safeHex(bgColor, "#FFFFFF") }}
              >
                {qrError ? (
                  <div className="text-xs text-rose-500 font-semibold">{qrError}</div>
                ) : built ? (
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(built.svg)}`}
                    alt={`GS1 Digital Link QR code for ${gtinInfo.normalized14}`}
                    className="w-60 h-auto max-w-full"
                    style={{ imageRendering: "pixelated" }}
                  />
                ) : (
                  <div className="text-xs text-gray-400">Encoding GS1 matrix...</div>
                )}
              </div>

              {/* Encoded URI Inspector */}
              <div className="bg-[#0A0A14] border border-white/10 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-gray-400 font-semibold">Encoded GS1 Digital Link URI ({digitalLinkUri.length} chars)</span>
                  <button
                    type="button"
                    onClick={copyUri}
                    className="text-[#00D4FF] hover:text-white font-bold"
                  >
                    {copied ? "✓ Copied" : "Copy URI"}
                  </button>
                </div>
                <div className="font-mono text-[11px] text-emerald-300 break-all leading-relaxed select-all">
                  {digitalLinkUri}
                </div>
              </div>

              {/* Export Buttons */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!built}
                  onClick={copySvg}
                  className="py-2.5 px-3 rounded-xl bg-[#1A1A2E] hover:bg-[#252540] border border-white/10 text-[#00D4FF] text-xs font-bold transition-all disabled:opacity-40"
                >
                  {copiedSvg ? "✓ Copied SVG" : "📋 Copy SVG"}
                </button>
                <button
                  type="button"
                  disabled={!built}
                  onClick={downloadSvg}
                  className="py-2.5 px-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE6] text-white text-xs font-extrabold transition-all shadow-lg shadow-[#6C3AFF]/20 disabled:opacity-40"
                >
                  ⬇ Vector SVG (mm)
                </button>
                <button
                  type="button"
                  disabled={!built || exporting !== null}
                  onClick={downloadPng}
                  className="py-2.5 px-3 rounded-xl bg-[#1E1E32] hover:bg-[#2A2A45] border border-white/10 text-white text-xs font-bold transition-all disabled:opacity-40"
                >
                  {exporting === "png" ? "Rendering..." : "⬇ 300 DPI PNG"}
                </button>
                <button
                  type="button"
                  disabled={!built || exporting !== null}
                  onClick={downloadPdf}
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition-all disabled:opacity-40"
                >
                  {exporting === "pdf" ? "Building..." : "⬇ Print PDF (1:1)"}
                </button>
              </div>
              {exportErr && <p className="text-xs text-rose-400">{exportErr}</p>}
            </div>
          </div>
        </div>

        {/* AdSense Slot */}
        <AdSlot slot="1704266115" variant="display" className="my-10" />

        {/* Editorial AIO/SEO/GEO Guide */}
        <article className="mt-10 sm:mt-12 space-y-10 w-full">
          <section className="bg-[#13131F] border border-white/5 rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-extrabold text-white">
              GS1 Digital Link Sunrise 2027 Print &amp; URI Specifications
            </h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              By the end of 2027 (<strong>GS1 Sunrise 2027</strong>), global retail checkout scanners
              are transitioning to accept 2D QR codes powered by GS1 Digital Link URIs alongside
              traditional 1D UPC-A and EAN-13 barcodes. Unlike ordinary URL QR codes, a GS1 Digital
              Link encodes standardized Application Identifiers (<code>/01/</code> GTIN,{" "}
              <code>/10/</code> Lot, <code>/21/</code> Serial, <code>?17=</code> Expiration Date)
              so one symbol simultaneously rings up price at checkout, blocks expired batches, and
              launches consumer product pages on any smartphone camera.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-gray-400">
                    <th className="py-2.5 pr-4">Parameter</th>
                    <th className="py-2.5 pr-4">GS1 Retail POS Standard</th>
                    <th className="py-2.5">Why It Matters on Press</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-gray-300">
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Minimum X-Dimension</td>
                    <td className="py-2.5 pr-4 font-mono text-[#00D4FF]">0.396 mm (Nominal 0.495 mm)</td>
                    <td className="py-2.5">Smaller modules blur under flexo dot gain and fail POS checkout speed</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Quiet Zone Margin</td>
                    <td className="py-2.5 pr-4 font-mono text-[#00D4FF]">≥ 4 modules all sides</td>
                    <td className="py-2.5">Finder patterns require clean contrast separation from nearby artwork</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Error Correction</td>
                    <td className="py-2.5 pr-4 font-mono text-[#00D4FF]">Level M (15% Default)</td>
                    <td className="py-2.5">Balances compact module count with scuff/wrinkle recovery</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-4 font-bold text-white">Ink Separation</td>
                    <td className="py-2.5 pr-4 font-mono text-[#00D4FF]">100% K-Only (C0 M0 Y0 K100)</td>
                    <td className="py-2.5">Prevents 4-plate registration halos on micro square modules</td>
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
              <Link
                href="/blog/amazon-fnsku-barcode-requirements"
                className="bg-[#13131F] border border-white/5 hover:border-[#6C3AFF]/40 rounded-2xl p-4 transition-all group flex items-center justify-between gap-3 min-w-0"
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
            78+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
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
