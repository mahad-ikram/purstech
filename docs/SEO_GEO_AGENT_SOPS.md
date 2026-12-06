# PursTech OS — SEO / GEO / SXO Agent v2.0 SOPs

Zero-cost (`$0.00/mo`) operating procedures for PursTech's Maintenance, Editorial, and SEO/GEO agents, adapted from MIT-licensed `claude-seo` deterministic patterns and calibrated to PursTech's Google Search Console data.

## SOP-1: Deterministic SEO Hygiene & Drift Gate (`scripts/seo_qrg_lib.py`)
Runs daily via `.github/workflows/dept-maintenance-audit.yml`:
1. **Cross-Page Fact Consistency (Hard Fail):** Verifies `app/layout.tsx` never contains stale tool counts (`50+` when `70+` tools exist) or false `"no ads"` claims while AdSense is active, and zero tool canonicals use non-`www` hosts (`https://purstech.com`).
2. **Templated Metadata & Truncation Scan:** Flags descriptions that echo the title verbatim + stock CTAs (`Try it free now`), titles `> 65` chars, or descriptions `> 165` chars.
3. **SEO Drift Baseline (`content/seo-drift-baseline.json`):** Compares SHA-256 fingerprints of `(title, description, canonical)` across all 70+ tools to catch silent regressions.
4. **2026 Schema Honesty Gate:** Never invent unverified ratings, review counts, or prices in JSON-LD. Treat `HowTo` (removed Sep 2023) and `FAQPage` (rich results retired May 7, 2026) as non-SERP-feature markup; prioritize `SoftwareApplication` / `WebApplication`, `BreadcrumbList`, and `Article`.

## SOP-2: Free GSC URL Inspection & Index Recovery (`scripts/seo_gsc_inspect.py`)
Runs daily via `GOOGLE_OPS_REFRESH_TOKEN` (`sc-domain:purstech.com`, 2,000 free calls/day):
1. Inspects pending URLs in Supabase `gsc_indexing_queue` plus the canonical `Crawled - currently not indexed` recovery list (`/blog/strong-password-guide`, `/blog/hex-vs-rgb-vs-hsl-color-formats`, `/blog/loan-calculator-with-extra-payments`, `/blog/how-to-compress-images-without-losing-quality`, `/blog/word-count-guide-every-platform`, `/tools/bmi-calculator`).
2. Auto-updates `status` (`indexed` vs `pending_manual_request`) and `inspection_notes` (`coverageState | googleCanonical | lastCrawlTime`) in Supabase so `/admin/seo` reflects real Googlebot state.

## SOP-3: SXO Strike-Zone CTR Optimizer
1. Pulls 28-day GSC query/page pairs with `impressions >= 300`, `position` between `4.0` and `15.5`, and `ctr < 1.0%` into `gsc_opportunities` (`intent_bucket = 'sxo_ctr_rewrite'`).
2. For top Strike-Zone pages (`time-zone-converter`, `compound-interest-calculator`, `age-calculator`, `loan-calculator`), rewrite `<title>` (`<= 60` chars) and `<meta description>` (`<= 155` chars) to highlight unique utility differentiators (charts, inflation adjustment, DST meeting planner, extra-payment savings) rather than generic phrasing.

## SOP-4: QRG Content Quality & Generative AI Citation Gate (`scripts/dept_editorial.py`)
1. Every Pass-2 humanized draft is scored deterministically by `analyse_content_quality()` (Google Sept 2025 QRG §4.6.5/§4.6.6 filler, AI-pattern, information density, and repetition metrics) and `analyse_metadata_pair()`.
2. Final QA score is capped by the deterministic QRG score (`min(llm_score, qrg_overall)`) so an LLM cannot pass filler or templated metadata.
3. Prioritizes high-converting Generative AI formats (comparison roundups, `best-free-*`, `*-alternatives`, and niche browser AI/Webmaster utility guides where PursTech's AI Overview CTR is `7%–26%`).

## SOP-5: Google Discover Eligibility (Feb 2026 Core Update Compliant)
1. **Clean `1280×720` (`16:9`) Hero Image:** Every editorial post must use a unique, high-contrast, zero-text-clutter `1280×720` WebP hero image (`>300,000` pixels) in `public/blog/<slug>.webp`—never rely on the generic `/og-image.png` site logo for Discover-targeted stories.
2. **Large Preview Directive:** Emit `max-image-preview:large` in both `googleBot` and general `robots` metadata, plus structured `ImageObject` (`1280×720`) in `BlogPosting` JSON-LD.
3. **Honest Editorial Headlines (Zero Clickbait):** Per Google's February 2026 Discover Core Update, headlines must capture the essence of the article with concrete specifics—never withhold the topic or exaggerate claims.
4. **Niche-Locked Timeliness:** Only target timely stories inside PursTech's core authority domains (AI tools, browser privacy/WASM, SEO/AdSense, developer & creator workflows).
