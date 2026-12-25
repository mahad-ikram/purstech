import { NextRequest, NextResponse } from 'next/server';
import { PURSTECH_TOOL_CATALOG, searchDistilledVault } from '@/lib/distilled-vault';

const SERVER_VERSION = '1.4.2';
const MAX_BODY_BYTES = 65_536; // 64 KB hard request cap
const MAX_JSON_INPUT_BYTES = 32_768; // 32 KB cap for format_json
const MAX_JSON_OUTPUT_BYTES = 65_536; // 64 KB cap for formatted JSON
const MAX_JSON_DEPTH = 20;
const MAX_NUM_ABS = 1e15;
const TOOL_SLUG_RE = /^[a-z0-9-]{2,80}$/;
const ALLOWED_CATEGORIES = new Set([
  'all',
  'print',
  'pdf',
  'image',
  'dev',
  'seo',
  'finance',
  'text',
  'security',
  'ai',
]);
const ALLOWED_PACKAGING_STYLES = new Set(['rte', 'ste', 'autolock', 'mailer', 'rsc', 'pouch']);
const STOP_WORDS_2 = new Set([
  'an', 'as', 'at', 'be', 'by', 'do', 'go', 'if', 'in', 'is', 'it',
  'me', 'my', 'no', 'of', 'on', 'or', 'so', 'to', 'up', 'us', 'we',
]);
const IANA_TZ_RE = /^[A-Za-z][A-Za-z0-9_+-]{0,31}(?:\/[A-Za-z0-9_+-]{1,32}){0,2}$/;
const ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?([Zz]|([+-])(\d{2}):?(\d{2}))?)?$/;
const SUPPORTED_PROTOCOL_VERSIONS = new Set(['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']);

// Bounded static synonym map (Map prevents Object.prototype key collisions)
const TOOL_SYNONYMS = new Map<string, string[]>([
  ['dieline', ['packaging-dieline-generator', 'packaging', 'carton']],
  ['carton', ['packaging-dieline-generator', 'packaging', 'dieline']],
  ['box', ['packaging-dieline-generator', 'packaging', 'dieline']],
  ['mailer', ['packaging-dieline-generator', 'packaging']],
  ['pouch', ['packaging-dieline-generator', 'packaging']],
  ['bobst', ['packaging-dieline-generator', 'prepress']],
  ['cad', ['packaging-dieline-generator', 'dieline']],
  ['tac', ['prepress-qc-inspector', 'prepress', 'cmyk']],
  ['ink', ['prepress-qc-inspector', 'cmyk-pantone-converter', 'prepress']],
  ['overprint', ['prepress-qc-inspector', 'prepress']],
  ['flexo', ['prepress-qc-inspector', 'prepress']],
  ['plate', ['prepress-qc-inspector', 'prepress']],
  ['bleed', ['bleed-calculator', 'pdf-prepress-box-inspector', 'packaging-dieline-generator', 'print']],
  ['trimbox', ['pdf-prepress-box-inspector', 'bleed-calculator', 'print']],
  ['bleedbox', ['pdf-prepress-box-inspector', 'bleed-calculator', 'print']],
  ['mediabox', ['pdf-prepress-box-inspector', 'print']],
  ['cropbox', ['pdf-prepress-box-inspector', 'print']],
  ['artbox', ['pdf-prepress-box-inspector', 'print']],
  ['imposition', ['print-sheet-imposition-calculator', 'print']],
  ['sra3', ['print-sheet-imposition-calculator', 'print']],
  ['grain', ['print-sheet-imposition-calculator', 'print']],
  ['gripper', ['print-sheet-imposition-calculator', 'print']],
  ['scale', ['scale-calculator', 'print']],
  ['architectural', ['scale-calculator', 'print']],
  ['blueprint', ['scale-calculator', 'print']],
  ['ratio', ['scale-calculator', 'print']],
  ['plotter', ['scale-calculator', 'print']],
  ['pdfx', ['pdf-prepress-box-inspector', 'print']],
  ['iso15930', ['pdf-prepress-box-inspector', 'print']],
  ['b1', ['print-sheet-imposition-calculator', 'print']],
  ['b2', ['print-sheet-imposition-calculator', 'print']],
  ['sra2', ['print-sheet-imposition-calculator', 'print']],
  ['sra4', ['print-sheet-imposition-calculator', 'print']],
  ['pantone', ['cmyk-pantone-converter', 'cmyk']],
  ['pms', ['cmyk-pantone-converter', 'pantone']],
  ['cmyk', ['cmyk-pantone-converter', 'prepress-qc-inspector']],
  ['spot', ['cmyk-pantone-converter', 'pantone']],
  ['fnsku', ['amazon-barcode-generator', 'barcode']],
  ['upc', ['amazon-barcode-generator', 'barcode']],
  ['ean', ['amazon-barcode-generator', 'barcode']],
  ['isbn', ['amazon-barcode-generator', 'barcode']],
  ['itf', ['amazon-barcode-generator', 'barcode']],
  ['avery', ['amazon-barcode-generator', 'barcode']],
  ['barcode', ['amazon-barcode-generator', 'gs1-digital-link-qr-generator']],
  ['gs1', ['gs1-digital-link-qr-generator', 'qr']],
  ['gtin', ['gs1-digital-link-qr-generator', 'amazon-barcode-generator']],
  ['sunrise', ['gs1-digital-link-qr-generator']],
  ['fda', ['nutrition-label-generator', 'nutrition']],
  ['supplement', ['nutrition-label-generator', 'nutrition']],
  ['calories', ['nutrition-label-generator']],
  ['allergen', ['nutrition-label-generator']],
  ['watermark', ['synthid-remover', 'c2pa']],
  ['synthid', ['synthid-remover']],
  ['c2pa', ['synthid-remover']],
  ['exif', ['exif-viewer', 'metadata']],
  ['gps', ['exif-viewer', 'metadata']],
  ['metadata', ['exif-viewer', 'synthid-remover', 'meta-tag-generator']],
  ['compress', ['image-compressor', 'compress-image-to-kb', 'pdf-compressor']],
  ['shrink', ['compress-image-to-kb', 'image-compressor', 'pdf-compressor']],
  ['kb', ['compress-image-to-kb', 'image-compressor']],
  ['upscale', ['image-upscaler']],
  ['4x', ['image-upscaler']],
  ['colorize', ['image-colorizer']],
  ['bg', ['background-remover']],
  ['cutout', ['background-remover']],
  ['transparent', ['background-remover']],
  ['ocr', ['image-to-text', 'image-to-excel']],
  ['merge', ['pdf-merger']],
  ['combine', ['pdf-merger']],
  ['split', ['pdf-splitter']],
  ['sign', ['sign-pdf']],
  ['signature', ['sign-pdf']],
  ['reorder', ['organize-pdf']],
  ['docx', ['pdf-to-word', 'word-to-pdf']],
  ['cron', ['cron-generator']],
  ['jwt', ['jwt-decoder']],
  ['regex', ['regex-tester']],
  ['sha256', ['hash-generator']],
  ['md5', ['hash-generator']],
  ['adsense', ['adsense-checker']],
  ['lvc', ['adsense-checker']],
  ['serp', ['serp-preview']],
  ['og', ['open-graph-generator']],
  ['tz', ['time-zone-converter']],
  ['timezone', ['time-zone-converter']],
  ['est', ['time-zone-converter']],
  ['pst', ['time-zone-converter']],
  ['utc', ['time-zone-converter']],
  ['emi', ['loan-calculator', 'mortgage-calculator']],
  ['wifi', ['wifi-qr-generator']],
  ['tls', ['ssl-checker']],
  ['cert', ['ssl-checker']],
  ['passphrase', ['password-generator']],
]);

const EXECUTION_MODEL = {
  remoteMcpTools:
    '10 stateless, read-only JSON-RPC tools executed in-memory on https://www.purstech.com/api/mcp (text/number arguments only; never stored or logged).',
  browserLocalUtilities:
    '84+ free file-processing and interactive web utilities at https://www.purstech.com/tools/* that run 100% locally in your browser with zero file uploads.',
};

// Lightweight bounded per-IP sliding-window rate limiter (anti-spoofing edge header priority)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const MAX_RATE_LIMIT_BUCKETS = 2_000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function extractClientIp(req: NextRequest): string {
  // Prefer Vercel's trusted, non-client-spoofable edge headers first
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);

  const vercelFwd = req.headers.get('x-vercel-forwarded-for')?.trim();
  if (vercelFwd) {
    const parts = vercelFwd.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1].slice(0, 64);
  }

  const forwarded = req.headers.get('x-forwarded-for')?.trim();
  if (forwarded) {
    // Use rightmost edge-appended hop rather than attacker-prepended leftmost hop
    const parts = forwarded.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1].slice(0, 64);
  }

  return 'unknown';
}

