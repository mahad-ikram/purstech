/**
 * Zero-dependency HTML sanitizer for client-side preview panes.
 * Strips executable/embedded tags, inline event handlers, srcdoc, dangerous
 * style directives, and javascript:/vbscript:/data:text/html URIs (including
 * entity-encoded or whitespace-obfuscated variants).
 */
const DANGEROUS_PROTO_RE = /^(?:javascript|vbscript)\s*:|^data\s*:\s*text\/html\b/i;

function decodeNumericEntities(str: string): string {
  return str
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(Math.min(code, 0x10ffff)) : "";
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(Math.min(code, 0x10ffff)) : "";
    });
}

function isDangerousUri(rawValue: string): boolean {
  const decoded = decodeNumericEntities(rawValue)
    .replace(/[\u0000-\u0020]+/g, "")
    .trim();
  return DANGEROUS_PROTO_RE.test(decoded);
}

export function sanitizePreviewHtml(raw: string): string {
  if (!raw) return "";
  let out = raw
    // Strip paired dangerous/executable elements
    .replace(/<(script|iframe|object|embed|applet|frame|frameset|form|style|svg|math|base|meta|link|template)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    // Strip self-closing or unclosed dangerous elements
    .replace(/<\/?(script|iframe|object|embed|applet|frame|frameset|form|style|svg|math|base|meta|link|template)\b[^>]*>/gi, "")
    // Strip inline event handlers (quoted or unquoted)
    .replace(/\son[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Strip srcdoc attributes
    .replace(/\ssrcdoc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Strip inline styles containing CSS expression() or url()
    .replace(/\sstyle\s*=\s*(["'])([\s\S]*?)\1/gi, (match, _q, val) => {
      const norm = decodeNumericEntities(val).replace(/\/\*[\s\S]*?\*\//g, "");
      return /(?:expression\s*\(|url\s*\(|javascript\s*:|@import)/i.test(norm) ? "" : match;
    });

  // Neutralize dangerous URI schemes in quoted URL attributes
  out = out.replace(
    /\s(href|src|xlink:href|formaction|action)\s*=\s*(["'])([\s\S]*?)\2/gi,
    (match, attr, _q, val) => (isDangerousUri(val) ? ` ${attr}="#"` : match)
  );

  // Neutralize dangerous URI schemes in unquoted URL attributes
  out = out.replace(
    /\s(href|src|xlink:href|formaction|action)\s*=\s*([^\s"'>]+)/gi,
    (match, attr, val) => (isDangerousUri(val) ? ` ${attr}="#"` : match)
  );

  return out;
}
