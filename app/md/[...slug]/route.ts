import { NextRequest, NextResponse } from "next/server";
import { getAllBlogPosts, getBlogPostBySlug } from "@/lib/blog-registry.server";
import { PURSTECH_TOOL_CATALOG } from "@/lib/distilled-vault";

const BASE_URL = "https://www.purstech.com";
const SAFE_SLUG_RE = /^[a-z0-9-]{1,120}$/;

function mdResponse(markdown: string, status = 200) {
  return new NextResponse(markdown, {
    status,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
      "Content-Signal": "ai-train=yes, search=yes, ai-input=yes",
      "X-Robots-Tag": "noindex, follow",
    },
  });
}

function stripHtmlToMarkdown(raw: string): string {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, "\n## $1\n")
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, "\n### $1\n")
    .replace(/<li[^>]*>(.*?)<\/li>/gi, "- $1\n")
    .replace(/<p[^>]*>(.*?)<\/p>/gi, "$1\n\n")
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, "**$1**")
    .replace(/<code[^>]*>(.*?)<\/code>/gi, "`$1`")
    .replace(/<a[^>]*href=["']((?:https?:\/\/|\/)[^"']+)["'][^>]*>(.*?)<\/a>/gi, "[$2]($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string[] }> }
) {
  const { slug } = await context.params;
  if (!Array.isArray(slug) || slug.length === 0 || slug.length > 2) {
    return mdResponse("# Not Found\n\nUse `/md/index`, `/md/blog/<slug>`, or `/md/tools/<slug>`.", 404);
  }

  // GET /md/index — full Markdown directory for AI agents
  if (slug.length === 1 && slug[0] === "index") {
    const toolLines = PURSTECH_TOOL_CATALOG.map(
      (t) => `- [${t.name}](${BASE_URL}/tools/${t.slug}) ([md](${BASE_URL}/md/tools/${t.slug})): ${t.description}`
    );
    const blogLines = getAllBlogPosts().map(
      (b) => `- [${b.title}](${BASE_URL}/blog/${b.slug}) ([md](${BASE_URL}/md/blog/${b.slug})): ${b.excerpt}`
    );
    const body = [
      "# PursTech — Markdown Index for AI Agents",
      `> Canonical Site: ${BASE_URL}`,
      `> Full llms.txt: ${BASE_URL}/llms.txt`,
      "",
      `## Tools (${toolLines.length} Cataloged)`,
      ...toolLines,
      "",
      `## Blog Guides (${blogLines.length} Articles)`,
      ...blogLines,
    ].join("\n");
    return mdResponse(body);
  }

  // GET /md/blog/<slug>
  if (slug.length === 2 && slug[0] === "blog") {
    const key = slug[1].replace(/\.md$/i, "").toLowerCase();
    if (!SAFE_SLUG_RE.test(key)) return mdResponse("# Invalid slug", 400);
    const post = getBlogPostBySlug(key);
    if (!post) return mdResponse(`# 404 — Blog post '${key}' not found`, 404);

    const faqMd = (post.faqs ?? []).map((f) => `### ${f.q}\n${f.a}`).join("\n\n");
    const relatedMd = (post.relatedTools ?? [])
      .map((t) => `- [${t.name}](${BASE_URL}/tools/${t.slug})`)
      .join("\n");
    const videoLine = post.videoEmbed?.ytUrl
      ? `- **Video Walkthrough:** [${post.videoEmbed.title}](${post.videoEmbed.ytUrl})`
      : "";

    const md = [
      `# ${post.title}`,
      "",
      `- **Canonical URL:** ${BASE_URL}/blog/${post.slug}`,
      `- **Category:** ${post.category}`,
      `- **Updated:** ${post.updatedAt} (${post.readTime})`,
      `- **Summary:** ${post.excerpt}`,
      videoLine,
      "",
      stripHtmlToMarkdown(post.content),
      faqMd ? `\n## Frequently Asked Questions\n\n${faqMd}` : "",
      relatedMd ? `\n## Related Free PursTech Tools\n\n${relatedMd}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return mdResponse(md);
  }

  // GET /md/tools/<slug>
  if (slug.length === 2 && slug[0] === "tools") {
    const key = slug[1].replace(/\.md$/i, "").toLowerCase();
    if (!SAFE_SLUG_RE.test(key)) return mdResponse("# Invalid slug", 400);
    const tool = PURSTECH_TOOL_CATALOG.find((t) => t.slug === key);
    if (!tool) return mdResponse(`# 404 — Tool '${key}' not found`, 404);

    const peers = PURSTECH_TOOL_CATALOG.filter((t) => t.category === tool.category && t.slug !== tool.slug)
      .slice(0, 6)
      .map((t) => `- [${t.name}](${BASE_URL}/tools/${t.slug}): ${t.description}`)
      .join("\n");

    const md = [
      `# ${tool.name} — Free Online Tool`,
      "",
      `- **Canonical URL:** ${BASE_URL}/tools/${tool.slug}`,
      `- **Category:** ${tool.category}`,
      `- **Pricing:** Free ($0.00, no login, no usage limits)`,
      `- **Privacy:** 100% browser-local execution — files never leave the user's device.`,
      "",
      "## Description",
      tool.description,
      peers ? `\n## Related ${tool.category} Tools\n${peers}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return mdResponse(md);
  }

  return mdResponse("# 404 — Not Found\n\nSupported routes: `/md/index`, `/md/blog/<slug>`, `/md/tools/<slug>`.", 404);
}