function checkRateLimit(req: NextRequest): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const key = extractClientIp(req);

  const existing = rateBuckets.get(key);
  if (existing && now < existing.resetAt) {
    if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      return { allowed: false, remaining: 0, retryAfterSec };
    }
    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, RATE_LIMIT_MAX_REQUESTS - existing.count),
      retryAfterSec: 0,
    };
  }

  if (rateBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    for (const [bucketKey, bucket] of rateBuckets.entries()) {
      if (now >= bucket.resetAt) rateBuckets.delete(bucketKey);
      if (rateBuckets.size < MAX_RATE_LIMIT_BUCKETS) break;
    }
    if (rateBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
      const oldest = rateBuckets.keys().next().value;
      if (oldest !== undefined) rateBuckets.delete(oldest);
    }
  }

  rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, retryAfterSec: 0 };
}

function sanitizePromptArg(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function findUnexpectedArg(args: Record<string, unknown>, allowed: Set<string>): string | null {
  for (const key of Object.keys(args)) {
    if (!allowed.has(key)) return key;
  }
  return null;
}

function normalizeZero(n: number): number {
  return n === 0 ? 0 : n;
}

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder('utf-8', { fatal: false });

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Expose-Headers': 'MCP-Protocol-Version, X-RateLimit-Limit, X-RateLimit-Remaining, Retry-After',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

const GET_HEADERS = {
  ...CORS_HEADERS,
  'Cache-Control': 'public, max-age=300, s-maxage=300',
  Vary: 'Accept',
};

const POST_HEADERS = {
  ...CORS_HEADERS,
  'Cache-Control': 'no-store',
};

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const MCP_TOOLS = [
  {
    name: 'find_purstech_tool',
    description:
      'Search PursTech.com catalog of 84+ free, zero-upload, browser-local website utilities (across Print & Packaging, PDF, Image, Developer, SEO, Finance, Text, Security, and AI) by keyword, practitioner synonym (e.g., dieline, TAC, FNSKU, EXIF, C2PA), and optional category. Returns matching tool slugs and direct URLs. Follow up with get_purstech_tool_details for full tool specs, or use ask_purstech_guide for conceptual Q&A.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          description: 'Task or keywords describing the browser utility needed (1–500 chars; supports short terms like QR, AI, 3D, QC, IP, TAC, EXIF).',
        },
        category: {
          type: 'string',
          enum: ['all', 'print', 'pdf', 'image', 'dev', 'seo', 'finance', 'text', 'security', 'ai'],
          default: 'all',
          description: 'Optional category filter (default: all).',
        },
        limit: {
          type: 'number',
          minimum: 1,
          maximum: 10,
          default: 5,
          description: 'Maximum number of matching tools to return (1–10, default: 5).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_purstech_tool_details',
    description:
      'Retrieve full structured details (canonical URL, category hub, remote-MCP vs. browser-local privacy guarantee, description, resource URI, and related tools) for a specific PursTech website utility by its slug (e.g., packaging-dieline-generator, cmyk-pantone-converter, json-formatter). Use after find_purstech_tool.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        slug: {
          type: 'string',
          minLength: 2,
          maxLength: 80,
          pattern: '^[a-z0-9-]{2,80}$',
          description: 'Exact PursTech tool URL slug (e.g., packaging-dieline-generator).',
        },
      },
      required: ['slug'],
    },
  },
  {
    name: 'ask_purstech_guide',
    description:
      'Answer conceptual technical questions using PursTech verified guides (SynthID/C2PA watermarks, Google AdSense Low Value Content fixes, prepress TAC ink limits, GS1 Sunrise 2027, ONNX browser AI, photo restoration). Use find_purstech_tool instead when searching for a specific utility.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        question: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          description: 'Conceptual technical question to answer from PursTech guides (1–500 chars).',
        },
      },
      required: ['question'],
    },
  },
  {
    name: 'calculate_packaging_specs',
    description:
      'Compute preliminary folding-carton, corrugated box, or stand-up pouch outer dimensions, estimated flat blank/web size, Bobst creasing matrix width, and B1/SRA3 press-sheet yield in mm (includes formula assumptions; verify against converter KLD/dieline before tooling).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        length_mm: { type: 'number', minimum: 15, maximum: 1500, description: 'Internal length L (or pouch width) in mm.' },
        width_mm: { type: 'number', minimum: 15, maximum: 1500, description: 'Internal width W (or pouch gusset) in mm.' },
        depth_mm: { type: 'number', minimum: 15, maximum: 1500, description: 'Internal depth/height H in mm.' },
        caliper_mm: { type: 'number', minimum: 0.15, maximum: 6.0, default: 0.4, description: 'Board/film caliper in mm (default: 0.40).' },
        style: {
          type: 'string',
          enum: ['rte', 'ste', 'autolock', 'mailer', 'rsc', 'pouch'],
          default: 'rte',
          description: 'Carton, box, or pouch style (default: rte).',
        },
      },
      required: ['length_mm', 'width_mm', 'depth_mm'],
    },
  },
  {
    name: 'convert_cmyk_to_rgb_hex',
    description:
      'Convert CMYK ink percentages (0–100) to approximate uncalibrated screen sRGB/HEX (non-ICC, not for press proofing) while checking Total Area Coverage (TAC) offset press limits (300% coated / 240% uncoated).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        c: { type: 'number', minimum: 0, maximum: 100, description: 'Cyan percentage (0–100).' },
        m: { type: 'number', minimum: 0, maximum: 100, description: 'Magenta percentage (0–100).' },
        y: { type: 'number', minimum: 0, maximum: 100, description: 'Yellow percentage (0–100).' },
        k: { type: 'number', minimum: 0, maximum: 100, description: 'Key/Black percentage (0–100).' },
      },
      required: ['c', 'm', 'y', 'k'],
    },
  },
  {
    name: 'calculate_print_bleed',
    description:
      'Calculate PDF BleedBox, TrimBox, SafeBox dimensions in mm, PostScript points (pt), and raster pixel resolution at target DPI (default: 300 DPI).',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        trim_width_mm: { type: 'number', minimum: 10, maximum: 5000, description: 'Finished trim width in mm.' },
        trim_height_mm: { type: 'number', minimum: 10, maximum: 5000, description: 'Finished trim height in mm.' },
        bleed_mm: { type: 'number', minimum: 0, maximum: 100, default: 3, description: 'Bleed per side in mm (default: 3).' },
        safe_margin_mm: { type: 'number', minimum: 0, maximum: 50, default: 3, description: 'Inner safe margin per side in mm (default: 3).' },
        dpi: { type: 'number', minimum: 72, maximum: 1200, default: 300, description: 'Target print resolution in DPI (default: 300).' },
      },
      required: ['trim_width_mm', 'trim_height_mm'],
    },
  },
  {
    name: 'calculate_percentage',
    description:
      'Deterministic percentage calculator supporting percent_of, percent_change, and percent_off calculations.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        mode: {
          type: 'string',
          enum: ['percent_of', 'percent_change', 'percent_off'],
          description: 'Calculation mode.',
        },
        a: {
          type: 'number',
          minimum: -1e15,
          maximum: 1e15,
          description: 'First number (percentage, original value, or price).',
        },
        b: {
          type: 'number',
          minimum: -1e15,
          maximum: 1e15,
          description: 'Second number (base value, new value, or discount %).',
        },
      },
      required: ['mode', 'a', 'b'],
    },
  },
  {
    name: 'format_json',
    description:
      'Validate and pretty-print or minify a JSON string (up to 32 KB, max nesting depth 20). Processed statelessly in-memory on /api/mcp.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        json: {
          type: 'string',
          minLength: 1,
          maxLength: 32768,
          description: 'Raw JSON string to validate and format.',
        },
        indent: {
          type: 'number',
          enum: [0, 2, 4],
          default: 2,
          description: 'Indentation spaces: 0 (minify), 2 (default), or 4.',
        },
      },
      required: ['json'],
    },
  },
  {
    name: 'convert_timezone',
    description:
      'Convert an ISO-8601 timestamp into any valid IANA timezone (e.g., America/New_York, Asia/Karachi, UTC, Etc/GMT+5). Inputs without an explicit timezone offset are interpreted as UTC and flagged in the output.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        isoDate: {
          type: 'string',
          minLength: 10,
          maxLength: 64,
          description: 'ISO-8601 timestamp (e.g., 2026-12-13T15:00:00Z or 2026-12-13T15:00:00+05:00).',
        },
        targetTimeZone: {
          type: 'string',
          minLength: 2,
          maxLength: 64,
          description: 'Target IANA timezone (e.g., America/Los_Angeles).',
        },
      },
      required: ['isoDate', 'targetTimeZone'],
    },
  },
  {
    name: 'parse_cron',
    description:
      'Validate and explain a standard 5-field Unix/Vixie cron expression (Linux/GitHub Actions/Vercel, UTC) or macro (@hourly, @daily, @weekly, @monthly, @yearly) in plain English, including DOM/DOW OR semantics.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        expression: {
          type: 'string',
          minLength: 1,
          maxLength: 64,
          description: '5-field Unix/Vixie cron expression or macro (max 64 chars).',
        },
      },
      required: ['expression'],
    },
  },
];

