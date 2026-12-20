import fs from "node:fs";
import path from "node:path";
import { BLOG_POSTS } from "@/app/blog/data";
import { PURSTECH_TOOL_CATALOG } from "@/lib/distilled-vault";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface BlogVideoEmbed {
  videoId: string;
  ytUrl: string;
  title: string;
  thumbnailUrl: string;
  uploadDateISO: string;
  durationISO?: string;
  orientation: "16:9" | "9:16";
}

export interface BlogMediaSidecar {
  slug: string;
  heroImage?: string;
  heroAlt?: string;
  heroSource?: "in_house_ui" | "in_house_runware" | "in_house_vector" | "pixabay" | "legacy";
  infographicImage?: string;
  infographicAlt?: string;
  relatedToolSlug?: string;
  videoEmbed?: BlogVideoEmbed | null;
  discoverScore?: number;
  updatedISO?: string;
}

export interface UnifiedBlogPost {
  title: string;
  seoTitle?: string;
  seoDescription?: string;
  slug: string;
  excerpt: string;
  category: string;
  readTime: string;
  publishedAt: string;
  updatedAt: string;
  publishedISO: string;
  updatedISO: string;
  content: string;
  faqs: { q: string; a: string }[];
  keywords: string[];
  relatedTools: { name: string; slug: string; icon: string }[];
  relatedPosts?: string[];
  heroImage?: string;
  heroAlt?: string;
  heroSource?: BlogMediaSidecar["heroSource"];
  infographicImage?: string;
  infographicAlt?: string;
  videoEmbed?: BlogVideoEmbed | null;
  discoverScore?: number;
  source: "static" | "editorial_draft";
}

export interface BlogSummaryCard {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  publishedAt: string;
  publishedISO: string;
  heroImage?: string;
  heroAlt?: string;
  keywords: string[];
  hasVideo: boolean;
}

const SAFE_SLUG_RE = /^[a-z0-9-]{2,120}$/;
const SAFE_YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const DRAFTS_DIR = path.join(process.cwd(), "content", "editorial-drafts");
const MEDIA_DIR = path.join(process.cwd(), "content", "blog-media");

// ─── JSON-LD XSS Escape Helper ────────────────────────────────────────────────

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

// ─── Safe Markdown → HTML Converter (with deterministic H2 IDs for TOC) ──────

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^(\/[a-zA-Z0-9/_#?=&.%-]*|https?:\/\/[^\s"'<>]+)$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function renderInlineMarkdown(raw: string): string {
  let out = escapeHtml(raw);
  // Inline code
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // Italic
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");
  // Links [text](href)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, href: string) => {
    const safe = sanitizeHref(href);
    if (!safe) return label;
    const isExt = safe.startsWith("http");
    return isExt
      ? `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`
      : `<a href="${safe}">${label}</a>`;
  });
  return out;
}

function slugifyHeading(text: string, seen: Set<string>): string {
  const base =
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 64) || "section";
  let id = base;
  let n = 2;
  while (seen.has(id)) {
    id = `${base}-${n++}`;
  }
  seen.add(id);
  return id;
}

