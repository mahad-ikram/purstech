# PursTech — 80+ Free Browser-Local Utilities & Remote MCP Server

**Live Site:** [https://www.purstech.com](https://www.purstech.com)  
**Remote MCP Endpoint (Streamable HTTP, Zero-Auth):** `https://www.purstech.com/api/mcp`  
**Official MCP Registry:** `io.github.mahad-ikram/purstech-mcp` (`v1.4.1`)

PursTech is a privacy-first suite of **80+ free, 100% browser-local website utilities** across **9 categories** (Print & Packaging CAD dielines, 5,145-color D50 Pantone/CMYK conversion, Amazon FNSKU & GS1 Digital Link barcodes, prepress TAC QC, PDF, Image, AI, Developer, SEO, Finance, Text, and Security), paired with a **zero-auth remote MCP server** exposing **10 callable read-only tools** for AI agents.

---

## What MCP Executes Remotely vs. What Runs Locally in Your Browser

| Surface | Count | Where It Runs | Data & Privacy Model |
| :--- | :---: | :--- | :--- |
| **Remote MCP Server** (`/api/mcp`) | **10 callable tools** | Stateless in-memory on Vercel (`purstech.com/api/mcp`) | Accepts text/number JSON-RPC arguments only; processed in-memory and never stored or logged. No file uploads. |
| **Website Utilities** (`/tools/*`) | **80+ browser tools** | 100% locally in your browser (Canvas, WebAssembly, ONNX) | Files (PDFs, images, artwork, CSVs) never leave your device. Zero server uploads, zero sign-up. |

---

## Remote MCP Server (`v1.4.1`)

Connect any MCP-compatible client (Claude Desktop, Claude Code, Cursor, Codex, ChatGPT, or custom agents) directly over **Streamable HTTP** with zero API keys or sign-up:

### Claude Code
```bash
claude mcp add --transport http purstech https://www.purstech.com/api/mcp
```

### Claude Desktop / Cursor (`mcp.json`)
```json
{
  "mcpServers": {
    "purstech": {
      "type": "http",
      "url": "https://www.purstech.com/api/mcp"
    }
  }
}
```

### Codex (`config.toml`)
```toml
[mcp_servers.purstech]
url = "https://www.purstech.com/api/mcp"
```

### Exposed MCP Capabilities
- **10 Callable Read-Only, Idempotent Tools:**
  - `find_purstech_tool` — Search the 80+ browser-local website utilities by keyword, practitioner synonym (`dieline`, `TAC`, `FNSKU`, `EXIF`, `C2PA`, `shrink`, etc.), and optional category (`print`, `pdf`, `image`, `dev`, `seo`, `finance`, `text`, `security`, `ai`).
  - `get_purstech_tool_details` — Retrieve canonical URL, category hub, remote-MCP vs. browser-local privacy guarantee, and related utilities for any tool slug.
  - `ask_purstech_guide` — Retrieve verified technical guidance (SynthID/C2PA, AdSense Low Value Content, prepress TAC limits, GS1 Sunrise 2027, ONNX browser AI).
  - `calculate_packaging_specs` — Preliminary folding-carton, corrugated box, or stand-up pouch outer dimensions, estimated flat blank/web size, Bobst creasing matrix, B1/SRA3 press-sheet yield, and explicit formula assumptions (verify against converter CAD/KLD dieline before tooling).
  - `convert_cmyk_to_rgb_hex` — Approximate uncalibrated screen sRGB/HEX conversion (non-ICC, not for contract press proofing) with Total Area Coverage (TAC 300% coated / 240% uncoated) checks.
  - `calculate_print_bleed` — PDF TrimBox, BleedBox, SafeBox in mm/pt and raster pixel dimensions at target DPI.
  - `calculate_percentage` — Deterministic `percent_of`, `percent_change`, and `percent_off` calculator.
  - `format_json` — Validate and pretty-print or minify JSON statelessly in-memory (32 KB cap, max nesting depth 20).
  - `convert_timezone` — Strict ISO-8601 conversion to any valid IANA timezone (explicitly flags when timezone-less input is interpreted as UTC).
  - `parse_cron` — Validate and explain standard 5-field Unix/Vixie cron expressions (UTC, including DOM/DOW OR semantics) and macros (`@hourly`–`@yearly`).
- **3 Resources + 1 Resource Template:** `purstech://catalog/tools`, `purstech://catalog/print-packaging`, `purstech://specs/mcp-server-card`, and `purstech://tools/{slug}`.
- **2 Prompts:** `packaging_prepress_checklist` and `find_privacy_tool`.
- **Security & Abuse Controls:** 64 KB hard request cap, strict finite-number, type & regex validation, `additionalProperties: false` runtime enforcement, prompt-argument control-character stripping, and per-IP sliding-window rate limiting (60 req/min with HTTP `429` + `Retry-After`).

### Agentic Discovery Manifests
- **ARD 1.0 Manifest:** `https://www.purstech.com/.well-known/ard.json`
- **MCP Server Card (SEP-2127):** `https://www.purstech.com/.well-known/mcp/server-card.json`
- **A2A Agent Card:** `https://www.purstech.com/.well-known/agent-card.json`
- **LLMs Documentation:** `https://www.purstech.com/llms.txt`
- **Chrome WebMCP:** Enabled on `https://www.purstech.com` via declarative form attributes and imperative tool registration.

---

## Local Development & Environment Setup

Create a `.env.local` file in the project root (never commit it — it's gitignored) and configure Production variables on Vercel under **Project → Settings → Environment Variables**.

```bash
# ── Supabase (database + admin data) ──────────────────────────────
NEXT_PUBLIC_SUPABASE_URL=your-project-url.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key

# ── Chrome WebMCP Origin Trial (public Config variable) ───────────
NEXT_PUBLIC_WEBMCP_ORIGIN_TRIAL_TOKEN=your-origin-trial-token

# ── Admin panel auth (HMAC-signed session) ────────────────────────
ADMIN_USERNAME=choose-a-username
ADMIN_PASSWORD=choose-a-strong-password
ADMIN_SESSION_SECRET=long-random-string-for-signing-cookies
```

**Never expose the service-role key or any secret in `NEXT_PUBLIC_*` vars** — only public browser config values (such as the anon key or Chrome Origin Trial token) belong in `NEXT_PUBLIC_*`.

```bash
npm install
npm run dev      # http://localhost:3000
```