const TOOL_ALLOWED_ARGS = new Map<string, Set<string>>(
  MCP_TOOLS.map((t) => [t.name, new Set(Object.keys(t.inputSchema.properties))])
);

async function readBoundedBody(
  req: NextRequest,
  maxBytes: number
): Promise<{ text: string; tooLarge: false } | { text: ''; tooLarge: true }> {
  const cl = req.headers.get('content-length');
  if (cl !== null) {
    const trimmedCl = cl.trim();
    if (!/^\d{1,10}$/.test(trimmedCl)) {
      return { text: '', tooLarge: true };
    }
    const parsedLen = Number(trimmedCl);
    if (!Number.isSafeInteger(parsedLen) || parsedLen > maxBytes) {
      return { text: '', tooLarge: true };
    }
  }
  if (!req.body) {
    return { text: '', tooLarge: false };
  }
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          return { text: '', tooLarge: true };
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: DECODER.decode(merged), tooLarge: false };
}

function isValidRpcId(raw: unknown): boolean {
  if (raw === undefined || raw === null) return true;
  if (typeof raw === 'string') return raw.length <= 128;
  if (typeof raw === 'number') return Number.isFinite(raw);
  return false;
}

function sanitizeRpcId(raw: unknown): string | number | null {
  if (typeof raw === 'string' && raw.length <= 128) return raw;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  return null;
}

function toolResult(
  id: string | number | null,
  text: string,
  isError = false,
  extraHeaders: Record<string, string> = {}
) {
  return NextResponse.json(
    {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text }],
        ...(isError ? { isError: true } : {}),
      },
    },
    { headers: { ...POST_HEADERS, ...extraHeaders } }
  );
}

function exceedsJsonNestingLimit(raw: string, maxDepth: number): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === 92) { // \
        escaped = true;
      } else if (ch === 34) { // "
        inString = false;
      }
      continue;
    }
    if (ch === 34) { // "
      inString = true;
    } else if (ch === 123 || ch === 91) { // { or [
      depth += 1;
      if (depth > maxDepth) return true;
    } else if (ch === 125 || ch === 93) { // } or ]
      if (depth > 0) depth -= 1;
    }
  }
  return false;
}

function getMaxJsonDepth(val: unknown, depth = 0): number {
  if (depth > MAX_JSON_DEPTH) return depth;
  if (val === null || typeof val !== 'object') return depth;
  let max = depth;
  const children = Array.isArray(val) ? val : Object.values(val as Record<string, unknown>);
  for (const child of children) {
    const d = getMaxJsonDepth(child, depth + 1);
    if (d > max) max = d;
    if (max > MAX_JSON_DEPTH) return max;
  }
  return max;
}

function parseStrictIsoDate(isoDate: string): { date: Date; assumedUtc: boolean } | null {
  const m = ISO_DATE_RE.exec(isoDate);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = m[4] !== undefined ? Number(m[4]) : 0;
  const minute = m[5] !== undefined ? Number(m[5]) : 0;
  const second = m[6] !== undefined ? Number(m[6]) : 0;
  const tzPart = m[7];
  const tzSign = m[8];
  const tzHourStr = m[9];
  const tzMinStr = m[10];

  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;

  if (tzHourStr !== undefined && tzMinStr !== undefined) {
    const offH = Number(tzHourStr);
    const offM = Number(tzMinStr);
    if (offM > 59 || offH > 14 || (offH === 14 && offM > 0)) return null;
    if (tzSign === '-' && (offH > 12 || (offH === 12 && offM > 0))) return null;
  }

  const checkCal = new Date(0);
  checkCal.setUTCFullYear(year, month - 1, day);
  if (
    checkCal.getUTCFullYear() !== year ||
    checkCal.getUTCMonth() !== month - 1 ||
    checkCal.getUTCDate() !== day
  ) {
    return null;
  }

  let normalized: string;
  const assumedUtc = !tzPart;
  if (tzPart) {
    const base = isoDate.slice(0, isoDate.length - tzPart.length).replace(' ', 'T');
    const normTz =
      tzPart === 'z' || tzPart === 'Z'
        ? 'Z'
        : `${tzSign}${tzHourStr}:${tzMinStr}`;
    normalized = `${base}${normTz}`;
  } else if (m[4] !== undefined) {
    normalized = `${isoDate.replace(' ', 'T')}Z`;
  } else {
    normalized = `${m[1]}-${m[2]}-${m[3]}T00:00:00Z`;
  }

  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return null;
  return { date: dt, assumedUtc };
}

function validateCronField(field: string, min: number, max: number): boolean {
  if (!field || field.length > 32) return false;
  const parts = field.split(',');
  if (parts.length > 16) return false;
  for (const part of parts) {
    const slashParts = part.split('/');
    if (slashParts.length > 2) return false;
    const [base, stepStr] = slashParts;
    if (stepStr !== undefined) {
      if (!/^\d{1,2}$/.test(stepStr)) return false;
      const step = Number(stepStr);
      if (!Number.isInteger(step) || step <= 0 || step > max) return false;
    }
    if (base === '*') continue;
    const rangeParts = base.split('-');
    if (rangeParts.length === 1) {
      if (!/^\d{1,2}$/.test(rangeParts[0])) return false;
      const n = Number(rangeParts[0]);
      if (n < min || n > max) return false;
    } else if (rangeParts.length === 2) {
      if (!/^\d{1,2}$/.test(rangeParts[0]) || !/^\d{1,2}$/.test(rangeParts[1])) return false;
      const start = Number(rangeParts[0]);
      const end = Number(rangeParts[1]);
      if (start < min || end > max || start > end) return false;
    } else {
      return false;
    }
  }
  return true;
}

const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTH_NAMES = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function describeCronField(field: string, unit: string, names?: string[]): string {
  if (field === '*') return `every ${unit}`;
  if (/^\*\/\d{1,2}$/.test(field)) {
    const step = Number(field.slice(2));
    return step === 1 ? `every ${unit}` : `every ${step} ${unit}s`;
  }
  if (/^\d{1,2}$/.test(field)) {
    const n = Number(field);
    return names && names[n] ? `on ${names[n]}` : `at ${unit} ${n}`;
  }
  if (/^\d{1,2}-\d{1,2}$/.test(field)) {
    const [a, b] = field.split('-').map(Number);
    const left = names && names[a] ? names[a] : String(a);
    const right = names && names[b] ? names[b] : String(b);
    return `${unit} ${left} through ${right}`;
  }
  return `matching ${field}`;
}

const CRON_MACROS = new Map<string, { expr: string; desc: string }>([
  ['@hourly', { expr: '0 * * * *', desc: 'At minute 0 of every hour (UTC).' }],
  ['@daily', { expr: '0 0 * * *', desc: 'Every day at 00:00 UTC.' }],
  ['@weekly', { expr: '0 0 * * 0', desc: 'Every Sunday at 00:00 UTC.' }],
  ['@monthly', { expr: '0 0 1 * *', desc: 'On day 1 of every month at 00:00 UTC.' }],
  ['@yearly', { expr: '0 0 1 1 *', desc: 'On January 1 at 00:00 UTC.' }],
]);

const MCP_RESOURCES = [
  {
    uri: 'purstech://catalog/tools',
    name: 'PursTech Full Website Tool Catalog (84+ Browser-Local Utilities)',
    description: 'Structured JSON index of all free, zero-upload browser utilities on PursTech.com.',
    mimeType: 'application/json',
  },
  {
    uri: 'purstech://catalog/print-packaging',
    name: 'PursTech Print & Packaging Studios',
    description: 'Focused JSON catalog of CAD dieline, Pantone/CMYK, Amazon/GS1 barcode, nutrition, and prepress QC studios.',
    mimeType: 'application/json',
  },
  {
    uri: 'purstech://specs/mcp-server-card',
    name: 'PursTech MCP Server Card (SEP-2127)',
    description: 'Machine-readable server capabilities, transport endpoint, execution model, and 10 callable remote MCP tools.',
    mimeType: 'application/json',
  },
];

const MCP_RESOURCE_TEMPLATES = [
  {
    uriTemplate: 'purstech://tools/{slug}',
    name: 'PursTech Tool Specification by Slug',
    description: 'Structured JSON details (name, URL, category, remote-MCP vs. browser-local privacy guarantee, related tools) for any PursTech utility slug.',
    mimeType: 'application/json',
  },
];

const MCP_PROMPTS = [
  {
    name: 'packaging_prepress_checklist',
    description: 'Generate a shop-floor prepress & structural dieline QC checklist for a print packaging job.',
    arguments: [
      { name: 'box_style', description: 'Carton style (e.g., RTE, mailer, RSC, pouch)', required: false },
      { name: 'stock', description: 'Board or flute stock (e.g., 350gsm SBS, E-flute)', required: false },
    ],
  },
  {
    name: 'find_privacy_tool',
    description: 'Recommend the best zero-upload client-side browser tool on PursTech.com for a user task.',
    arguments: [
      { name: 'task', description: 'What the user wants to accomplish', required: true },
    ],
  },
];