export function markdownToSafeHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  const seenIds = new Set<string>();
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    // Fenced code block
    if (line.startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(escapeHtml(lines[i]));
        i++;
      }
      i++; // skip closing fence
      html.push(`<pre><code>${codeLines.join("\n")}</code></pre>`);
      continue;
    }

    // Headings
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      const rawTitle = h2[1].trim();
      const id = slugifyHeading(rawTitle, seenIds);
      html.push(`<h2 id="${id}">${renderInlineMarkdown(rawTitle)}</h2>`);
      i++;
      continue;
    }
    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      html.push(`<h3>${renderInlineMarkdown(h3[1].trim())}</h3>`);
      i++;
      continue;
    }

    // Markdown table
    if (line.startsWith("|") && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      const parseRow = (r: string) =>
        r
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => renderInlineMarkdown(c.trim()));
      const headers = parseRow(line);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(parseRow(lines[i].trim()));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
        .join("")}</tbody>`;
      html.push(`<div class="overflow-x-auto my-6"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInlineMarkdown(lines[i].trim().replace(/^[-*]\s+/, ""))}</li>`);
        i++;
      }
      html.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${renderInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ""))}</li>`);
        i++;
      }
      html.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // Blockquote
    if (line.startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(renderInlineMarkdown(lines[i].trim().replace(/^>\s?/, "")));
        i++;
      }
      html.push(`<blockquote><p>${qLines.join(" ")}</p></blockquote>`);
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const pLines: string[] = [renderInlineMarkdown(line)];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{2,3}\s+|[-*]\s+|\d+\.\s+|>\s?|```|\|)/.test(lines[i].trim())
    ) {
      pLines.push(renderInlineMarkdown(lines[i].trim()));
      i++;
    }
    html.push(`<p>${pLines.join(" ")}</p>`);
  }

  return html.join("\n");
}

// ─── Media Sidecars Loader (Per-Slug Atomic JSON) ────────────────────────────

function loadMediaSidecars(): Record<string, BlogMediaSidecar> {
  const out: Record<string, BlogMediaSidecar> = {};
  if (!fs.existsSync(MEDIA_DIR)) return out;
  for (const file of fs.readdirSync(MEDIA_DIR)) {
    if (!file.endsWith(".json")) continue;
    const slug = file.slice(0, -5);
    if (!SAFE_SLUG_RE.test(slug)) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(MEDIA_DIR, file), "utf-8")) as BlogMediaSidecar;
      if (raw.videoEmbed && !SAFE_YT_ID_RE.test(String(raw.videoEmbed.videoId || ""))) {
        raw.videoEmbed = null;
      }
      out[slug] = { ...raw, slug };
    } catch {
      // Ignore malformed sidecar safely
    }
  }
  return out;
}

// ─── Tool Hydration Helper ───────────────────────────────────────────────────

const CATEGORY_ICONS: Record<string, string> = {
  Developer: "💻",
  Image: "🖼️",
  PDF: "📄",
  SEO: "🔍",
  Text: "✍️",
  Finance: "💰",
  Security: "🔐",
  AI: "🤖",
};

function resolveRelatedTools(slugs: string[]): { name: string; slug: string; icon: string }[] {
  const out: { name: string; slug: string; icon: string }[] = [];
  const seen = new Set<string>();
  for (const s of slugs) {
    if (!s || seen.has(s)) continue;
    const found = PURSTECH_TOOL_CATALOG.find((t) => t.slug === s);
    if (found) {
      seen.add(s);
      out.push({
        name: found.name,
        slug: found.slug,
        icon: CATEGORY_ICONS[found.category] ?? "⚡",
      });
    }
  }
  return out;
}

function resolveLatestIso(publishedISO: string, ...candidates: (string | undefined)[]): string {
  const pubMs = Date.parse(publishedISO);
  let bestIso = publishedISO;
  let bestMs = Number.isNaN(pubMs) ? 0 : pubMs;
  for (const c of candidates) {
    if (!c) continue;
    const ms = Date.parse(c);
    if (!Number.isNaN(ms) && ms > bestMs) {
      bestMs = ms;
      bestIso = c;
    }
  }
  return bestIso;
}

function formatReadableDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "December 2026";
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function estimateReadTime(text: string): string {
  const words = text.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(3, Math.round(words / 220));
  return `${mins} min read`;
}

// ─── Editorial Drafts Loader (qa_score >= 85 only; data.ts wins on collision) ─

interface RawEditorialDraft {
  slug?: string;
  title?: string;
  meta_description?: string;
  target_gsc_query?: string;
  category?: string;
  cover_image?: string | null;
  related_tool_slug?: string | null;
  faqs?: { q?: string; a?: string }[];
  markdown_body?: string;
  qa_score?: number;
  generated_at?: string;
}

function loadApprovedDrafts(existingSlugs: Set<string>, mediaMap: Record<string, BlogMediaSidecar>): UnifiedBlogPost[] {
  if (!fs.existsSync(DRAFTS_DIR)) return [];
  const results: UnifiedBlogPost[] = [];

  for (const file of fs.readdirSync(DRAFTS_DIR)) {
    if (!file.endsWith(".json")) continue;
    try {
      const draft = JSON.parse(fs.readFileSync(path.join(DRAFTS_DIR, file), "utf-8")) as RawEditorialDraft;
      const slug = String(draft.slug || file.slice(0, -5)).trim().toLowerCase();
      if (!SAFE_SLUG_RE.test(slug) || existingSlugs.has(slug)) continue;
      if (Number(draft.qa_score ?? 0) < 85) continue;
      if (!draft.title || !draft.markdown_body) continue;

      const iso = draft.generated_at && !Number.isNaN(Date.parse(draft.generated_at))
        ? draft.generated_at
        : new Date("2026-12-11T00:00:00Z").toISOString();

      const sidecar = mediaMap[slug];
      const htmlContent = markdownToSafeHtml(draft.markdown_body);
      const toolCandidates = [
        ...(sidecar?.relatedToolSlug ? [sidecar.relatedToolSlug] : []),
        ...(draft.related_tool_slug ? [draft.related_tool_slug] : []),
        ...[...draft.markdown_body.matchAll(/\/tools\/([a-z0-9-]+)/g)].map((m) => m[1]),
      ];

      const faqs = (draft.faqs ?? [])
        .filter((f) => f && f.q && f.a)
        .map((f) => ({ q: String(f.q), a: String(f.a) }));

      const updatedISO = resolveLatestIso(iso, sidecar?.updatedISO);

      results.push({
        slug,
        title: String(draft.title).trim(),
        excerpt: String(draft.meta_description || draft.title).trim(),
        category: String(draft.category || "Guides & Tutorials"),
        readTime: estimateReadTime(htmlContent),
        publishedAt: formatReadableDate(iso),
        updatedAt: formatReadableDate(updatedISO),
        publishedISO: iso,
        updatedISO,
        content: htmlContent,
        faqs,
        keywords: draft.target_gsc_query ? [String(draft.target_gsc_query)] : [slug.replace(/-/g, " ")],
        relatedTools: resolveRelatedTools(toolCandidates).slice(0, 4),
        heroImage: sidecar?.heroImage || draft.cover_image || undefined,
        heroAlt: sidecar?.heroAlt || String(draft.title).trim(),
        heroSource: sidecar?.heroSource || (draft.cover_image ? "pixabay" : undefined),
        infographicImage: sidecar?.infographicImage,
        infographicAlt: sidecar?.infographicAlt,
        videoEmbed: sidecar?.videoEmbed ?? null,
        discoverScore: sidecar?.discoverScore,
        source: "editorial_draft",
      });
    } catch {
      // Skip unreadable draft safely
    }
  }
  return results;
}

// ─── Public Server-Only Registry API ─────────────────────────────────────────

export function getAllBlogPosts(): UnifiedBlogPost[] {
  const mediaMap = loadMediaSidecars();
  const staticSlugs = new Set<string>(Object.keys(BLOG_POSTS));

  const staticPosts: UnifiedBlogPost[] = Object.values(BLOG_POSTS).map((p) => {
    const sidecar = mediaMap[p.slug];
    const extraTools = sidecar?.relatedToolSlug ? resolveRelatedTools([sidecar.relatedToolSlug]) : [];
    const mergedTools = [...p.relatedTools];
    for (const et of extraTools) {
      if (!mergedTools.some((t) => t.slug === et.slug)) mergedTools.push(et);
    }
    const updatedISO = resolveLatestIso(p.publishedISO, p.updatedISO, sidecar?.updatedISO);
    const updatedAt = updatedISO === p.updatedISO ? p.updatedAt : formatReadableDate(updatedISO);
    return {
      ...p,
      updatedISO,
      updatedAt,
      heroImage: sidecar?.heroImage || p.heroImage,
      heroAlt: sidecar?.heroAlt || p.heroAlt || p.title,
      heroSource: sidecar?.heroSource || (p.heroImage?.startsWith("/blog-images/") ? "legacy" : "pixabay"),
      infographicImage: sidecar?.infographicImage,
      infographicAlt: sidecar?.infographicAlt,
      videoEmbed: sidecar?.videoEmbed ?? null,
      discoverScore: sidecar?.discoverScore,
      relatedTools: mergedTools,
      source: "static",
    };
  });

  const draftPosts = loadApprovedDrafts(staticSlugs, mediaMap);
  return [...staticPosts, ...draftPosts].sort(
    (a, b) => Date.parse(b.publishedISO) - Date.parse(a.publishedISO)
  );
}

export function getAllBlogSummaries(): BlogSummaryCard[] {
  return getAllBlogPosts().map((p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    category: p.category,
    readTime: p.readTime,
    publishedAt: p.publishedAt,
    publishedISO: p.publishedISO,
    heroImage: p.heroImage,
    heroAlt: p.heroAlt,
    keywords: p.keywords,
    hasVideo: Boolean(p.videoEmbed?.videoId),
  }));
}

export function getAllBlogSlugs(): string[] {
  return getAllBlogPosts().map((p) => p.slug);
}

export function getBlogPostBySlug(slug: string): UnifiedBlogPost | null {
  if (!SAFE_SLUG_RE.test(slug)) return null;
  return getAllBlogPosts().find((p) => p.slug === slug) ?? null;
}

export function getBlogMediaManifest(): Record<string, BlogMediaSidecar> {
  return loadMediaSidecars();
}
