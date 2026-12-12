import dns from "node:dns/promises";
import net from "node:net";

const HOSTNAME_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export function isPrivateIp(ip: string): boolean {
  const trimmed = ip.trim().toLowerCase();
  const clean = trimmed.replace(/^::ffff:/i, "");

  if (net.isIPv4(clean)) {
    const [a, b, c] = clean.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return true; // Current network, RFC1918, loopback
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT (RFC 6598)
    if (a === 169 && b === 254) return true; // Cloud metadata / link-local
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF / TEST-NET-1
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (net.isIPv6(trimmed)) {
    if (trimmed === "::1" || trimmed === "::") return true; // Loopback / unspecified
    if (trimmed.includes("::ffff:") || trimmed.startsWith("0:0:0:0:0:ffff:")) return true; // IPv4-mapped hex/dotted
    if (trimmed.startsWith("fc") || trimmed.startsWith("fd")) return true; // Unique Local (ULA)
    if (trimmed.startsWith("fe8") || trimmed.startsWith("fe9") || trimmed.startsWith("fea") || trimmed.startsWith("feb")) {
      return true; // Link-local
    }
    if (trimmed.startsWith("ff")) return true; // Multicast
    if (trimmed.startsWith("64:ff9b:") || trimmed.startsWith("100::")) return true; // NAT64 / Discard
    return false;
  }

  return true;
}

export async function assertSafePublicHostname(rawHost: string): Promise<string | null> {
  const host = rawHost.trim().toLowerCase().replace(/\.$/, "");
  if (!host || !HOSTNAME_RE.test(host)) return null;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return null;
  }
  if (net.isIP(host)) return null; // Reject raw IP literals for domain tools
  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length) return null;
    for (const r of records) {
      if (isPrivateIp(r.address)) return null;
    }
    return host;
  } catch {
    return null;
  }
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL | null> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return null;
  }
  if (net.isIP(host)) {
    return isPrivateIp(host) ? null : parsed;
  }
  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length) return null;
    for (const r of records) {
      if (isPrivateIp(r.address)) return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
