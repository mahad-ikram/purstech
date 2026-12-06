# PursTech OS — Official Tool & Blog Structure SOP (v1.0)

Mandatory architectural blueprint for every human developer and autonomous agent (`Editorial & Content`, `Product & Tool R&D`, `Maintenance & SEO/GEO`) creating or upgrading pages on `https://www.purstech.com`.

## Part A: Mandatory 9-Section Tool Page Anatomy (`app/tools/<slug>/`)

Every tool must include `page.tsx` (Server Component metadata + JSON-LD) and `client.tsx` (`"use client"` interactive UI):

### `page.tsx` Rules
1. **Metadata (`<= 60` char `<title>`, `<= 155` char `<meta description>`):** Lock the primary head keyword in the first 35 characters of `title`. Zero title-echoing descriptions or stock CTAs (`seo_qrg_lib.py` = `0` flags).
2. **Canonical & Robots:** `alternates: { canonical: "/tools/<slug>" }` (relative to `metadataBase: https://www.purstech.com`) and structured `robots` object.
3. **2026 Schema Honesty Gate:** Emit `SoftwareApplication` (or `WebApplication`) + `BreadcrumbList` JSON-LD using only verified facts (`price: "0"`, `isAccessibleForFree: true`). Never invent fake star ratings or review counts; do not rely on retired `HowTo` or `FAQPage` rich results.

### `client.tsx` Mandatory 9 Sections (Top to Bottom)
1. **Header & Hero:** Sticky PursTech navbar, privacy pill (`100% Browser-Local · Zero Uploads`), clear `<h1>`, and 1-sentence value prop. Call `useTrackTool("<slug>", "<category>")` with **both** arguments (`slug`, `category`).
2. **Interactive Tool Workspace:** Instant client-side execution, realistic pre-loaded sample data, clear error states, safe clipboard `try/catch`, and formula/XSS/chunking guards where applicable.
3. **Display Ad Slot:** `<AdSlot slot="1704266115" variant="display" />` placed cleanly below the primary tool output (never blocking controls).
4. **How to Use This Tool (`4 Quick Steps`):** 4 numbered, scannable step cards (`1`–`4`) explaining the exact workflow.
5. **Reference / Comparison Matrix (`<table>`):** 1 structured HTML `<table>` with real specs, format trade-offs, or standards data (critical for Google AI Overviews & Bing Copilot citations).
6. **Mini Editorial Guide (`150–250` words):** Practical engineering context, real-world use cases, or limitations—zero AI clichés, zero copy-pasted boilerplate.
7. **Frequently Asked Questions (`4–5` items):** Native `<details>/<summary>` accordion answering real user search queries.
8. **Related Guides & Tutorials + Related Free Tools:** At least `1–2` contextual `/blog/<slug>` cards plus `5` `/tools/<slug>` cards for internal link equity.
9. **E-E-A-T Attribution & Full Trust Footer:** `"Engineered & Verified by Mahad Ikram"` attribution bar + full 7-link footer (`/tools`, `/blog`, `/about`, `/contact`, `/privacy`, `/terms`, `/disclaimer`) with `70+` accurate tool count.

### 8-Surface Atomic Registration (Enforced by `scripts/sync_registries.py`)
Register every new tool slug across all 6 surfaces before pushing:
1. `app/client.tsx`
2. `app/tools/client.tsx`
3. `app/categories/[slug]/page.tsx`
4. `app/sitemap.ts`
5. `lib/distilled-vault.ts`
6. `public/llms.txt`
Then refresh `content/seo-drift-baseline.json` and verify `npx tsc --noEmit`, `python3 scripts/sync_registries.py`, and `python3 scripts/seo_gsc_inspect.py` all exit `0`.

## Part B: Mandatory 7-Section Blog Post Anatomy (`app/blog/data.ts`)

Every blog post must pass `seo_qrg_lib.analyse_content_quality()` at **`>= 90/100`**, `0` filler/AI-pattern flags, and `app/sitemap.ts` parity:

1. **Metadata:** High-CTR `title` (`<= 62` chars), `excerpt` (`<= 155` chars), `publishedISO`/`updatedISO`, `keywords`, `relatedTools` (`3`), and `relatedPosts` (`2–3`).
2. **Direct-Answer Intro Capsule (`40–60` words):** Immediately answers the target query in plain prose for Featured Snippets & AI Overviews.
3. **Citeable Comparison or Benchmark `<table>`:** At least `4–7` rows of concrete specs, timings, sizes, or tool comparisons (proven `7%–26%` CTR in Generative AI).
4. **Worked Example / Practical Playbook:** Concrete numbers, commands, or step-by-step instructions (`600–1,400` total words).
5. **Common Pitfalls / Trade-Offs Section:** Specific edge cases or mistakes practitioners hit in production (never generic boilerplate).
6. **`5` Real FAQs:** Structured `faqs: { q, a }[]` array.
7. **Sitemap Registration:** Add slug to `BLOG_SLUGS` and `NEW_BLOG_SLUGS` in `app/sitemap.ts` and update `BLOG_REV`.

## Part C: Site-Wide Header & Footer Consistency Rule (Mandatory)
- **Unified Top Navbar (Exact Links):** Left `PursTech` logo + Right `All Tools` (`/tools`), `Blog` (`/blog`), `About` (`/about`), `Contact` (`/contact`), plus one contextual purple pill CTA:
  - **On Tool pages:** Purple pill points to **`Guides 📖`** (`/blog`), with breadcrumb `Home › Tools › <Category> › <Tool>`.
  - **On Blog pages:** Purple pill points to **`70+ Free Tools ⚡`** (`/tools`), with breadcrumb `Home › Blog › <Post>`.
- **Unified Footer (100% Identical Across All Pages):** `70+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.` + 7 trust links (`/tools`, `/blog`, `/about`, `/contact`, `/privacy`, `/terms`, `/disclaimer`) + `© 2026 PursTech · Engineered by Mahad Ikram. All rights reserved.`
