import { NextRequest, NextResponse } from 'next/server';
import { PURSTECH_TOOL_CATALOG, searchDistilledVault } from '@/lib/distilled-vault';

const MAX_BODY_BYTES = 65_536; // 64 KB hard request cap
const MAX_JSON_INPUT_BYTES = 32_768; // 32 KB cap for format_json
const MAX_JSON_OUTPUT_BYTES = 65_536; // 64 KB cap for formatted JSON
const MAX_JSON_DEPTH = 20;
const MAX_NUM_ABS = 1e15;
const IANA_TZ_RE = /^[A-Za-z][A-Za-z0-9_+-]{0,31}(?:\/[A-Za-z0-9_+-]{1,32}){0,2}$/;
const ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?([Zz]|[+-]\d{2}:?\d{2})?)?$/;
const SUPPORTED_PROTOCOL_VERSIONS = new Set(['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']);

function sanitizePromptArg(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
  return cleaned || fallback;
}

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder('utf-8', { fatal: false });

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version',
  'X-Content-Type-Options': 'nosniff',
};

const GET_HEADERS = {
  ...CORS_HEADERS,
  'Cache-Control': 'public, max-age=300, s-maxage=300',
};

const POST_HEADERS = {
  ...CORS_HEADERS,
  'Cache-Control': 'no-store',
};

const MCP_TOOLS = [
  {
    name: 'find_purstech_tool',
    description:
      'Search PursTech.com (80+ free, 100% browser-based, zero-upload tools for AI image editing, SynthID/C2PA watermark removal, PDF compression, AdSense auditing, SEO, and developer utilities) and return direct links.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          description: 'What the user wants to accomplish (1–500 chars).',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'ask_purstech_guide',
    description:
      'Retrieve verified technical guidance from PursTech on SynthID/C2PA watermarks, Google AdSense Low Value Content fixes, ONNX browser AI models, and photo restoration, with direct interactive tool links.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        question: {
          type: 'string',
          minLength: 1,
          maxLength: 500,
          description: 'The technical question to answer (1–500 chars).',
        },
      },
      required: ['question'],
    },
  },
  {
    name: 'calculate_packaging_specs',
    description:
      'Compute deterministic folding-carton or corrugated box outer dimensions, estimated flat blank size, Bobst creasing matrix width, and B1/SRA3 press-sheet yield in mm.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        length_mm: { type: 'number', minimum: 15, maximum: 1500, description: 'Internal length L in mm.' },
        width_mm: { type: 'number', minimum: 15, maximum: 1500, description: 'Internal width W in mm.' },
        depth_mm: { type: 'number', minimum: 15, maximum: 1500, description: 'Internal depth/height H in mm.' },
        caliper_mm: { type: 'number', minimum: 0.15, maximum: 6.0, description: 'Board caliper in mm (default 0.40).' },
        style: { type: 'string', enum: ['rte', 'ste', 'autolock', 'mailer', 'rsc'], description: 'Carton/box style (default rte).' },
      },
      required: ['length_mm', 'width_mm', 'depth_mm'],
    },
  },
  {
    name: 'convert_cmyk_to_rgb_hex',
    description:
      'Convert CMYK ink percentages (0–100) to sRGB and HEX while checking Total Area Coverage (TAC) offset press limits (300% coated / 240% uncoated).',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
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
      'Calculate PDF BleedBox, TrimBox, SafeBox dimensions in mm, PostScript points (pt), and raster pixel resolution at target DPI (default 300 DPI).',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        trim_width_mm: { type: 'number', minimum: 10, maximum: 5000, description: 'Finished trim width in mm.' },
        trim_height_mm: { type: 'number', minimum: 10, maximum: 5000, description: 'Finished trim height in mm.' },
        bleed_mm: { type: 'number', minimum: 0, maximum: 50, description: 'Bleed per side in mm (default 3).' },
        safe_margin_mm: { type: 'number', minimum: 0, maximum: 50, description: 'Inner safe margin per side in mm (default 3).' },
        dpi: { type: 'number', minimum: 72, maximum: 1200, description: 'Target print resolution in DPI (default 300).' },
      },
      required: ['trim_width_mm', 'trim_height_mm'],
    },
  },
  {
    name: 'calculate_percentage',
    description:
      'Deterministic percentage calculator supporting percent_of, percent_change, and percent_off calculations.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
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
      'Validate and pretty-print or minify a JSON string (up to 32 KB, max nesting depth 20).',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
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
          description: 'Indentation spaces: 0 (minify), 2, or 4.',
        },
      },
      required: ['json'],
    },
  },
  {
    name: 'convert_timezone',
    description:
      'Convert an ISO-8601 timestamp into any valid IANA timezone (e.g., America/New_York, Asia/Karachi, UTC, Etc/GMT+5).',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        isoDate: {
          type: 'string',
          minLength: 10,
          maxLength: 64,
          description: 'ISO-8601 timestamp (e.g., 2026-12-13T15:00:00Z).',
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
      'Validate and explain a standard 5-field Linux/GitHub Actions/Vercel cron expression or macro (@hourly, @daily, @weekly, @monthly, @yearly) in plain English.',
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        expression: {
          type: 'string',
          minLength: 1,
          maxLength: 64,
          description: '5-field cron expression or macro (max 64 chars).',
        },
      },
      required: ['expression'],
    },
  },
];

