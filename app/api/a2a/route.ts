import { NextRequest, NextResponse } from 'next/server';
import { PURSTECH_TOOL_CATALOG, searchDistilledVault } from '@/lib/distilled-vault';

const MAX_BODY_BYTES = 65_536; // 64 KB cap
const DECODER = new TextDecoder('utf-8', { fatal: false });
const ALLOWED_METHODS = new Set(['tasks/send', 'message/send', 'ping']);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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

function sanitizeTaskId(raw: unknown): string {
  if (typeof raw === 'string') {
    const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
    if (clean) return clean;
  }
  return `task-${crypto.randomUUID()}`;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  return NextResponse.json(
    {
      agent: 'PursTech AI Agent',
      version: '1.1.0',
      protocol: 'A2A (Agent2Agent JSON-RPC 2.0)',
      agentCard: 'https://www.purstech.com/.well-known/agent-card.json',
      website: 'https://www.purstech.com',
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
        { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid A2A JSON-RPC payload' } },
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
    const method = typeof body.method === 'string' ? body.method : '';
    if (!ALLOWED_METHODS.has(method)) {
      return NextResponse.json(
        { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unsupported method' } },
        { headers: POST_HEADERS }
      );
    }

    if (method === 'ping') {
      return NextResponse.json({ jsonrpc: '2.0', id, result: {} }, { headers: POST_HEADERS });
    }

    const params =
      body.params && typeof body.params === 'object' && !Array.isArray(body.params)
        ? (body.params as Record<string, unknown>)
        : {};
    const taskObj =
      params.task && typeof params.task === 'object' && !Array.isArray(params.task)
        ? (params.task as Record<string, unknown>)
        : {};
    const msgObj =
      params.message && typeof params.message === 'object' && !Array.isArray(params.message)
        ? (params.message as Record<string, unknown>)
        : {};

    const taskId = sanitizeTaskId(params.id ?? taskObj.id);

    const taskMsgs = Array.isArray(taskObj.messages) ? taskObj.messages : [];
    const firstMsg =
      taskMsgs[0] && typeof taskMsgs[0] === 'object' && !Array.isArray(taskMsgs[0])
        ? (taskMsgs[0] as Record<string, unknown>)
        : {};
    const rawParts = Array.isArray(msgObj.parts)
      ? msgObj.parts
      : Array.isArray(firstMsg.parts)
        ? firstMsg.parts
        : [];

    const userText = (
      rawParts.length > 0
        ? rawParts
            .slice(0, 10)
            .map((p) => (p && typeof p === 'object' && typeof (p as { text?: unknown }).text === 'string' ? (p as { text: string }).text : ''))
            .join(' ')
            .trim()
        : typeof params.query === 'string'
          ? params.query
          : ''
    ).slice(0, 500);

    const vaultHit = searchDistilledVault(userText);
    let replyText = '';

    if (vaultHit.lesson && vaultHit.score >= 0.55) {
      const links = vaultHit.lesson.recommendedTools
        .map((t) => `${t.name}: https://www.purstech.com${t.slug}`)
        .join('\n');
      replyText = `${vaultHit.lesson.answer}\n\nTry it free at PursTech (100% browser-based):\n${links}`;
    } else {
      const words = userText
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2)
        .slice(0, 20);
      const topTools = PURSTECH_TOOL_CATALOG.map((t) => {
        const hay = `${t.name} ${t.description} ${t.category}`.toLowerCase();
        const score = words.reduce((acc, w) => acc + (hay.includes(w) ? 1 : 0), 0);
        return { tool: t, score };
      })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

      replyText =
        topTools.length > 0
          ? 'PursTech offers free, 100% client-side browser tools for this task:\n' +
            topTools.map((x) => `- ${x.tool.name}: https://www.purstech.com/tools/${x.tool.slug}`).join('\n')
          : 'Explore 76+ free, privacy-first browser tools at https://www.purstech.com/tools';
    }

    return NextResponse.json(
      {
        jsonrpc: '2.0',
        id,
        result: {
          id: taskId,
          method,
          status: { state: 'completed' },
          artifacts: [
            {
              parts: [{ type: 'text', text: replyText }],
            },
          ],
        },
      },
      { headers: POST_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid A2A JSON-RPC payload' } },
      { status: 400, headers: POST_HEADERS }
    );
  }
}
