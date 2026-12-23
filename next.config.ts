import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // non-www → www redirect is handled by Vercel at the domain level.
  // Change purstech.com redirect type from "307 Temporary" to "308 Permanent"
  // in Vercel Dashboard → Domains. No duplicate rule needed here.

  images: {
    // Restrict Next.js Image Optimization to verified HTTPS hosts
    remotePatterns: [
      { protocol: "https", hostname: "www.purstech.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "cdn.pixabay.com" },
      { protocol: "https", hostname: "pixabay.com" },
    ],
  },

  async headers() {
    return [
      {
        // Global security & 2026 AI Content-Signal headers (AdSense & WASM safe)
        source: "/(.*)",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Signal", value: "ai-train=yes, search=yes, ai-input=yes" },
          { key: "Link", value: '<https://www.purstech.com/.well-known/ard.json>; rel="ard"' },
        ],
      },
      {
        source: "/ads.txt",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=3600" },
        ],
      },
      {
        source: "/.well-known/:path*.json",
        headers: [
          { key: "Content-Type", value: "application/json; charset=utf-8" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Vary", value: "Origin" },
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=3600" },
        ],
      },
      {
        source: "/llms.txt",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=3600" },
        ],
      },
      {
        source: "/admin",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store, no-cache, must-revalidate" },
          { key: "Content-Signal", value: "ai-train=no, search=no, ai-input=no" },
        ],
      },
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store, no-cache, must-revalidate" },
          { key: "Content-Signal", value: "ai-train=no, search=no, ai-input=no" },
        ],
      },
      {
        source: "/admin-sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/admin" },
        ],
      },
      {
        source: "/admin-manifest.webmanifest",
        headers: [
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=3600" },
        ],
      },
    ];
  },
  // ── 301 redirects for renamed blog slugs (preserve Google indexing) ───────
  async redirects() {
    return [
      // Removed `-2025` year suffix from blog slugs to keep URLs timeless.
      // Old URLs were indexed by Google — these permanent redirects preserve
      // link equity and prevent 404s for any external backlinks.
      {
        source:      "/blog/best-free-json-formatter-tools-2025",
        destination: "/blog/best-free-json-formatter-tools",
        permanent:   true,  // 308 (Google treats same as 301)
      },
      {
        source:      "/blog/strong-password-guide-2025",
        destination: "/blog/strong-password-guide",
        permanent:   true,
      },
      {
        source:      "/blog/free-seo-tools-that-work-2025",
        destination: "/blog/free-seo-tools-that-work",
        permanent:   true,
      },

      // ── Old category URL pattern → unified /categories/ (added 6 Jul 2026) ──
      // The June URL unification changed all internal links to /categories/,
      // but Google still remembers old /category/* URLs — they were 404ing
      // (visible in GSC coverage). This preserves them permanently.
      {
        source:      "/category/:slug",
        destination: "/categories/:slug",
        permanent:   true,  // 308
      },

      // ── Ghost tool URLs from GSC 404 report (added 6 Jul 2026) ──────────
      // Old/variant slugs Google crawled in May that never matched real
      // routes. Redirect each to its closest live tool.
      {
        source:      "/tools/compound-interest",
        destination: "/tools/compound-interest-calculator",
        permanent:   true,
      },
      {
        source:      "/tools/readability-score",
        destination: "/tools/readability-checker",
        permanent:   true,
      },
      {
        source:      "/word-counter",
        destination: "/tools/word-counter",
        permanent:   true,
      },
      {
        source:      "/word-to-pdf",
        destination: "/tools/word-to-pdf",
        permanent:   true,
      },
      {
        source:      "/tools/plagiarism-checker",
        destination: "/tools/grammar-checker",  // closest live cousin
        permanent:   true,
      },
      {
        source:      "/tools/timestamp-converter",
        destination: "/tools/time-zone-converter",
        permanent:   true,
      },
      {
        source:      "/tools/date-calculator",
        destination: "/tools/age-calculator",
        permanent:   true,
      },
    ];
  },

  // ── Turbopack (Next.js 16 default bundler) ────────────────────────────────
  // Empty config silences the hard build error:
  //   "webpack config present but no turbopack config"
  // Turbopack handles WebAssembly natively — no additional rules needed for
  // @imgly/background-removal (ONNX Runtime loads WASM at browser runtime,
  // not at build time, so no bundler WASM config is required).
  // Guarantee Vercel serverless bundles include per-slug editorial & media JSONs (never public/blog/)
  outputFileTracingIncludes: {
    "/blog": ["./content/editorial-drafts/**/*", "./content/blog-media/**/*"],
    "/blog/[slug]": ["./content/editorial-drafts/**/*", "./content/blog-media/**/*"],
    "/md/[...slug]": ["./content/editorial-drafts/**/*", "./content/blog-media/**/*"],
    "/sitemap.xml": ["./content/editorial-drafts/**/*", "./content/blog-media/**/*"],
    "/api/admin/os/blog-media": ["./content/editorial-drafts/**/*", "./content/blog-media/**/*"],
  },

  turbopack: {},

  // ── webpack (fallback — only runs when Next.js is started with --webpack) ─
  // asyncWebAssembly + layers enable WASM module bundling for ONNX Runtime.
  // Kept here for local --webpack dev mode; Turbopack ignores this block.
  webpack: (config) => {
    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
      layers: true,
    };
    return config;
  },
};

export default nextConfig;