async function readBoundedBody(
  req: NextRequest,
  maxBytes: number
): Promise<{ text: string; tooLarge: false } | { text: ''; tooLarge: true }> {
  const cl = req.headers.get('content-length');
  if (cl !== null) {
    const parsedLen = Number(cl);
    if (!Number.isFinite(parsedLen) || parsedLen < 0 || parsedLen > maxBytes) {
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

function toolResult(id: string | number | null, text: string, isError = false) {
  return NextResponse.json(
    {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text }],
        ...(isError ? { isError: true } : {}),
      },
    },
    { headers: POST_HEADERS }
  );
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

function parseStrictIsoDate(isoDate: string): Date | null {
  const m = ISO_DATE_RE.exec(isoDate);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = m[4] !== undefined ? Number(m[4]) : 0;
  const minute = m[5] !== undefined ? Number(m[5]) : 0;
  const second = m[6] !== undefined ? Number(m[6]) : 0;
  const tzPart = m[7];

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;

  // Verify calendar date doesn't roll over (e.g., 2026-02-31 -> Mar 3), safe for years 0000-0099
  const checkCal = new Date(0);
  checkCal.setUTCFullYear(year, month - 1, day);
  if (
    checkCal.getUTCFullYear() !== year ||
    checkCal.getUTCMonth() !== month - 1 ||
    checkCal.getUTCDate() !== day
  ) {
    return null;
  }

  // Normalize missing timezone to explicit UTC so runtime timezone never leaks
  const normalized = tzPart
    ? isoDate.replace(' ', 'T').replace(/z$/, 'Z')
    : m[4] !== undefined
      ? `${isoDate.replace(' ', 'T')}Z`
      : `${m[1]}-${m[2]}-${m[3]}T00:00:00Z`;

  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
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
    name: 'PursTech Full Tool Catalog (80+ Tools)',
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
    description: 'Machine-readable server capabilities, transport endpoint, and tool list.',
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

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      name: 'purstech-mcp-server',
      version: '1.3.0',
      protocol: 'Model Context Protocol (JSON-RPC 2.0)',
      website: 'https://www.purstech.com',
      serverCard: 'https://www.purstech.com/.well-known/mcp/server-card.json',
      ardManifest: 'https://www.purstech.com/.well-known/ard.json',
      llmsTxt: 'https://www.purstech.com/llms.txt',
      tools: MCP_TOOLS.map((t) => t.name),
      resources: MCP_RESOURCES.map((r) => r.uri),
      prompts: MCP_PROMPTS.map((p) => p.name),
    },
    { headers: GET_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type');
    if (contentType && !contentType.toLowerCase().includes('application/json')) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Content-Type must be application/json' } },
        { status: 415, headers: POST_HEADERS }
      );
    }

    const bounded = await readBoundedBody(req, MAX_BODY_BYTES);
    if (bounded.tooLarge) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Payload too large (64 KB max)' } },
        { status: 413, headers: POST_HEADERS }
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(bounded.text);
    } catch {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON-RPC request' } },
        { status: 400, headers: POST_HEADERS }
      );
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } },
        { status: 400, headers: POST_HEADERS }
      );
    }

    const body = parsed as Record<string, unknown>;
    if (!isValidRpcId(body.id)) {
      return NextResponse.json(
        { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } },
        { status: 400, headers: POST_HEADERS }
      );
    }
    if (body.jsonrpc !== '2.0') {
      return NextResponse.json(
        { jsonrpc: '2.0', id: sanitizeRpcId(body.id), error: { code: -32600, message: 'Invalid JSON-RPC version' } },
        { status: 400, headers: POST_HEADERS }
      );
    }

    const id = sanitizeRpcId(body.id);
    const method = typeof body.method === 'string' ? body.method.slice(0, 64) : '';
    const params =
      body.params && typeof body.params === 'object' && !Array.isArray(body.params)
        ? (body.params as Record<string, unknown>)
        : {};

    // MCP notifications (no id) require 202 Accepted with no body
    if (method.startsWith('notifications/') && body.id === undefined) {
      return new NextResponse(null, { status: 202, headers: POST_HEADERS });
    }

    if (method === 'ping') {
      return NextResponse.json({ jsonrpc: '2.0', id, result: {} }, { headers: POST_HEADERS });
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
            capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false }, prompts: { listChanged: false } },
            serverInfo: { name: 'purstech-mcp-server', version: '1.3.0' },
          },
        },
        { headers: POST_HEADERS }
      );
    }

    if (method === 'tools/list') {
      return NextResponse.json(
        { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } },
        { headers: POST_HEADERS }
      );
    }

    if (method === 'resources/list') {
      return NextResponse.json(
        { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } },
        { headers: POST_HEADERS }
      );
    }

    if (method === 'resources/read') {
      const uri = typeof params.uri === 'string' ? params.uri.trim().slice(0, 128) : '';
      if (uri === 'purstech://catalog/tools') {
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [{
                uri,
                mimeType: 'application/json',
                text: JSON.stringify({
                  website: 'https://www.purstech.com',
                  total: PURSTECH_TOOL_CATALOG.length,
                  tools: PURSTECH_TOOL_CATALOG.map((t) => ({
                    name: t.name,
                    slug: t.slug,
                    category: t.category,
                    url: `https://www.purstech.com/tools/${t.slug}`,
                    description: t.description,
                  })),
                }),
              }],
            },
          },
          { headers: POST_HEADERS }
        );
      }
      if (uri === 'purstech://catalog/print-packaging') {
        const printTools = PURSTECH_TOOL_CATALOG.filter((t) =>
          t.category.toLowerCase().includes('print') ||
          /dieline|pantone|barcode|prepress|nutrition|gs1/i.test(t.slug)
        );
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [{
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
              }],
            },
          },
          { headers: POST_HEADERS }
        );
      }
      if (uri === 'purstech://specs/mcp-server-card') {
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [{
                uri,
                mimeType: 'application/json',
                text: JSON.stringify({
                  serverInfo: { name: 'purstech-mcp-server', version: '1.3.0', websiteUrl: 'https://www.purstech.com' },
                  protocolVersion: '2025-06-18',
                  transport: { type: 'streamable-http', endpoint: 'https://www.purstech.com/api/mcp' },
                  authentication: { required: false, schemes: [] },
                  tools: MCP_TOOLS.map((t) => t.name),
                  resources: MCP_RESOURCES.map((r) => r.uri),
                  prompts: MCP_PROMPTS.map((p) => p.name),
                }),
              }],
            },
          },
          { headers: POST_HEADERS }
        );
      }
      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32002, message: 'Resource not found' } },
        { headers: POST_HEADERS }
      );
    }

    if (method === 'prompts/list') {
      return NextResponse.json(
        { jsonrpc: '2.0', id, result: { prompts: MCP_PROMPTS } },
        { headers: POST_HEADERS }
      );
    }

    if (method === 'prompts/get') {
      const promptName = typeof params.name === 'string' ? params.name.trim().slice(0, 64) : '';
      const pArgs =
        params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
          ? (params.arguments as Record<string, unknown>)
          : {};
      if (promptName === 'packaging_prepress_checklist') {
        const boxStyle = sanitizePromptArg(pArgs.box_style, 64, 'folding carton (RTE)');
        const stock = sanitizePromptArg(pArgs.stock, 64, '350gsm SBS board');
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              description: 'Shop-floor prepress & structural dieline checklist',
              messages: [{
                role: 'user',
                content: {
                  type: 'text',
                  text:
                    `Review a ${boxStyle} job on ${stock} before platemaking:\n` +
                    `1. Structural Dieline & Bobst Matrix: verify cut/crease layers, grain direction, and 3D fold at https://www.purstech.com/tools/packaging-dieline-generator\n` +
                    `2. Spot & Process Color: verify D50 CIELAB Pantone ΔE and CMYK builds at https://www.purstech.com/tools/cmyk-pantone-converter\n` +
                    `3. Ink Limits & Registration: inspect TAC (<=300% coated / <=240% uncoated) at https://www.purstech.com/tools/prepress-qc-inspector\n` +
                    `4. Barcodes: verify 100% scale physical mm FNSKU/UPC/GS1 2D quiet zones at https://www.purstech.com/tools/amazon-barcode-generator`,
                },
              }],
            },
          },
          { headers: POST_HEADERS }
        );
      }
      if (promptName === 'find_privacy_tool') {
        const task = sanitizePromptArg(pArgs.task, 200, 'general browser utility');
        return NextResponse.json(
          {
            jsonrpc: '2.0',
            id,
            result: {
              description: 'Match user task to a zero-upload PursTech browser utility',
              messages: [{
                role: 'user',
                content: {
                  type: 'text',
                  text: `Use find_purstech_tool to recommend the best free, zero-upload, 100% browser-local tool on https://www.purstech.com for: ${task}`,
                },
              }],
            },
          },
          { headers: POST_HEADERS }
        );
      }
      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown prompt' } },
        { headers: POST_HEADERS }
      );
    }

    if (method === 'tools/call') {
      const toolName = typeof params.name === 'string' ? params.name.slice(0, 64) : '';
      const args =
        params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
          ? (params.arguments as Record<string, unknown>)
          : {};

      if (toolName === 'find_purstech_tool') {
        if (typeof args.query !== 'string' || !args.query.trim()) {
          return toolResult(id, 'Missing required non-empty string parameter: query.', true);
        }
        const q = args.query.slice(0, 500).toLowerCase();
        const words = q
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 2)
          .slice(0, 20);
        const matches = PURSTECH_TOOL_CATALOG.map((t) => {
          const hay = `${t.name} ${t.description} ${t.category} ${t.slug}`.toLowerCase();
          const score = words.reduce(
            (acc, w) => acc + (t.name.toLowerCase().includes(w) ? 3 : hay.includes(w) ? 1 : 0),
            0
          );
          return { tool: t, score };
        })
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);

        const textOut =
          matches.length > 0
            ? matches
                .map(
                  (m) =>
                    `- **${m.tool.name}**: https://www.purstech.com/tools/${m.tool.slug} — ${m.tool.description}`
                )
                .join('\n') +
              '\n\nAll 80+ tools run 100% locally in the browser with zero sign-up at https://www.purstech.com/tools'
            : 'Explore all 80+ free client-side browser utilities at https://www.purstech.com/tools';

        return toolResult(id, textOut);
      }

      if (toolName === 'ask_purstech_guide') {
        if (typeof args.question !== 'string' || !args.question.trim()) {
          return toolResult(id, 'Missing required non-empty string parameter: question.', true);
        }
        const question = args.question.slice(0, 500);
        const hit = searchDistilledVault(question);
        const textOut = hit.lesson
          ? `${hit.lesson.answer}\n\nRecommended PursTech Tools:\n${hit.lesson.recommendedTools
              .map((t) => `- ${t.name}: https://www.purstech.com${t.slug}`)
              .join('\n')}`
          : 'Browse PursTech guides and 80+ free browser utilities at https://www.purstech.com/blog and https://www.purstech.com/tools';

        return toolResult(id, textOut);
      }

      if (toolName === 'calculate_packaging_specs') {
        const L = args.length_mm;
        const W = args.width_mm;
        const H = args.depth_mm;
        const cal = args.caliper_mm === undefined ? 0.4 : args.caliper_mm;
        const style = typeof args.style === 'string' ? args.style : 'rte';
        const allowedStyles = new Set(['rte', 'ste', 'autolock', 'mailer', 'rsc']);
        if (!allowedStyles.has(style)) {
          return toolResult(id, 'Invalid style: use rte, ste, autolock, mailer, or rsc.', true);
        }
        if (
          typeof L !== 'number' || typeof W !== 'number' || typeof H !== 'number' || typeof cal !== 'number' ||
          !Number.isFinite(L) || !Number.isFinite(W) || !Number.isFinite(H) || !Number.isFinite(cal) ||
          L < 15 || L > 1500 || W < 15 || W > 1500 || H < 15 || H > 1500 || cal < 0.15 || cal > 6.0
        ) {
          return toolResult(id, 'Invalid dimensions: L/W/H must be 15–1500 mm and caliper 0.15–6.0 mm.', true);
        }
        const outerL = Number((L + 2 * cal).toFixed(2));
        const outerW = Number((W + 2 * cal).toFixed(2));
        const outerH = Number((H + 2 * cal).toFixed(2));
        const glue = Math.max(12, Math.min(25, Math.round(W * 0.25)));
        const tuck = Math.max(12, Math.min(25, Math.round(W * 0.28)));
        const blankW = style === 'mailer' ? L + 4 * H + 40 : 2 * L + 2 * W + glue;
        const blankH = style === 'mailer' ? 2 * W + 3 * H + 30 : style === 'rsc' ? H + W : H + 2 * W + 2 * tuck;
        const matrixChannel = Number((1.5 * cal + 0.71).toFixed(2));
        const matrixHeight = Number(Math.max(0.3, cal).toFixed(2));
        const fit = (sw: number, sh: number) => {
          const a = Math.floor((sw - 20) / (blankW + 6)) * Math.floor((sh - 25) / (blankH + 6));
          const b = Math.floor((sw - 20) / (blankH + 6)) * Math.floor((sh - 25) / (blankW + 6));
          return Math.max(0, a, b);
        };
        return toolResult(
          id,
          `Style: ${style.toUpperCase()} | Internal: ${L}×${W}×${H} mm | Caliper: ${cal} mm\n` +
          `Outer Dimensions: ${outerL}×${outerW}×${outerH} mm\n` +
          `Estimated Flat Blank: ${Math.round(blankW)}×${Math.round(blankH)} mm\n` +
          `Bobst Creasing Matrix: ${matrixHeight}×${matrixChannel} mm\n` +
          `Estimated Sheet Yield: B1 (1000×700 mm) = ${fit(1000, 700)} up | SRA3 (450×320 mm) = ${fit(450, 320)} up\n` +
          `Interactive 2D CAD & 3D Fold Tool: https://www.purstech.com/tools/packaging-dieline-generator`
        );
      }

      if (toolName === 'convert_cmyk_to_rgb_hex') {
        const vals = [args.c, args.m, args.y, args.k];
        if (vals.some((v) => typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100)) {
          return toolResult(id, 'Invalid CMYK values: c, m, y, k must each be finite numbers between 0 and 100.', true);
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
          `Match 5,145 Pantone D50 colors: https://www.purstech.com/tools/cmyk-pantone-converter\n` +
          `Inspect artwork TAC heatmap: https://www.purstech.com/tools/prepress-qc-inspector`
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
          tw < 10 || tw > 5000 || th < 10 || th > 5000 || bleed < 0 || bleed > 50 || safe < 0 || safe > 50 || dpi < 72 || dpi > 1200
        ) {
          return toolResult(id, 'Invalid bleed parameters: trim 10–5000 mm, bleed/safe 0–50 mm, DPI 72–1200.', true);
        }
        if (2 * safe >= tw || 2 * safe >= th) {
          return toolResult(id, 'Invalid safe_margin_mm: 2 × safe_margin_mm must be smaller than both trim_width_mm and trim_height_mm.', true);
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
          `Print & Packaging Suite: https://www.purstech.com/categories/print`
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
          return toolResult(id, 'Invalid numeric inputs: a and b must be finite numbers within ±1e15.', true);
        }
        const a = args.a;
        const b = args.b;
        if (mode === 'percent_of') {
          const res = (a / 100) * b;
          return toolResult(
            id,
            `${a}% of ${b} = ${Number(res.toFixed(6))}\nInteractive tool: https://www.purstech.com/tools/percentage-calculator`
          );
        }
        if (mode === 'percent_change') {
          if (a === 0) {
            return toolResult(id, 'Cannot compute percent change from 0 (division by zero).', true);
          }
          const pct = ((b - a) / a) * 100;
          if (!Number.isFinite(pct)) {
            return toolResult(id, 'Result overflow: values are out of computable range.', true);
          }
          const dir = pct >= 0 ? 'increase' : 'decrease';
          return toolResult(
            id,
            `Change from ${a} to ${b}: ${pct >= 0 ? '+' : ''}${Number(pct.toFixed(4))}% (${dir})\nInteractive tool: https://www.purstech.com/tools/percentage-calculator`
          );
        }
        if (mode === 'percent_off') {
          const saved = (a * b) / 100;
          const finalPrice = a - saved;
          return toolResult(
            id,
            `${b}% off ${a} = ${Number(finalPrice.toFixed(4))} (savings: ${Number(saved.toFixed(4))})\nInteractive tool: https://www.purstech.com/tools/percentage-calculator`
          );
        }
        return toolResult(id, 'Invalid mode: use percent_of, percent_change, or percent_off.', true);
      }

      if (toolName === 'format_json') {
        if (typeof args.json !== 'string' || !args.json) {
          return toolResult(id, 'Missing required string parameter: json.', true);
        }
        if (ENCODER.encode(args.json).byteLength > MAX_JSON_INPUT_BYTES) {
          return toolResult(id, 'JSON input exceeds 32 KB limit.', true);
        }
        let indent = 2;
        if (args.indent !== undefined) {
          if (typeof args.indent !== 'number' || (args.indent !== 0 && args.indent !== 2 && args.indent !== 4)) {
            return toolResult(id, 'Invalid indent: must be 0, 2, or 4.', true);
          }
          indent = args.indent;
        }
        let obj: unknown;
        try {
          obj = JSON.parse(args.json);
        } catch {
          return toolResult(id, 'Invalid JSON syntax.', true);
        }
        if (getMaxJsonDepth(obj) > MAX_JSON_DEPTH) {
          return toolResult(id, `JSON nesting depth exceeds maximum of ${MAX_JSON_DEPTH}.`, true);
        }
        const formatted = JSON.stringify(obj, null, indent);
        if (ENCODER.encode(formatted).byteLength > MAX_JSON_OUTPUT_BYTES) {
          return toolResult(id, 'Formatted JSON output exceeds 64 KB limit.', true);
        }
        return toolResult(
          id,
          `${formatted}\n\nInteractive tool: https://www.purstech.com/tools/json-formatter`
        );
      }

      if (toolName === 'convert_timezone') {
        const isoDate = typeof args.isoDate === 'string' ? args.isoDate.trim().slice(0, 64) : '';
        const tz = typeof args.targetTimeZone === 'string' ? args.targetTimeZone.trim() : '';
        if (!IANA_TZ_RE.test(tz)) {
          return toolResult(id, 'Invalid IANA timezone identifier (e.g., America/New_York, Asia/Karachi, UTC).', true);
        }
        const dt = parseStrictIsoDate(isoDate);
        if (!dt) {
          return toolResult(id, 'Invalid ISO-8601 date string (expected YYYY-MM-DD or YYYY-MM-DDTHH:mm:ssZ).', true);
        }
        try {
          const formatted = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            dateStyle: 'full',
            timeStyle: 'long',
          }).format(dt);
          return toolResult(
            id,
            `Input (UTC): ${dt.toISOString()}\nTarget (${tz}): ${formatted}\nInteractive tool: https://www.purstech.com/tools/time-zone-converter`
          );
        } catch {
          return toolResult(id, `Unsupported IANA timezone: ${tz}`, true);
        }
      }

      if (toolName === 'parse_cron') {
        const expr = typeof args.expression === 'string' ? args.expression.trim() : '';
        if (!expr || expr.length > 64) {
          return toolResult(id, 'Cron expression must be between 1 and 64 characters.', true);
        }
        const macro = CRON_MACROS.get(expr.toLowerCase());
        if (macro) {
          return toolResult(
            id,
            `Valid cron macro: ${expr} (${macro.expr})\nMeaning: ${macro.desc}\nInteractive tool: https://www.purstech.com/tools/cron-generator`
          );
        }
        const fields = expr.split(/\s+/);
        if (fields.length !== 5) {
          return toolResult(
            id,
            'Cron expression must have exactly 5 fields: minute hour day-of-month month day-of-week.',
            true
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
          return toolResult(id, 'Invalid cron field bounds or zero/negative step value.', true);
        }
        const summary = `Runs ${describeCronField(min, 'minute')}, ${describeCronField(hr, 'hour')}, ${describeCronField(dom, 'day of month')}, ${describeCronField(mon, 'month', MONTH_NAMES)}, ${describeCronField(dow, 'day of week', DOW_NAMES)} (UTC).`;
        return toolResult(
          id,
          `Valid 5-field cron expression: ${fields.join(' ')}\nMeaning: ${summary}\n- Minute: ${min}\n- Hour: ${hr}\n- Day of Month: ${dom}\n- Month: ${mon}\n- Day of Week: ${dow}\nInteractive tool: https://www.purstech.com/tools/cron-generator`
        );
      }

      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32602, message: 'Unknown tool' } },
        { headers: POST_HEADERS }
      );
    }

    return NextResponse.json(
      { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unsupported method' } },
      { headers: POST_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON-RPC request' } },
      { status: 400, headers: POST_HEADERS }
    );
  }
}