function buildToolDetailsPayload(slug: string) {
  const tool = PURSTECH_TOOL_CATALOG.find((t) => t.slug === slug);
  if (!tool) return null;
  const related = PURSTECH_TOOL_CATALOG.filter((t) => t.category === tool.category && t.slug !== tool.slug)
    .slice(0, 3)
    .map((t) => ({
      name: t.name,
      slug: t.slug,
      url: `https://www.purstech.com/tools/${t.slug}`,
    }));
  return {
    name: tool.name,
    slug: tool.slug,
    url: `https://www.purstech.com/tools/${tool.slug}`,
    category: tool.category,
    categoryUrl: `https://www.purstech.com/categories/${tool.category}`,
    description: tool.description,
    pricing: 'Free ($0)',
    execution: '100% browser-local client-side processing; zero file uploads; no sign-up or API key required.',
    mcpScope:
      'Catalog discovery & metadata lookup run via remote MCP (/api/mcp); actual file/utility execution runs locally in your browser at the canonical URL above.',
    relatedTools: related,
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function DELETE(req: NextRequest) {
  const rl = checkRateLimit(req);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: `Rate limit exceeded (${RATE_LIMIT_MAX_REQUESTS} req/min). Retry later.` },
      },
      {
        status: 429,
        headers: {
          ...POST_HEADERS,
          'X-RateLimit-Limit': String(RATE_LIMIT_MAX_REQUESTS),
          'X-RateLimit-Remaining': '0',
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }
  // Stateless MCP Streamable HTTP session termination
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...POST_HEADERS,
      'X-RateLimit-Limit': String(RATE_LIMIT_MAX_REQUESTS),
      'X-RateLimit-Remaining': String(rl.remaining),
    },
  });
}

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(req);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: `Rate limit exceeded (${RATE_LIMIT_MAX_REQUESTS} req/min). Retry later.` },
      },
      {
        status: 429,
        headers: {
          ...POST_HEADERS,
          'X-RateLimit-Limit': String(RATE_LIMIT_MAX_REQUESTS),
          'X-RateLimit-Remaining': '0',
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }

  // MCP Streamable HTTP spec: return 405 when client explicitly requests an SSE stream only
  const accept = (req.headers.get('accept') || '').toLowerCase();
  if (
    accept.includes('text/event-stream') &&
    !accept.includes('application/json') &&
    !accept.includes('*/*')
  ) {
    return new NextResponse(null, {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: 'GET, HEAD, POST, DELETE, OPTIONS', Vary: 'Accept', 'Cache-Control': 'no-store' },
    });
  }

  return NextResponse.json(
    {
      name: 'purstech-mcp-server',
      version: SERVER_VERSION,
      protocol: 'Model Context Protocol (JSON-RPC 2.0)',
      supportedProtocolVersions: Array.from(SUPPORTED_PROTOCOL_VERSIONS),
      website: 'https://www.purstech.com',
      serverCard: 'https://www.purstech.com/.well-known/mcp/server-card.json',
      ardManifest: 'https://www.purstech.com/.well-known/ard.json',
      llmsTxt: 'https://www.purstech.com/llms.txt',
      executionModel: EXECUTION_MODEL,
      remoteToolCount: MCP_TOOLS.length,
      browserCatalogCount: PURSTECH_TOOL_CATALOG.length,
      tools: MCP_TOOLS.map((t) => t.name),
      resources: MCP_RESOURCES.map((r) => r.uri),
      resourceTemplates: MCP_RESOURCE_TEMPLATES.map((t) => t.uriTemplate),
      prompts: MCP_PROMPTS.map((p) => p.name),
    },
    { headers: GET_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req);
  const rateHeaders: Record<string, string> = {
    'X-RateLimit-Limit': String(RATE_LIMIT_MAX_REQUESTS),
    'X-RateLimit-Remaining': String(rl.remaining),
  };

  if (!rl.allowed) {
    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32000, message: `Rate limit exceeded (${RATE_LIMIT_MAX_REQUESTS} req/min). Retry later.` },
      },
      {
        status: 429,
        headers: {
          ...POST_HEADERS,
          ...rateHeaders,
          'Retry-After': String(rl.retryAfterSec),
        },
      }
    );
  }

  const rawProtoHeader = req.headers.get('mcp-protocol-version');
  if (rawProtoHeader !== null) {
    const protoHeader = rawProtoHeader.trim();
    if (!SUPPORTED_PROTOCOL_VERSIONS.has(protoHeader)) {
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id: null,
          error: {
            code: -32600,
            message: `Unsupported MCP-Protocol-Version header. Supported: ${Array.from(SUPPORTED_PROTOCOL_VERSIONS).join(', ')}`,
          },
        },
        { status: 400, headers: { ...POST_HEADERS, ...rateHeaders } }
      );
    }
  }
  const toolExtraHeaders: Record<string, string> = {
    ...rateHeaders,
    ...(rawProtoHeader !== null ? { 'MCP-Protocol-Version': rawProtoHeader.trim() } : {}),
  };
  const respHeaders: Record<string, string> = {
    ...POST_HEADERS,
    ...toolExtraHeaders,
  };

  try {
    const contentType = req.headers.get('content-type');
    if (contentType) {
      const mediaType = contentType.split(';')[0].trim().toLowerCase();
      if (mediaType !== 'application/json') {
        return NextResponse.json(
          { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Content-Type must be application/json' } },
          { status: 415, headers: respHeaders }
        );
      }
    }

    const bounded = await readBoundedBody(req, MAX_BODY_BYTES);
    if (bounded.tooLarge) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Payload too large (64 KB max)' } },
        { status: 413, headers: respHeaders }
      );
    }

    if (exceedsJsonNestingLimit(bounded.text, MAX_JSON_DEPTH + 4)) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'JSON-RPC request nesting depth exceeded' } },
        { status: 400, headers: respHeaders }
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(bounded.text);
    } catch {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON-RPC request' } },
        { status: 400, headers: respHeaders }
      );
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } },
        { status: 400, headers: respHeaders }
      );
    }

    const body = parsed as Record<string, unknown>;
    if (!isValidRpcId(body.id)) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } },
        { status: 400, headers: respHeaders }
      );
    }
    if (body.jsonrpc !== '2.0') {
      return NextResponse.json(
        { jsonrpc: '2.0', id: sanitizeRpcId(body.id), error: { code: -32600, message: 'Invalid JSON-RPC version' } },
        { status: 400, headers: respHeaders }
      );
    }

    const id = sanitizeRpcId(body.id);
    if (typeof body.method !== 'string' || !body.method.trim() || body.method.length > 64) {
      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request: method must be a non-empty string' } },
        { status: 400, headers: respHeaders }
      );
    }
    const method = body.method;

    if (
      body.params !== undefined &&
      (body.params === null || typeof body.params !== 'object' || Array.isArray(body.params))
    ) {
      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: expected JSON object' } },
        { status: 400, headers: respHeaders }
      );
    }
    const params = (body.params ?? {}) as Record<string, unknown>;

    // MCP notifications (no id) require 202 Accepted with no body
    if (method.startsWith('notifications/') && body.id === undefined) {
      return new NextResponse(null, { status: 202, headers: respHeaders });
    }

    if (method === 'ping') {
      return NextResponse.json({ jsonrpc: '2.0', id, result: {} }, { headers: respHeaders });
    }

    if (method === 'initialize') {
      const reqVer = typeof params.protocolVersion === 'string' ? params.protocolVersion.trim() : '';
      const negotiatedVersion = SUPPORTED_PROTOCOL_VERSIONS.has(reqVer) ? reqVer : '2025-06-18';
      return NextResponse.json(
        {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: negotiatedVersion,
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
              prompts: { listChanged: false },
            },
            serverInfo: { name: 'purstech-mcp-server', version: SERVER_VERSION },
          },
        },
        { headers: { ...respHeaders, 'MCP-Protocol-Version': negotiatedVersion } }
      );
    }

    if (method === 'tools/list') {
      return NextResponse.json(
        { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } },
        { headers: respHeaders }
      );
    }

    if (method === 'resources/list') {
      return NextResponse.json(
        { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } },
        { headers: respHeaders }
      );
    }

    if (method === 'resources/templates/list') {
      return NextResponse.json(
        { jsonrpc: '2.0', id, result: { resourceTemplates: MCP_RESOURCE_TEMPLATES } },
        { headers: respHeaders }
      );
    }

    if (method === 'resources/read') {
      if (typeof params.uri !== 'string' || params.uri.length > 128) {
        return NextResponse.json(
          { jsonrpc: '2.0', id, error: { code: -32002, message: 'Resource not found' } },
          { headers: respHeaders }
        );
      }
      const uri = params.uri.trim();
      if (uri === 'purstech://catalog/tools') {
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify({
                    website: 'https://www.purstech.com',
                    executionModel: EXECUTION_MODEL,
                    total: PURSTECH_TOOL_CATALOG.length,
                    tools: PURSTECH_TOOL_CATALOG.map((t) => ({
                      name: t.name,
                      slug: t.slug,
                      category: t.category,
                      url: `https://www.purstech.com/tools/${t.slug}`,
                      description: t.description,
                    })),
                  }),
                },
              ],
            },
          },
          { headers: respHeaders }
        );
      }
      if (uri === 'purstech://catalog/print-packaging') {
        const printTools = PURSTECH_TOOL_CATALOG.filter(
          (t) =>
            t.category.toLowerCase().includes('print') ||
            /dieline|pantone|barcode|prepress|nutrition|gs1/i.test(t.slug)
        );
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify({
                    categoryUrl: 'https://www.purstech.com/categories/print',
                    total: printTools.length,
                    tools: printTools.map((t) => ({
                      name: t.name,
                      slug: t.slug,
                      url: `https://www.purstech.com/tools/${t.slug}`,
                      description: t.description,
                    })),
                  }),
                },
              ],
            },
          },
          { headers: respHeaders }
        );
      }
      if (uri === 'purstech://specs/mcp-server-card') {
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: 'application/json',
                  text: JSON.stringify({
                    serverInfo: {
                      name: 'purstech-mcp-server',
                      version: SERVER_VERSION,
                      websiteUrl: 'https://www.purstech.com',
                    },
                    protocolVersion: '2025-06-18',
                    supportedProtocolVersions: Array.from(SUPPORTED_PROTOCOL_VERSIONS),
                    transport: { type: 'streamable-http', endpoint: 'https://www.purstech.com/api/mcp' },
                    authentication: { required: false, schemes: [] },
                    executionModel: EXECUTION_MODEL,
                    tools: MCP_TOOLS.map((t) => t.name),
                    resources: MCP_RESOURCES.map((r) => r.uri),
                    resourceTemplates: MCP_RESOURCE_TEMPLATES.map((t) => t.uriTemplate),
                    prompts: MCP_PROMPTS.map((p) => p.name),
                  }),
                },
              ],
            },
          },
          { headers: respHeaders }
        );
      }
      if (uri.startsWith('purstech://tools/')) {
        const slug = uri.slice('purstech://tools/'.length).toLowerCase();
        if (TOOL_SLUG_RE.test(slug)) {
          const details = buildToolDetailsPayload(slug);
          if (details) {
            return NextResponse.json(
              {
                jsonrpc: '2.0',
                id,
                result: {
                  contents: [
                    {
                      uri: `purstech://tools/${slug}`,
                      mimeType: 'application/json',
                      text: JSON.stringify(details),
                    },
                  ],
                },
              },
              { headers: respHeaders }
            );
          }
        }
      }
      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32002, message: 'Resource not found' } },
        { headers: respHeaders }
      );
    }

    if (method === 'prompts/list') {
      return NextResponse.json(
        { jsonrpc: '2.0', id, result: { prompts: MCP_PROMPTS } },
        { headers: respHeaders }
      );
    }

    if (method === 'prompts/get') {
      if (typeof params.name !== 'string' || params.name.length > 64) {
        return NextResponse.json(
          { jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown prompt' } },
          { headers: respHeaders }
        );
      }
      const promptName = params.name.trim();
      if (
        params.arguments !== undefined &&
        (params.arguments === null || typeof params.arguments !== 'object' || Array.isArray(params.arguments))
      ) {
        return NextResponse.json(
          { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: arguments must be a JSON object' } },
          { headers: respHeaders }
        );
      }
      const pArgs = (params.arguments ?? {}) as Record<string, unknown>;
      if (promptName === 'packaging_prepress_checklist') {
        const badPromptKey = findUnexpectedArg(pArgs, new Set(['box_style', 'stock']));
        if (badPromptKey !== null) {
          const safeKey = badPromptKey.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 48);
          return NextResponse.json(
            { jsonrpc: '2.0', id, error: { code: -32602, message: `Unexpected prompt argument: ${safeKey}` } },
            { headers: respHeaders }
          );
        }
        if (
          (pArgs.box_style !== undefined && typeof pArgs.box_style !== 'string') ||
          (pArgs.stock !== undefined && typeof pArgs.stock !== 'string')
        ) {
          return NextResponse.json(
            { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid prompt arguments: box_style and stock must be strings' } },
            { headers: respHeaders }
          );
        }
        const boxStyle = sanitizePromptArg(pArgs.box_style, 64, 'folding carton (RTE)');
        const stock = sanitizePromptArg(pArgs.stock, 64, '350gsm SBS board');
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              description: 'Shop-floor prepress & structural dieline checklist',
              messages: [
                {
                  role: 'user',
                  content: {
                    type: 'text',
                    text:
                      `Review a ${boxStyle} job on ${stock} before platemaking:\n` +
                      `1. Structural Dieline & Bobst Matrix: verify cut/crease layers, grain direction, and 3D fold at https://www.purstech.com/tools/packaging-dieline-generator\n` +
                      `2. Spot & Process Color: verify D50 CIELAB Pantone ΔE and CMYK builds at https://www.purstech.com/tools/cmyk-pantone-converter\n` +
                      `3. Bleed, PDF Boxes & Imposition: compute bleed at https://www.purstech.com/tools/bleed-calculator, audit PDF TrimBox/BleedBox at https://www.purstech.com/tools/pdf-prepress-box-inspector, and verify B1/SRA3 yield & grain at https://www.purstech.com/tools/print-sheet-imposition-calculator\n` +
                      `4. Ink Limits & Registration: inspect TAC (<=300% coated / <=240% uncoated) at https://www.purstech.com/tools/prepress-qc-inspector\n` +
                      `5. Barcodes: verify 100% scale physical mm FNSKU/UPC/GS1 2D quiet zones at https://www.purstech.com/tools/amazon-barcode-generator`,
                  },
                },
              ],
            },
          },
          { headers: respHeaders }
        );
      }
      if (promptName === 'find_privacy_tool') {
        const badPromptKey = findUnexpectedArg(pArgs, new Set(['task']));
        if (badPromptKey !== null) {
          const safeKey = badPromptKey.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 48);
          return NextResponse.json(
            { jsonrpc: '2.0', id, error: { code: -32602, message: `Unexpected prompt argument: ${safeKey}` } },
            { headers: respHeaders }
          );
        }
        if (pArgs.task !== undefined && typeof pArgs.task !== 'string') {
          return NextResponse.json(
            { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid prompt argument: task must be a string' } },
            { headers: respHeaders }
          );
        }
        const task = sanitizePromptArg(pArgs.task, 200, '');
        if (!task) {
          return NextResponse.json(
            { jsonrpc: '2.0', id, error: { code: -32602, message: 'Missing required prompt argument: task' } },
            { headers: respHeaders }
          );
        }
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              description: 'Match user task to a zero-upload PursTech browser utility',
              messages: [
                {
                  role: 'user',
                  content: {
                    type: 'text',
                    text: `Use find_purstech_tool to recommend the best free, zero-upload, 100% browser-local tool on https://www.purstech.com for: ${task}`,
                  },
                },
              ],
            },
          },
          { headers: respHeaders }
        );
      }
      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown prompt' } },
        { headers: respHeaders }
      );
    }

    if (method === 'tools/call') {
      if (typeof params.name !== 'string' || params.name.length > 64) {
        return NextResponse.json(
          { jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown tool' } },
          { headers: respHeaders }
        );
      }
      const toolName = params.name;
      const allowedSet = TOOL_ALLOWED_ARGS.get(toolName);
      if (!allowedSet) {
        return NextResponse.json(
          { jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown tool' } },
          { headers: respHeaders }
        );
      }

      if (
        params.arguments !== undefined &&
        (params.arguments === null || typeof params.arguments !== 'object' || Array.isArray(params.arguments))
      ) {
        return NextResponse.json(
          { jsonrpc: '2.0', id, error: { code: -32602, message: 'Invalid params: arguments must be a JSON object' } },
          { headers: respHeaders }
        );
      }
      const args = (params.arguments ?? {}) as Record<string, unknown>;

      // Enforce additionalProperties: false at runtime
      const unexpectedKey = findUnexpectedArg(args, allowedSet);
      if (unexpectedKey !== null) {
        const safeKey = unexpectedKey.replace(/[\x00-\x1f\x7f]+/g, ' ').trim().slice(0, 48);
        return toolResult(
          id,
          `Unexpected parameter "${safeKey}" for tool ${toolName}.`,
          true,
          toolExtraHeaders
        );
      }

      if (toolName === 'find_purstech_tool') {
        if (typeof args.query !== 'string' || !args.query.trim()) {
          return toolResult(id, 'Missing required non-empty string parameter: query.', true, toolExtraHeaders);
        }
        if (args.query.length > 500) {
          return toolResult(id, 'Invalid query: maximum length is 500 characters.', true, toolExtraHeaders);
        }
        let rawCat = 'all';
        if (args.category !== undefined) {
          if (typeof args.category !== 'string') {
            return toolResult(
              id,
              'Invalid category: use all, print, pdf, image, dev, seo, finance, text, security, or ai.',
              true, toolExtraHeaders
            );
          }
          rawCat = args.category.trim().toLowerCase();
          if (!ALLOWED_CATEGORIES.has(rawCat)) {
            return toolResult(
              id,
              'Invalid category: use all, print, pdf, image, dev, seo, finance, text, security, or ai.',
              true, toolExtraHeaders
            );
          }
        }
        let limit = 5;
        if (args.limit !== undefined) {
          if (typeof args.limit !== 'number' || !Number.isInteger(args.limit) || args.limit < 1 || args.limit > 10) {
            return toolResult(id, 'Invalid limit: must be an integer between 1 and 10.', true, toolExtraHeaders);
          }
          limit = args.limit;
        }
        const q = args.query.toLowerCase().trim();
        const rawTokens = q
          .replace(/[^a-z0-9\s-]/g, ' ')
          .split(/\s+/)
          .filter(Boolean);
        const tokenSet = new Set<string>();
        for (const tok of rawTokens) {
          if (tok.length >= 2 && !STOP_WORDS_2.has(tok)) tokenSet.add(tok);
          if (tok.includes('-')) {
            for (const sub of tok.split('-')) {
              if (sub.length >= 2 && !STOP_WORDS_2.has(sub)) tokenSet.add(sub);
            }
          }
          if (tokenSet.size >= 20) break;
        }
        const words = Array.from(tokenSet).slice(0, 20);

        const synonymTerms = new Set<string>();
        for (const w of words) {
          const mapped = TOOL_SYNONYMS.get(w);
          if (mapped) {
            for (const term of mapped) {
              if (!words.includes(term)) synonymTerms.add(term);
              if (synonymTerms.size >= 24) break;
            }
          }
          if (synonymTerms.size >= 24) break;
        }
        const expanded = Array.from(synonymTerms);

        const pool =
          rawCat === 'all'
            ? PURSTECH_TOOL_CATALOG
            : PURSTECH_TOOL_CATALOG.filter((t) => t.category.toLowerCase() === rawCat);

        const matches =
          words.length === 0 && rawCat !== 'all'
            ? pool.slice(0, limit).map((tool) => ({ tool, score: 1 }))
            : pool
                .map((t) => {
                  const hay = `${t.name} ${t.description} ${t.category} ${t.slug}`.toLowerCase();
                  const slugLower = t.slug.toLowerCase();
                  const nameLower = t.name.toLowerCase();
                  const directScore = words.reduce((acc, w) => {
                    if (slugLower === w || slugLower.includes(w)) return acc + 5;
                    if (nameLower.includes(w)) return acc + 3;
                    if (t.category.toLowerCase() === w) return acc + 2;
                    return acc + (hay.includes(w) ? 1 : 0);
                  }, 0);
                  const synScore = expanded.reduce((acc, s) => {
                    if (slugLower === s) return acc + 4;
                    if (slugLower.includes(s)) return acc + 2;
                    return acc + (hay.includes(s) ? 1 : 0);
                  }, 0);
                  return { tool: t, score: directScore + synScore };
                })
                .filter((x) => x.score > 0)
                .sort((a, b) => b.score - a.score)
                .slice(0, limit);

        const textOut =
          matches.length > 0
            ? matches
                .map(
                  (m) =>
                    `- **${m.tool.name}** [slug: \`${m.tool.slug}\`, category: ${m.tool.category}]: https://www.purstech.com/tools/${m.tool.slug} — ${m.tool.description}`
                )
                .join('\n') +
              '\n\nNote: These are browser-local utilities on PursTech.com (zero file uploads). Call get_purstech_tool_details with any slug above for full execution/privacy specs and related utilities.'
            : rawCat !== 'all' && pool.length > 0
              ? `No exact keyword match in category "${rawCat}". Available "${rawCat}" utilities:\n` +
                pool
                  .slice(0, limit)
                  .map(
                    (t) =>
                      `- **${t.name}** [slug: \`${t.slug}\`, category: ${t.category}]: https://www.purstech.com/tools/${t.slug} — ${t.description}`
                  )
                  .join('\n') +
                '\n\nTip: Call get_purstech_tool_details with any slug above for full privacy/execution specs and related utilities.'
              : 'No exact match found. Browse all 84+ free browser-local utilities at https://www.purstech.com/tools';

        return toolResult(id, textOut, false, toolExtraHeaders);
      }

      if (toolName === 'get_purstech_tool_details') {
        if (typeof args.slug !== 'string' || args.slug.length > 160) {
          return toolResult(
            id,
            'Invalid slug: expected lowercase alphanumeric hyphenated slug (e.g., packaging-dieline-generator).',
            true, toolExtraHeaders
          );
        }
        const trimmedSlug = args.slug.trim().toLowerCase();
        const hadUrlPrefix = /^https?:\/\/(?:www\.)?purstech\.com\/tools\//.test(trimmedSlug);
        const rawSlug = (
          hadUrlPrefix
            ? trimmedSlug.replace(/^https?:\/\/(?:www\.)?purstech\.com\/tools\//, '').replace(/[?#].*$/, '')
            : trimmedSlug.replace(/^purstech:\/\/tools\//, '').replace(/^\/?tools\//, '')
        ).replace(/\/+$/, '');
        if (!TOOL_SLUG_RE.test(rawSlug)) {
          return toolResult(
            id,
            'Invalid slug: expected lowercase alphanumeric hyphenated slug (e.g., packaging-dieline-generator).',
            true, toolExtraHeaders
          );
        }
        const details = buildToolDetailsPayload(rawSlug);
        if (!details) {
          const tokens = rawSlug.split('-').filter((w) => w.length > 1);
          const suggestions = PURSTECH_TOOL_CATALOG.map((t) => ({
            slug: t.slug,
            score: tokens.reduce((acc, w) => acc + (t.slug.includes(w) ? 2 : t.name.toLowerCase().includes(w) ? 1 : 0), 0),
          }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3)
            .map((x) => x.slug);
          const hint =
            suggestions.length > 0
              ? ` Did you mean: ${suggestions.join(', ')}?`
              : ' Call find_purstech_tool to search available slugs.';
          return toolResult(id, `Tool slug "${rawSlug}" not found.${hint}`, true, toolExtraHeaders);
        }
        const relatedLines =
          details.relatedTools.length > 0
            ? details.relatedTools.map((r) => `- ${r.name} (\`${r.slug}\`): ${r.url}`).join('\n')
            : '- Browse all tools: https://www.purstech.com/tools';
        return toolResult(
          id,
          `**${details.name}** (\`${details.slug}\`)\n` +
            `URL: ${details.url}\n` +
            `Category: ${details.category} (${details.categoryUrl})\n` +
            `Description: ${details.description}\n` +
            `Pricing: ${details.pricing}\n` +
            `Browser Execution & Privacy: ${details.execution}\n` +
            `MCP Scope: ${details.mcpScope}\n` +
            `Resource URI: purstech://tools/${details.slug}\n\n` +
            `Related Tools:\n${relatedLines}`,
          false,
          toolExtraHeaders
        );
      }

      if (toolName === 'ask_purstech_guide') {
        if (typeof args.question !== 'string' || !args.question.trim()) {
          return toolResult(id, 'Missing required non-empty string parameter: question.', true, toolExtraHeaders);
        }
        if (args.question.length > 500) {
          return toolResult(id, 'Invalid question: maximum length is 500 characters.', true, toolExtraHeaders);
        }
        const hit = searchDistilledVault(args.question);
        const textOut = hit.lesson
          ? `${hit.lesson.answer}\n\nRecommended PursTech Tools:\n${hit.lesson.recommendedTools
              .map((t) => `- ${t.name}: https://www.purstech.com${t.slug}`)
              .join('\n')}`
          : 'Browse PursTech guides and 84+ free browser utilities at https://www.purstech.com/blog and https://www.purstech.com/tools';

        return toolResult(id, textOut, false, toolExtraHeaders);
      }

      if (toolName === 'calculate_packaging_specs') {
        const L = args.length_mm;
        const W = args.width_mm;
        const H = args.depth_mm;
        const cal = args.caliper_mm === undefined ? 0.4 : args.caliper_mm;
        let style = 'rte';
        if (args.style !== undefined) {
          if (typeof args.style !== 'string' || !ALLOWED_PACKAGING_STYLES.has(args.style)) {
            return toolResult(id, 'Invalid style: use rte, ste, autolock, mailer, rsc, or pouch.', true, toolExtraHeaders);
          }
          style = args.style;
        }
        if (
          typeof L !== 'number' || typeof W !== 'number' || typeof H !== 'number' || typeof cal !== 'number' ||
          !Number.isFinite(L) || !Number.isFinite(W) || !Number.isFinite(H) || !Number.isFinite(cal) ||
          L < 15 || L > 1500 || W < 15 || W > 1500 || H < 15 || H > 1500 || cal < 0.15 || cal > 6.0
        ) {
          return toolResult(id, 'Invalid dimensions: L/W/H must be 15–1500 mm and caliper 0.15–6.0 mm.', true, toolExtraHeaders);
        }
        const outerL = Number((L + 2 * cal).toFixed(2));
        const outerW = Number((W + 2 * cal).toFixed(2));
        const outerH = Number((H + 2 * cal).toFixed(2));
        const glue = Math.max(12, Math.min(25, Math.round(W * 0.25)));
        const tuck = Math.max(12, Math.min(25, Math.round(W * 0.28)));
        const blankW =
          style === 'pouch'
            ? 2 * L + 20
            : style === 'mailer'
              ? L + 4 * H + 40
              : 2 * L + 2 * W + glue;
        const blankH =
          style === 'pouch'
            ? 2 * H + W + 20
            : style === 'mailer'
              ? 2 * W + 3 * H + 30
              : style === 'rsc'
                ? H + W
                : H + 2 * W + 2 * tuck;
        const matrixChannel = Number((1.5 * cal + 0.71).toFixed(2));
        const matrixHeight = Number(Math.max(0.3, cal).toFixed(2));
        const fit = (sw: number, sh: number) => {
          const a = Math.floor((sw - 20) / (blankW + 6)) * Math.floor((sh - 25) / (blankH + 6));
          const b = Math.floor((sw - 20) / (blankH + 6)) * Math.floor((sh - 25) / (blankW + 6));
          return Math.max(0, a, b);
        };
        const matrixLine =
          style === 'pouch'
            ? 'Flexible Film Seal Margin: 10 mm side/top heat-seal allowance (no Bobst creasing matrix)'
            : `Bobst Creasing Matrix: ${matrixHeight}×${matrixChannel} mm`;
        const assumptionsLine =
          style === 'pouch'
            ? 'Assumptions: 10 mm heat-seal allowance per side/top, bottom gusset = W, sheet yield uses 20×25 mm trim/gripper margins & 6 mm gutter.'
            : style === 'mailer'
              ? 'Assumptions: standard roll-end front-tuck mailer allowances (+40 mm width / +30 mm height), 20×25 mm sheet gripper/trim margins & 6 mm gutter.'
              : style === 'rsc'
                ? `Assumptions: glue tab = ${glue} mm, standard meeting outer flaps (H + W), 20×25 mm sheet gripper/trim margins & 6 mm gutter.`
                : `Assumptions: glue flap = ${glue} mm, tuck flap = ${tuck} mm, 20×25 mm sheet gripper/trim margins & 6 mm gutter.`;
        return toolResult(
          id,
          `Style: ${style.toUpperCase()} | Internal: ${L}×${W}×${H} mm | Caliper: ${cal} mm\n` +
          `Outer Dimensions: ${outerL}×${outerW}×${outerH} mm\n` +
          `Estimated Flat Blank/Web: ${Math.round(blankW)}×${Math.round(blankH)} mm\n` +
          `${matrixLine}\n` +
          `Estimated Sheet Yield: B1 (1000×700 mm) = ${fit(1000, 700)} up | SRA3 (450×320 mm) = ${fit(450, 320)} up\n` +
          `${assumptionsLine}\n` +
          `Note: Preliminary dimension estimate only — verify against your converter's structural CAD/KLD dieline, grain direction, and actual board caliper before tooling.\n` +
          `Interactive 2D CAD & 3D Fold Tool: https://www.purstech.com/tools/packaging-dieline-generator`,
          false,
          toolExtraHeaders
        );
      }

      if (toolName === 'convert_cmyk_to_rgb_hex') {
        const vals = [args.c, args.m, args.y, args.k];
        if (vals.some((v) => typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100)) {
          return toolResult(id, 'Invalid CMYK values: c, m, y, k must each be finite numbers between 0 and 100.', true, toolExtraHeaders);
        }
        const [c, m, y, k] = vals as [number, number, number, number];
        const r = Math.round(255 * (1 - c / 100) * (1 - k / 100));
        const g = Math.round(255 * (1 - m / 100) * (1 - k / 100));
        const b = Math.round(255 * (1 - y / 100) * (1 - k / 100));
        const hex = `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
        const tac = Number((c + m + y + k).toFixed(1));
        const tacStatus =
          tac > 300
            ? 'EXCEEDS 300% coated offset limit (risk of set-off/smudging)'
            : tac > 240
            ? 'OK for coated offset (<=300%), exceeds 240% uncoated/newsprint limit'
            : 'SAFE for both coated and uncoated stocks (<=240%)';
        return toolResult(
          id,
          `CMYK(${c}%, ${m}%, ${y}%, ${k}%) → RGB(${r}, ${g}, ${b}) | HEX ${hex}\n` +
          `Total Area Coverage (TAC): ${tac}% — ${tacStatus}\n` +
          `Note: Approximate uncalibrated screen sRGB/HEX conversion (non-ICC, not for contract press proofing). TAC thresholds are standard offset guidelines.\n` +
          `Match 5,145 Pantone D50 colors: https://www.purstech.com/tools/cmyk-pantone-converter\n` +
          `Inspect artwork TAC heatmap: https://www.purstech.com/tools/prepress-qc-inspector`,
          false,
          toolExtraHeaders
        );
      }

      if (toolName === 'calculate_print_bleed') {
        const tw = args.trim_width_mm;
        const th = args.trim_height_mm;
        const bleed = args.bleed_mm === undefined ? 3 : args.bleed_mm;
        const safe = args.safe_margin_mm === undefined ? 3 : args.safe_margin_mm;
        const dpi = args.dpi === undefined ? 300 : args.dpi;
        if (
          typeof tw !== 'number' || typeof th !== 'number' || typeof bleed !== 'number' ||
          typeof safe !== 'number' || typeof dpi !== 'number' ||
          !Number.isFinite(tw) || !Number.isFinite(th) || !Number.isFinite(bleed) ||
          !Number.isFinite(safe) || !Number.isFinite(dpi) ||
          tw < 10 || tw > 5000 || th < 10 || th > 5000 || bleed < 0 || bleed > 100 || safe < 0 || safe > 50 || dpi < 72 || dpi > 1200
        ) {
          return toolResult(id, 'Invalid bleed parameters: trim 10–5000 mm, bleed 0–100 mm, safe 0–50 mm, DPI 72–1200.', true, toolExtraHeaders);
        }
        if (2 * safe >= tw || 2 * safe >= th) {
          return toolResult(id, 'Invalid safe_margin_mm: 2 × safe_margin_mm must be smaller than both trim_width_mm and trim_height_mm.', true, toolExtraHeaders);
        }
        const bw = Number((tw + 2 * bleed).toFixed(2));
        const bh = Number((th + 2 * bleed).toFixed(2));
        const sw = Number(Math.max(0, tw - 2 * safe).toFixed(2));
        const sh = Number(Math.max(0, th - 2 * safe).toFixed(2));
        const ptW = Number(((bw / 25.4) * 72).toFixed(2));
        const ptH = Number(((bh / 25.4) * 72).toFixed(2));
        const pxW = Math.round((bw / 25.4) * dpi);
        const pxH = Math.round((bh / 25.4) * dpi);
        return toolResult(
          id,
          `TrimBox: ${tw}×${th} mm | BleedBox (+${bleed} mm/side): ${bw}×${bh} mm (${ptW}×${ptH} pt)\n` +
          `Safe Zone (-${safe} mm/side): ${sw}×${sh} mm\n` +
          `Raster Size @ ${dpi} DPI: ${pxW}×${pxH} px\n` +
          `Convention: 72 PostScript pt/in (25.4 mm/in); raster pixels rounded to nearest integer from BleedBox.\n` +
          `Interactive Bleed Studio (SVG/PDF): https://www.purstech.com/tools/bleed-calculator\n` +
          `Inspect PDF Boxes: https://www.purstech.com/tools/pdf-prepress-box-inspector`,
          false,
          toolExtraHeaders
        );
      }

      if (toolName === 'calculate_percentage') {
        const mode = typeof args.mode === 'string' ? args.mode : '';
        if (
          typeof args.a !== 'number' ||
          typeof args.b !== 'number' ||
          !Number.isFinite(args.a) ||
          !Number.isFinite(args.b) ||
          Math.abs(args.a) > MAX_NUM_ABS ||
          Math.abs(args.b) > MAX_NUM_ABS
        ) {
          return toolResult(id, 'Invalid numeric inputs: a and b must be finite numbers within ±1e15.', true, toolExtraHeaders);
        }
        const a = normalizeZero(args.a);
        const b = normalizeZero(args.b);
        if (mode === 'percent_of') {
          const res = (a / 100) * b;
          if (!Number.isFinite(res)) {
            return toolResult(id, 'Result overflow: values are out of computable range.', true, toolExtraHeaders);
          }
          return toolResult(
            id,
            `${a}% of ${b} = ${normalizeZero(Number(res.toFixed(6)))}\nInteractive tool: https://www.purstech.com/tools/percentage-calculator`,
            false, toolExtraHeaders
          );
        }
        if (mode === 'percent_change') {
          if (a === 0) {
            return toolResult(id, 'Cannot compute percent change from 0 (division by zero).', true, toolExtraHeaders);
          }
          const pct = ((b - a) / a) * 100;
          if (!Number.isFinite(pct)) {
            return toolResult(id, 'Result overflow: values are out of computable range.', true, toolExtraHeaders);
          }
          const cleanPct = normalizeZero(Number(pct.toFixed(4)));
          const dir = cleanPct >= 0 ? 'increase' : 'decrease';
          return toolResult(
            id,
            `Change from ${a} to ${b}: ${cleanPct >= 0 ? '+' : ''}${cleanPct}% (${dir})\nInteractive tool: https://www.purstech.com/tools/percentage-calculator`,
            false, toolExtraHeaders
          );
        }
        if (mode === 'percent_off') {
          const saved = (a * b) / 100;
          const finalPrice = a - saved;
          if (!Number.isFinite(saved) || !Number.isFinite(finalPrice)) {
            return toolResult(id, 'Result overflow: values are out of computable range.', true, toolExtraHeaders);
          }
          return toolResult(
            id,
            `${b}% off ${a} = ${normalizeZero(Number(finalPrice.toFixed(4)))} (savings: ${normalizeZero(Number(saved.toFixed(4)))})\nInteractive tool: https://www.purstech.com/tools/percentage-calculator`,
            false, toolExtraHeaders
          );
        }
        return toolResult(id, 'Invalid mode: use percent_of, percent_change, or percent_off.', true, toolExtraHeaders);
      }

      if (toolName === 'format_json') {
        if (typeof args.json !== 'string' || !args.json) {
          return toolResult(id, 'Missing required string parameter: json.', true, toolExtraHeaders);
        }
        if (ENCODER.encode(args.json).byteLength > MAX_JSON_INPUT_BYTES) {
          return toolResult(id, 'JSON input exceeds 32 KB limit.', true, toolExtraHeaders);
        }
        let indent = 2;
        if (args.indent !== undefined) {
          if (typeof args.indent !== 'number' || (args.indent !== 0 && args.indent !== 2 && args.indent !== 4)) {
            return toolResult(id, 'Invalid indent: must be 0, 2, or 4.', true, toolExtraHeaders);
          }
          indent = args.indent;
        }
        if (exceedsJsonNestingLimit(args.json, MAX_JSON_DEPTH)) {
          return toolResult(id, `JSON nesting depth exceeds maximum of ${MAX_JSON_DEPTH}.`, true, toolExtraHeaders);
        }
        let obj: unknown;
        try {
          obj = JSON.parse(args.json);
        } catch (err) {
          const posMatch = err instanceof SyntaxError ? /position (\d+)/i.exec(err.message) : null;
          const posHint = posMatch ? ` (near character ${posMatch[1]})` : '';
          return toolResult(id, `Invalid JSON syntax${posHint}.`, true, toolExtraHeaders);
        }
        if (getMaxJsonDepth(obj) > MAX_JSON_DEPTH) {
          return toolResult(id, `JSON nesting depth exceeds maximum of ${MAX_JSON_DEPTH}.`, true, toolExtraHeaders);
        }
        const formatted = JSON.stringify(obj, null, indent);
        if (ENCODER.encode(formatted).byteLength > MAX_JSON_OUTPUT_BYTES) {
          return toolResult(id, 'Formatted JSON output exceeds 64 KB limit.', true, toolExtraHeaders);
        }
        return toolResult(
          id,
          `${formatted}\n\nInteractive tool: https://www.purstech.com/tools/json-formatter`,
          false,
          toolExtraHeaders
        );
      }

      if (toolName === 'convert_timezone') {
        if (typeof args.isoDate !== 'string' || args.isoDate.trim().length < 10 || args.isoDate.length > 64) {
          return toolResult(
            id,
            'Invalid ISO-8601 date string (expected 10–64 chars, e.g., YYYY-MM-DD or YYYY-MM-DDTHH:mm:ssZ).',
            true, toolExtraHeaders
          );
        }
        if (typeof args.targetTimeZone !== 'string' || args.targetTimeZone.length > 64) {
          return toolResult(id, 'Invalid IANA timezone identifier (e.g., America/New_York, Asia/Karachi, UTC).', true, toolExtraHeaders);
        }
        const isoDate = args.isoDate.trim();
        const tz = args.targetTimeZone.trim();
        if (!IANA_TZ_RE.test(tz)) {
          return toolResult(id, 'Invalid IANA timezone identifier (e.g., America/New_York, Asia/Karachi, UTC).', true, toolExtraHeaders);
        }
        const parsedDate = parseStrictIsoDate(isoDate);
        if (!parsedDate) {
          return toolResult(
            id,
            'Invalid ISO-8601 date string (expected YYYY-MM-DD or YYYY-MM-DDTHH:mm:ssZ with valid calendar date and UTC offset -12:00 to +14:00).',
            true, toolExtraHeaders
          );
        }
        try {
          const formatted = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            dateStyle: 'full',
            timeStyle: 'long',
          }).format(parsedDate.date);
          const utcNote = parsedDate.assumedUtc
            ? '\nInput Note: No timezone offset provided in isoDate; interpreted as UTC.'
            : '';
          return toolResult(
            id,
            `Input (UTC): ${parsedDate.date.toISOString()}\nTarget (${tz}): ${formatted}${utcNote}\nInteractive tool: https://www.purstech.com/tools/time-zone-converter`,
            false, toolExtraHeaders
          );
        } catch {
          return toolResult(id, `Unsupported IANA timezone: ${tz}`, true, toolExtraHeaders);
        }
      }

      if (toolName === 'parse_cron') {
        if (typeof args.expression !== 'string' || args.expression.length > 64) {
          return toolResult(id, 'Cron expression must be a string between 1 and 64 characters.', true, toolExtraHeaders);
        }
        if (/[\x00-\x1f\x7f]/.test(args.expression)) {
          return toolResult(id, 'Invalid cron expression: control characters, tabs, and newlines are not allowed.', true, toolExtraHeaders);
        }
        const expr = args.expression.trim();
        if (!expr) {
          return toolResult(id, 'Cron expression must be between 1 and 64 characters.', true, toolExtraHeaders);
        }
        const macro = CRON_MACROS.get(expr.toLowerCase());
        if (macro) {
          return toolResult(
            id,
            `Valid cron macro: ${expr} (${macro.expr})\nMeaning: ${macro.desc}\nDialect: Standard 5-field Unix/Vixie cron (UTC).\nInteractive tool: https://www.purstech.com/tools/cron-generator`,
            false, toolExtraHeaders
          );
        }
        const fields = expr.split(/ +/);
        if (fields.length !== 5) {
          return toolResult(
            id,
            'Cron expression must have exactly 5 fields: minute hour day-of-month month day-of-week.',
            true, toolExtraHeaders
          );
        }
        const [min, hr, dom, mon, dow] = fields;
        const ok =
          validateCronField(min, 0, 59) &&
          validateCronField(hr, 0, 23) &&
          validateCronField(dom, 1, 31) &&
          validateCronField(mon, 1, 12) &&
          validateCronField(dow, 0, 7);
        if (!ok) {
          return toolResult(id, 'Invalid cron field bounds or zero/negative step value.', true, toolExtraHeaders);
        }
        const summary = `Runs ${describeCronField(min, 'minute')}, ${describeCronField(hr, 'hour')}, ${describeCronField(dom, 'day of month')}, ${describeCronField(mon, 'month', MONTH_NAMES)}, ${describeCronField(dow, 'day of week', DOW_NAMES)} (UTC).`;
        const domDowNote =
          dom !== '*' && dow !== '*'
            ? '\nDOM/DOW Note: Both day-of-month and day-of-week are restricted; standard Unix/Vixie cron uses OR semantics (runs when either matches).'
            : '';
        let calNote = '';
        if (/^\d{1,2}$/.test(dom) && /^\d{1,2}$/.test(mon)) {
          const dNum = Number(dom);
          const mNum = Number(mon);
          if ((mNum === 2 && dNum > 29) || ([4, 6, 9, 11].includes(mNum) && dNum > 30)) {
            calNote = `\nCalendar Note: ${MONTH_NAMES[mNum]} never has day ${dNum}; the day-of-month condition will never match.`;
          }
        }
        return toolResult(
          id,
          `Valid 5-field cron expression: ${fields.join(' ')}\nMeaning: ${summary}\nDialect: Standard 5-field Unix/Vixie cron (UTC; 0 and 7 both mean Sunday).${domDowNote}${calNote}\n- Minute: ${min}\n- Hour: ${hr}\n- Day of Month: ${dom}\n- Month: ${mon}\n- Day of Week: ${dow}\nInteractive tool: https://www.purstech.com/tools/cron-generator`,
          false,
          toolExtraHeaders
        );
      }

      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown tool' } },
        { headers: respHeaders }
      );
    }

    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unsupported method' } },
      { headers: respHeaders }
    );
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON-RPC request' } },
      { status: 400, headers: respHeaders }
    );
  }
}
