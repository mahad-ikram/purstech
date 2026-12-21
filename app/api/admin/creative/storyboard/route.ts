import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const VALID_MODES = ["smart_window", "full_autopilot", "manual_gate"] as const;
const VALID_TEMPLATES = ["cinema_v2", "agency_v7", "spotlight_v3"] as const;
const VALID_ARCS = ["show_first", "hook_proof", "speed_run", "problem_bridge"] as const;
const VALID_LIGHTING = [
  "violet_top_cyan_bot",
  "cyan_top_violet_bot",
  "center_indigo_halo",
  "aurora_diagonal",
] as const;
const VALID_TEXTURES = ["micro_dots", "fine_grid", "pure_obsidian"] as const;
const VALID_AUDIO_MOODS = ["dm9_obsidian", "am9_midnight", "fm9_kinetic"] as const;
const VALID_ORB_STYLES = ["liquid_sphere", "orbital_rings", "prism_pulse"] as const;
const ROTATIONAL_VOICES = [
  "en-US-AndrewNeural", // Male
  "en-US-AvaNeural",    // Female
  "en-US-BrianNeural",  // Male
  "en-US-EmmaNeural",   // Female
] as const;
const VALID_VOICES = [...ROTATIONAL_VOICES, "none"] as const;

function pickNextRotationalVoice(recentVoiceIds: string[]): string {
  const last = recentVoiceIds.find((v) => (ROTATIONAL_VOICES as readonly string[]).includes(v));
  if (!last) return ROTATIONAL_VOICES[0];
  const idx = (ROTATIONAL_VOICES as readonly string[]).indexOf(last);
  return ROTATIONAL_VOICES[(idx + 1) % ROTATIONAL_VOICES.length];
}

type ApprovalMode = (typeof VALID_MODES)[number];
type VideoTemplate = (typeof VALID_TEMPLATES)[number];

interface ToolCatalogEntry {
  slug: string;
  name: string;
  category: string;
  hookHint: string;
  recommendedYt: VideoTemplate;
  recommendedLi: VideoTemplate;
}

const TOOL_CATALOG: ToolCatalogEntry[] = [
  {
    slug: "image-to-excel",
    name: "Image to Excel OCR",
    category: "Data & OCR",
    hookHint: "Screenshot to clean .xlsx locally via WASM — zero server uploads",
    recommendedYt: "cinema_v2",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "background-remover",
    name: "AI Background Remover",
    category: "Local AI & Vision",
    hookHint: "Studio cutouts in-browser with local WebGPU/WASM — zero credits",
    recommendedYt: "agency_v7",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "json-to-excel",
    name: "JSON to Excel Converter",
    category: "Developer Data",
    hookHint: "Flatten nested API payloads into styled Excel sheets instantaneously",
    recommendedYt: "cinema_v2",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "pdf-merger",
    name: "Private PDF Merger",
    category: "Document Privacy",
    hookHint: "Combine confidential contracts locally — bytes never leave RAM",
    recommendedYt: "agency_v7",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "exif-remover",
    name: "EXIF Metadata Stripper",
    category: "Privacy & Security",
    hookHint: "Strip hidden GPS coordinates & camera serials before posting photos",
    recommendedYt: "agency_v7",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "tailwind-converter",
    name: "CSS to Tailwind v4 Studio",
    category: "Frontend Dev",
    hookHint: "Translate legacy CSS stylesheets to clean Tailwind v4 utility classes",
    recommendedYt: "cinema_v2",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "image-compressor",
    name: "Lossless Image Compressor",
    category: "Web Performance",
    hookHint: "Shrink PNG/JPG/WebP by 75% right in Chrome with zero upload queue",
    recommendedYt: "agency_v7",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "jwt-decoder",
    name: "Offline JWT Debugger",
    category: "Dev Security",
    hookHint: "Inspect production auth tokens locally without leaking secrets to web servers",
    recommendedYt: "cinema_v2",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "qr-generator",
    name: "Vector SVG QR Studio",
    category: "Brand & Print",
    hookHint: "Export crisp print-ready SVG QR codes with zero tracking redirects",
    recommendedYt: "agency_v7",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "markdown-to-pdf",
    name: "Markdown to PDF Studio",
    category: "Docs & Writing",
    hookHint: "Turn technical READMEs and specs into clean publication PDFs in 1 click",
    recommendedYt: "cinema_v2",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "svg-optimizer",
    name: "SVG Code Optimizer",
    category: "Frontend Dev",
    hookHint: "Cut bloated Figma SVG exports by 60% without losing crispness",
    recommendedYt: "cinema_v2",
    recommendedLi: "cinema_v2",
  },
  {
    slug: "pdf-to-images",
    name: "Local PDF to PNG/JPG",
    category: "Document Privacy",
    hookHint: "Render 300 DPI slides and pages locally without uploading client decks",
    recommendedYt: "agency_v7",
    recommendedLi: "cinema_v2",
  },
];

function getFullToolCatalog(): ToolCatalogEntry[] {
  const bySlug = new Map<string, ToolCatalogEntry>(TOOL_CATALOG.map((t) => [t.slug, t]));
  try {
    const vaultPath = path.join(process.cwd(), "lib", "distilled-vault.ts");
    if (fs.existsSync(vaultPath)) {
      const raw = fs.readFileSync(vaultPath, "utf-8");
      const blockRe = /\{[^{}]*["']?slug["']?\s*:\s*["']([^"']+)["'][^{}]*\}/g;
      let m: RegExpExecArray | null;
      while ((m = blockRe.exec(raw)) !== null) {
        const slug = sanitizeSlug(m[1]);
        if (!slug || bySlug.has(slug)) continue;
        const block = m[0];
        const nameMatch = /["']?name["']?\s*:\s*["']([^"']+)["']/.exec(block);
        const catMatch = /["']?category["']?\s*:\s*["']([^"']+)["']/.exec(block);
        const descMatch = /["']?description["']?\s*:\s*["']([^"']+)["']/.exec(block);
        const cat = catMatch ? catMatch[1] : "Browser Utility";
        const isMass = /image|pdf|qr|video|audio|calc/i.test(slug + " " + cat);
        bySlug.set(slug, {
          slug,
          name: nameMatch ? nameMatch[1] : titleCaseSlug(slug),
          category: cat,
          hookHint: descMatch ? descMatch[1].slice(0, 120) : "100% client-side execution — zero uploads, zero logins",
          recommendedYt: isMass ? "agency_v7" : "cinema_v2",
          recommendedLi: "cinema_v2",
        });
      }
    }
  } catch {
    // Fallback to curated TOOL_CATALOG if filesystem read is unavailable
  }
  return Array.from(bySlug.values());
}

interface StoryboardRow {
  id: string;
  tool_slug: string;
  tool_name: string;
  status: string;
  approval_mode_at_creation: string;
  auto_approve_at: string | null;
  youtube_template: VideoTemplate;
  linkedin_template: VideoTemplate;
  template_rationale: string;
  selection_reason: string;
  arc_id: string;
  lighting_id: string;
  texture_id: string;
  audio_mood: string;
  orb_style: string;
  storyboard_json: Record<string, unknown>;
  youtube_title: string;
  youtube_description: string;
  youtube_cta: string;
  linkedin_caption: string;
  linkedin_first_comment: string;
  ratios: string;
  drive_url: string | null;
  created_at: string;
  updated_at: string;
}

function pickNonRepeating<T extends string>(pool: readonly T[], recentValues: string[]): T {
  const recentSet = new Set(recentValues.slice(0, Math.max(1, pool.length - 1)));
  const fresh = pool.filter((v) => !recentSet.has(v));
  const candidates = fresh.length > 0 ? fresh : [...pool];
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^\/?tools\//i, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function titleCaseSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function clampEnum<T extends string>(val: unknown, valid: readonly T[], fallback: T): T {
  return typeof val === "string" && (valid as readonly string[]).includes(val) ? (val as T) : fallback;
}

async function dispatchGitHubRender(row: StoryboardRow): Promise<{ ok: boolean; detail: string }> {
  const pat = process.env.GITHUB_PAT?.trim();
  const repo = process.env.PURSTECH_VIDEO_REPO?.trim() || "mahad-ikram/purstech-video-worker";
  if (!pat) {
    return { ok: false, detail: "GITHUB_PAT is not configured on Vercel." };
  }

  const dispatches: Array<{ workflow: string; inputs: Record<string, string> }> = [];
  const wantsCinemaV2 = row.youtube_template === "cinema_v2" || row.linkedin_template === "cinema_v2";
  const wantsAgencyV7 = row.youtube_template === "agency_v7" || row.linkedin_template === "agency_v7";

  if (wantsCinemaV2) {
    const ratioList: string[] = [];
    if (row.youtube_template === "cinema_v2") ratioList.push("9x16");
    if (row.linkedin_template === "cinema_v2") ratioList.push("1x1");
    dispatches.push({
      workflow: "render-cinema-v2-lab.yml",
      inputs: {
        slug: row.tool_slug,
        ratios: ratioList.length > 0 ? ratioList.join(",") : row.ratios || "9x16,1x1",
        storyboard_id: row.id,
        arc_id: row.arc_id,
        lighting_id: row.lighting_id,
        audio_mood: row.audio_mood,
        archive_to_drive: "true",
      },
    });
  }

  if (wantsAgencyV7) {
    dispatches.push({
      workflow: "render-videos.yml",
      inputs: {
        slug: row.tool_slug,
      },
    });
  }

  const results: string[] = [];
  for (const job of dispatches) {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/actions/workflows/${job.workflow}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${pat}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": "2022-11-28",
        },
        body: JSON.stringify({ ref: "main", inputs: job.inputs }),
      }
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        ok: false,
        detail: `GitHub dispatch failed for ${job.workflow} (HTTP ${res.status}): ${errText.slice(0, 180)}`,
      };
    }
    results.push(job.workflow);
  }

  return { ok: true, detail: `Dispatched ${results.join(" + ")}` };
}

async function generatePlanWithGemini(args: {
  tool: ToolCatalogEntry;
  recentSlugs: string[];
  defaultArc: string;
  defaultLighting: string;
  defaultTexture: string;
  defaultAudio: string;
  defaultOrb: string;
  defaultVoice: string;
  selectionReason: string;
}) {
  const {
    tool,
    recentSlugs,
    defaultArc,
    defaultLighting,
    defaultTexture,
    defaultAudio,
    defaultOrb,
    defaultVoice,
    selectionReason,
  } = args;

  const fallbackStoryboard: Record<string, unknown> = {
    slug: tool.slug,
    tool_name: tool.name,
    hook_eyebrow: "100% LOCAL · ZERO UPLOADS",
    form_title: tool.name,
    form_field_1_label: "INPUT FILE",
    form_field_1_value: `${tool.slug.replace(/-/g, "_")}_sample`,
    form_field_2_label: "PROCESSING ENGINE",
    form_field_2_value: "Browser WASM · Offline",
    form_cta: `Run ${tool.name}`,
    instant_output_badge: "DONE IN 0.8s",
    instant_output_text: `${tool.name} complete — 0 bytes sent to cloud`,
    beam_tokens: ["ZERO UPLOAD", "NO SIGNUP", "LOCAL WASM"],
    contour_claims: [
      ["Zero", "Uploads"],
      ["Instant", "Browser"],
      ["Forever", "Free"],
    ],
    demo_window_title: `purstech.com/tools/${tool.slug}`,
    demo_rows: [
      ["Client RAM", "Processed Locally", "0 KB Sent"],
      ["Account Gate", "None Required", "Instant"],
      ["Export Speed", "Sub-Second", "Verified"],
    ],
    spotlight_title: tool.name,
    spotlight_sub: tool.hookHint,
    bridge_left: "No Cloud Queue",
    bridge_right: "Pure Local Speed",
    code_horizon_lines: [
      `const result = await purstech.run("${tool.slug}", file);`,
      `assert(network.bytesUploaded === 0); // 100% private`,
      `downloadLocal(result.blob, "${tool.slug}-output");`,
    ],
    outro_positioning: "78+ Private Browser Utilities · Zero Signups",
    voice_id: defaultVoice,
    voiceover_script: `Still uploading private files to slow online converters? Meet ${tool.name} on PursTech. ${tool.hookHint} — right inside your browser with zero uploads and zero paywalls. Try it free right now at purstech.com, link is right below!`,
  };

  const fallbackPlan = {
    youtube_template: tool.recommendedYt,
    linkedin_template: tool.recommendedLi,
    template_rationale:
      tool.recommendedYt === "agency_v7"
        ? "YouTube Shorts benefits from Agency v7 fast voiceover hook for mass consumer utility; LinkedIn converts better with Cinema v2 silent obsidian craft."
        : "Both YouTube Shorts and LinkedIn technical audiences respond best to Cinema v2's quiet-luxury obsidian UI showcase.",
    selection_reason: selectionReason,
    arc_id: defaultArc,
    lighting_id: defaultLighting,
    texture_id: defaultTexture,
    audio_mood: defaultAudio,
    orb_style: defaultOrb,
    storyboard_json: fallbackStoryboard,
    youtube_title: `Stop Uploading Private Files — Free ${tool.name} in Your Browser`,
    youtube_description: `${tool.hookHint}.\n\nTry ${tool.name} free (no login, no server uploads): https://www.purstech.com/tools/${tool.slug}\n\n#purstech #webtools #privacy #productivity #shorts`,
    youtube_cta: `Try ${tool.name} free at purstech.com/tools/${tool.slug} — zero login`,
    linkedin_caption: `Most online "${tool.name}" sites upload your files to a random server, throttle your speed, and hit you with a paywall.\n\nWe built ${tool.name} on PursTech to run 100% inside your browser using local WebAssembly.\n\n• 0 bytes uploaded to any server\n• Sub-second local output\n• No account, no watermark, no daily limit\n\nLink in the first comment so you can bookmark it for your team.`,
    linkedin_first_comment: `Direct tool link (100% free & client-side): https://www.purstech.com/tools/${tool.slug}`,
    geminiStatus: "fallback" as "live" | "fallback",
    geminiError: "",
  };

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return { ...fallbackPlan, geminiError: "GEMINI_API_KEY not set on Vercel" };

  const prompt = [
    `You are the Head Creative Director for PursTech (https://www.purstech.com — 78+ free client-side browser tools, 0 uploads, 0 signups).`,
    `Plan a fresh, non-repetitive 24-second video campaign for tool: "${tool.name}" (slug: "${tool.slug}", category: "${tool.category}", angle: "${tool.hookHint}").`,
    `Recently published slugs to contrast against: ${recentSlugs.slice(0, 6).join(", ") || "none"}.`,
    `Use these pre-selected non-repeating DNA defaults unless you have a stronger fit from the exact allowed enums:`,
    `- arc_id (one of ${JSON.stringify(VALID_ARCS)}): prefer "${defaultArc}"`,
    `- lighting_id (one of ${JSON.stringify(VALID_LIGHTING)}): prefer "${defaultLighting}"`,
    `- texture_id (one of ${JSON.stringify(VALID_TEXTURES)}): prefer "${defaultTexture}"`,
    `- audio_mood (one of ${JSON.stringify(VALID_AUDIO_MOODS)}): prefer "${defaultAudio}"`,
    `- orb_style (one of ${JSON.stringify(VALID_ORB_STYLES)}): prefer "${defaultOrb}"`,
    `Also route templates independently for YouTube Shorts and LinkedIn:`,
    `- "cinema_v2": ElevenLabs-inspired silent obsidian 3D product film (best for LinkedIn mute-autoplay, B2B/dev tools, visual craft).`,
    `- "agency_v7": Fast kinetic voiceover + hook Short (best for mass-market YouTube Shorts discovery).`,
    `Return STRICT JSON with exact keys:`,
    `{`,
    `  "youtube_template": "cinema_v2" | "agency_v7",`,
    `  "linkedin_template": "cinema_v2" | "agency_v7",`,
    `  "template_rationale": "1 concise sentence explaining YT vs LI template choice",`,
    `  "selection_reason": "1 concise sentence explaining why this tool now",`,
    `  "arc_id": "...", "lighting_id": "...", "texture_id": "...", "audio_mood": "...", "orb_style": "...",`,
    `  "youtube_title": "<=70 chars punchy title",`,
    `  "youtube_description": "2-3 lines + https://www.purstech.com/tools/${tool.slug} + 4 hashtags",`,
    `  "youtube_cta": "short pinned comment CTA",`,
    `  "linkedin_caption": "sharp founder-style LinkedIn post (no link in body, mention link in first comment)",`,
    `  "linkedin_first_comment": "Direct free tool link: https://www.purstech.com/tools/${tool.slug}",`,
    `  "storyboard_json": {`,
    `    "hook_eyebrow": "<=30 chars UPPERCASE cold-feed scroll stopper",`,
    `    "form_title": "<=28 chars",`,
    `    "form_field_1_label": "<=18 chars", "form_field_1_value": "<=32 chars",`,
    `    "form_field_2_label": "<=18 chars", "form_field_2_value": "<=32 chars",`,
    `    "form_cta": "<=22 chars",`,
    `    "instant_output_badge": "<=16 chars", "instant_output_text": "<=46 chars",`,
    `    "beam_tokens": ["SHORT1", "SHORT2", "SHORT3"],`,
    `    "contour_claims": [["Word1", "Accent1"], ["Word2", "Accent2"], ["Word3", "Accent3"]],`,
    `    "demo_window_title": "purstech.com/tools/${tool.slug}",`,
    `    "demo_rows": [["Col1", "Col2", "Col3"], ["Col1", "Col2", "Col3"], ["Col1", "Col2", "Col3"]],`,
    `    "spotlight_title": "<=28 chars", "spotlight_sub": "<=62 chars",`,
    `    "bridge_left": "<=22 chars", "bridge_right": "<=22 chars",`,
    `    "code_horizon_lines": ["line1 <=56 chars", "line2 <=56 chars", "line3 <=56 chars"],`,
    `    "outro_positioning": "<=48 chars",`,
    `    "voiceover_script": "Energetic 42-50 word spoken narrator script for a 22-second product video: punchy 1-sentence hook -> concrete benefit of ${tool.name} running 100% locally in the browser -> warm approachable CTA inviting viewers to try it free at purstech.com"`,
    `  }`,
    `}`,
  ].join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${
        process.env.GEMINI_TEXT_MODEL || "gemini-2.5-flash"
      }:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.75 },
        }),
      }
    );
    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      return { ...fallbackPlan, geminiError: `Gemini HTTP ${res.status}: ${errBody.slice(0, 140)}` };
    }
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== "string" || !rawText.trim()) {
      const finishReason = String(data?.candidates?.[0]?.finishReason || "EMPTY_CANDIDATE");
      return { ...fallbackPlan, geminiError: `Gemini returned no text (${finishReason})` };
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const sbObj =
      parsed.storyboard_json && typeof parsed.storyboard_json === "object"
        ? { ...fallbackStoryboard, ...(parsed.storyboard_json as Record<string, unknown>), slug: tool.slug, tool_name: tool.name, voice_id: defaultVoice }
        : fallbackStoryboard;

    return {
      youtube_template: clampEnum(parsed.youtube_template, VALID_TEMPLATES, fallbackPlan.youtube_template),
      linkedin_template: clampEnum(parsed.linkedin_template, VALID_TEMPLATES, fallbackPlan.linkedin_template),
      template_rationale:
        typeof parsed.template_rationale === "string" && parsed.template_rationale.trim()
          ? parsed.template_rationale.trim()
          : fallbackPlan.template_rationale,
      selection_reason:
        typeof parsed.selection_reason === "string" && parsed.selection_reason.trim()
          ? parsed.selection_reason.trim()
          : selectionReason,
      arc_id: clampEnum(parsed.arc_id, VALID_ARCS, defaultArc as (typeof VALID_ARCS)[number]),
      lighting_id: clampEnum(parsed.lighting_id, VALID_LIGHTING, defaultLighting as (typeof VALID_LIGHTING)[number]),
      texture_id: clampEnum(parsed.texture_id, VALID_TEXTURES, defaultTexture as (typeof VALID_TEXTURES)[number]),
      audio_mood: clampEnum(parsed.audio_mood, VALID_AUDIO_MOODS, defaultAudio as (typeof VALID_AUDIO_MOODS)[number]),
      orb_style: clampEnum(parsed.orb_style, VALID_ORB_STYLES, defaultOrb as (typeof VALID_ORB_STYLES)[number]),
      storyboard_json: sbObj,
      youtube_title:
        typeof parsed.youtube_title === "string" && parsed.youtube_title.trim()
          ? parsed.youtube_title.trim()
          : fallbackPlan.youtube_title,
      youtube_description:
        typeof parsed.youtube_description === "string" && parsed.youtube_description.trim()
          ? parsed.youtube_description.trim()
          : fallbackPlan.youtube_description,
      youtube_cta:
        typeof parsed.youtube_cta === "string" && parsed.youtube_cta.trim()
          ? parsed.youtube_cta.trim()
          : fallbackPlan.youtube_cta,
      linkedin_caption:
        typeof parsed.linkedin_caption === "string" && parsed.linkedin_caption.trim()
          ? parsed.linkedin_caption.trim()
          : fallbackPlan.linkedin_caption,
      linkedin_first_comment:
        typeof parsed.linkedin_first_comment === "string" && parsed.linkedin_first_comment.trim()
          ? parsed.linkedin_first_comment.trim()
          : fallbackPlan.linkedin_first_comment,
      geminiStatus: "live" as const,
      geminiError: "",
    };
  } catch (err) {
    return { ...fallbackPlan, geminiError: `Gemini exception: ${String(err).slice(0, 140)}` };
  }
}

async function getOrInitSettings(supabase: ReturnType<typeof createAdminClient>) {
  const { data } = await supabase
    .from("cinema_director_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  if (data) return data;

  const defaults = {
    id: "default",
    approval_mode: "smart_window" as ApprovalMode,
    review_window_hours: 4,
    default_youtube_template: "auto",
    default_linkedin_template: "auto",
  };
  await supabase.from("cinema_director_settings").upsert(defaults, { onConflict: "id" });
  return defaults;
}

async function promoteDueSmartWindowRows(supabase: ReturnType<typeof createAdminClient>) {
  const nowIso = new Date().toISOString();
  const { data: dueRows } = await supabase
    .from("cinema_storyboards")
    .select("*")
    .eq("status", "pending_review")
    .not("auto_approve_at", "is", null)
    .lte("auto_approve_at", nowIso)
    .limit(2);

  const promoted: string[] = [];
  if (!Array.isArray(dueRows) || dueRows.length === 0) return promoted;

  for (const row of dueRows as StoryboardRow[]) {
    // Atomic conditional claim prevents race conditions with hourly GitHub Actions cron or manual click
    const { data: claimed } = await supabase
      .from("cinema_storyboards")
      .update({ status: "rendering", updated_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", "pending_review")
      .select("*")
      .maybeSingle();

    if (!claimed) continue;

    const dispatch = await dispatchGitHubRender(claimed as StoryboardRow);
    if (!dispatch.ok) {
      await supabase
        .from("cinema_storyboards")
        .update({ status: "failed", updated_at: new Date().toISOString() })
        .eq("id", row.id);
    } else {
      const wantsCinemaV2 =
        claimed.youtube_template === "cinema_v2" || claimed.linkedin_template === "cinema_v2";
      if (!wantsCinemaV2) {
        await supabase
          .from("cinema_storyboards")
          .update({ status: "rendered", updated_at: new Date().toISOString() })
          .eq("id", row.id);
      }
      promoted.push(row.id);
    }
  }
  return promoted;
}

export async function GET() {
  try {
    const supabase = createAdminClient();
    const settings = await getOrInitSettings(supabase);

    const autoPromotedIds =
      settings.approval_mode === "smart_window" ? await promoteDueSmartWindowRows(supabase) : [];

    const { data: storyboards, error } = await supabase
      .from("cinema_storyboards")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(25);

    if (error) {
      return NextResponse.json(
        {
          error: error.message,
          needsMigration: error.message.includes("cinema_storyboards"),
          settings,
          storyboards: [],
        },
        { status: 200 }
      );
    }

    return NextResponse.json({
      settings,
      storyboards: storyboards || [],
      autoPromotedIds,
      catalog: getFullToolCatalog().map((t) => ({ slug: t.slug, name: t.name, category: t.category })),
      enums: {
        arcs: VALID_ARCS,
        lighting: VALID_LIGHTING,
        textures: VALID_TEXTURES,
        audioMoods: VALID_AUDIO_MOODS,
        orbStyles: VALID_ORB_STYLES,
      },
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action || "");
    const supabase = createAdminClient();

    if (action === "set_mode") {
      const mode = clampEnum(body.approval_mode, VALID_MODES, "smart_window");
      const rawHours = Number(body.review_window_hours ?? 4);
      const reviewHours = Number.isFinite(rawHours) ? Math.min(48, Math.max(1, Math.round(rawHours))) : 4;

      const { data, error } = await supabase
        .from("cinema_director_settings")
        .upsert(
          {
            id: "default",
            approval_mode: mode,
            review_window_hours: reviewHours,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        )
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, settings: data });
    }

    if (action === "auto_plan" || action === "plan_tool") {
      const settings = await getOrInitSettings(supabase);

      const [{ data: recentSbs }, { data: recentUgc }] = await Promise.all([
        supabase
          .from("cinema_storyboards")
          .select("tool_slug, arc_id, lighting_id, texture_id, audio_mood, orb_style, storyboard_json")
          .order("created_at", { ascending: false })
          .limit(12),
        supabase
          .from("ugc_video_queue")
          .select("tool_slug")
          .order("created_at", { ascending: false })
          .limit(12),
      ]);

      const sbList = Array.isArray(recentSbs) ? recentSbs : [];
      const ugcList = Array.isArray(recentUgc) ? recentUgc : [];
      const recentSlugs = [
        ...sbList.map((r) => String(r.tool_slug || "")),
        ...ugcList.map((r) => String(r.tool_slug || "")),
      ].filter(Boolean);

      const fullCatalog = getFullToolCatalog();
      const requestedSlug = action === "plan_tool" ? sanitizeSlug(String(body.tool_slug || "")) : "";
      let chosenTool: ToolCatalogEntry;
      let selectionReason: string;

      if (requestedSlug) {
        const found = fullCatalog.find((t) => t.slug === requestedSlug);
        chosenTool = found || {
          slug: requestedSlug,
          name: titleCaseSlug(requestedSlug),
          category: "Browser Utility",
          hookHint: "100% client-side execution — zero uploads, zero logins",
          recommendedYt: "cinema_v2",
          recommendedLi: "cinema_v2",
        };
        selectionReason = `Manually selected /tools/${chosenTool.slug} for targeted Gemini storyboarding.`;
      } else {
        const recentSet = new Set([
          ...sbList.slice(0, 8).map((r) => String(r.tool_slug || "")),
          ...ugcList.slice(0, 8).map((r) => String(r.tool_slug || "")),
        ].filter(Boolean));
        const unfeatured = fullCatalog.filter((t) => !recentSet.has(t.slug));
        chosenTool = unfeatured.length > 0 ? unfeatured[0] : fullCatalog[0];
        selectionReason =
          unfeatured.length > 0
            ? `Auto-selected /tools/${chosenTool.slug} (${chosenTool.category}) because it has not been featured in the last ${recentSet.size} videos across Cinema v2 & YouTube.`
            : `Rotated back to high-converting flagship /tools/${chosenTool.slug} with fresh visual & audio DNA.`;
      }

      const defaultArc = pickNonRepeating(VALID_ARCS, sbList.map((r) => String(r.arc_id || "")));
      const defaultLighting = pickNonRepeating(VALID_LIGHTING, sbList.map((r) => String(r.lighting_id || "")));
      const defaultTexture = pickNonRepeating(VALID_TEXTURES, sbList.map((r) => String(r.texture_id || "")));
      const defaultAudio = pickNonRepeating(VALID_AUDIO_MOODS, sbList.map((r) => String(r.audio_mood || "")));
      const defaultOrb = pickNonRepeating(VALID_ORB_STYLES, sbList.map((r) => String(r.orb_style || "")));
      const recentVoices = sbList.map((r) => {
        const sj = r.storyboard_json as Record<string, unknown> | null;
        return typeof sj?.voice_id === "string" ? sj.voice_id : "";
      }).filter(Boolean);
      const defaultVoice = pickNextRotationalVoice(recentVoices);

      const plan = await generatePlanWithGemini({
        tool: chosenTool,
        recentSlugs,
        defaultArc,
        defaultLighting,
        defaultTexture,
        defaultAudio,
        defaultOrb,
        defaultVoice,
        selectionReason,
      });

      const mode = (settings.approval_mode || "smart_window") as ApprovalMode;
      const windowHours = Number(settings.review_window_hours || 4);
      const autoApproveAt =
        mode === "smart_window" ? new Date(Date.now() + windowHours * 3600 * 1000).toISOString() : null;

      const initialStatus = mode === "full_autopilot" ? "rendering" : "pending_review";
      const ratios =
        plan.youtube_template === "cinema_v2" && plan.linkedin_template === "cinema_v2"
          ? "9x16,1x1"
          : plan.youtube_template === "cinema_v2"
          ? "9x16"
          : plan.linkedin_template === "cinema_v2"
          ? "1x1"
          : "none";

      const { data: inserted, error: insertErr } = await supabase
        .from("cinema_storyboards")
        .insert({
          tool_slug: chosenTool.slug,
          tool_name: chosenTool.name,
          status: initialStatus,
          approval_mode_at_creation: mode,
          auto_approve_at: autoApproveAt,
          youtube_template: plan.youtube_template,
          linkedin_template: plan.linkedin_template,
          template_rationale: plan.template_rationale,
          selection_reason: plan.selection_reason,
          arc_id: plan.arc_id,
          lighting_id: plan.lighting_id,
          texture_id: plan.texture_id,
          audio_mood: plan.audio_mood,
          orb_style: plan.orb_style,
          storyboard_json: plan.storyboard_json,
          youtube_title: plan.youtube_title,
          youtube_description: plan.youtube_description,
          youtube_cta: plan.youtube_cta,
          linkedin_caption: plan.linkedin_caption,
          linkedin_first_comment: plan.linkedin_first_comment,
          ratios,
        })
        .select("*")
        .single();

      if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 });

      let dispatchNote = "";
      let finalRow = inserted;
      if (mode === "full_autopilot" && inserted) {
        const dispatch = await dispatchGitHubRender(inserted as StoryboardRow);
        dispatchNote = dispatch.detail;
        if (!dispatch.ok) {
          const { data: failedRow } = await supabase
            .from("cinema_storyboards")
            .update({ status: "failed", updated_at: new Date().toISOString() })
            .eq("id", inserted.id)
            .select("*")
            .single();
          if (failedRow) finalRow = failedRow;
        } else if (inserted.youtube_template !== "cinema_v2" && inserted.linkedin_template !== "cinema_v2") {
          const { data: doneRow } = await supabase
            .from("cinema_storyboards")
            .update({ status: "rendered", updated_at: new Date().toISOString() })
            .eq("id", inserted.id)
            .select("*")
            .single();
          if (doneRow) finalRow = doneRow;
        }
      }

      return NextResponse.json({
        ok: true,
        storyboard: finalRow,
        dispatchedImmediately: mode === "full_autopilot",
        dispatchNote,
        geminiStatus: plan.geminiStatus,
        geminiError: plan.geminiError,
      });
    }

    if (action === "update_plan") {
      const id = String(body.id || "");
      if (!id) return NextResponse.json({ error: "Missing storyboard id" }, { status: 400 });

      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (body.youtube_template) patch.youtube_template = clampEnum(body.youtube_template, VALID_TEMPLATES, "cinema_v2");
      if (body.linkedin_template) patch.linkedin_template = clampEnum(body.linkedin_template, VALID_TEMPLATES, "cinema_v2");
      if (body.arc_id) patch.arc_id = clampEnum(body.arc_id, VALID_ARCS, "show_first");
      if (body.lighting_id) patch.lighting_id = clampEnum(body.lighting_id, VALID_LIGHTING, "violet_top_cyan_bot");
      if (body.texture_id) patch.texture_id = clampEnum(body.texture_id, VALID_TEXTURES, "micro_dots");
      if (body.audio_mood) patch.audio_mood = clampEnum(body.audio_mood, VALID_AUDIO_MOODS, "dm9_obsidian");
      if (body.orb_style) patch.orb_style = clampEnum(body.orb_style, VALID_ORB_STYLES, "liquid_sphere");
      if (typeof body.youtube_title === "string") patch.youtube_title = body.youtube_title;
      if (typeof body.youtube_description === "string") patch.youtube_description = body.youtube_description;
      if (typeof body.youtube_cta === "string") patch.youtube_cta = body.youtube_cta;
      if (typeof body.linkedin_caption === "string") patch.linkedin_caption = body.linkedin_caption;
      if (typeof body.linkedin_first_comment === "string") patch.linkedin_first_comment = body.linkedin_first_comment;
      if (body.storyboard_json && typeof body.storyboard_json === "object") {
        patch.storyboard_json = body.storyboard_json;
      }

      if (body.youtube_template || body.linkedin_template) {
        const { data: existing } = await supabase
          .from("cinema_storyboards")
          .select("youtube_template, linkedin_template")
          .eq("id", id)
          .maybeSingle();
        const ytTpl = String(patch.youtube_template || existing?.youtube_template || "cinema_v2");
        const liTpl = String(patch.linkedin_template || existing?.linkedin_template || "cinema_v2");
        const nextRatios: string[] = [];
        if (ytTpl === "cinema_v2") nextRatios.push("9x16");
        if (liTpl === "cinema_v2") nextRatios.push("1x1");
        patch.ratios = nextRatios.length > 0 ? nextRatios.join(",") : "none";
      }

      const { data, error } = await supabase
        .from("cinema_storyboards")
        .update(patch)
        .eq("id", id)
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, storyboard: data });
    }

    if (action === "approve_and_render") {
      const id = String(body.id || "");
      if (!id) return NextResponse.json({ error: "Missing storyboard id" }, { status: 400 });

      // Atomic conditional claim: prevents duplicate GitHub Actions dispatches on double-click or cron race
      const { data: claimed, error: claimErr } = await supabase
        .from("cinema_storyboards")
        .update({ status: "rendering", updated_at: new Date().toISOString() })
        .eq("id", id)
        .in("status", ["pending_review", "approved", "failed", "skipped", "rendered"])
        .select("*")
        .maybeSingle();

      if (claimErr) return NextResponse.json({ error: claimErr.message }, { status: 500 });
      if (!claimed) {
        return NextResponse.json(
          { error: "This storyboard is already rendering or was not found." },
          { status: 409 }
        );
      }

      const dispatch = await dispatchGitHubRender(claimed as StoryboardRow);
      if (!dispatch.ok) {
        const { data: failedRow } = await supabase
          .from("cinema_storyboards")
          .update({ status: "failed", updated_at: new Date().toISOString() })
          .eq("id", id)
          .select("*")
          .single();
        return NextResponse.json({ error: dispatch.detail, storyboard: failedRow }, { status: 502 });
      }

      const wantsCinemaV2 =
        claimed.youtube_template === "cinema_v2" || claimed.linkedin_template === "cinema_v2";
      let finalClaimed = claimed;
      if (!wantsCinemaV2) {
        // Legacy render-videos.yml has no storyboard_id callback; mark rendered so row doesn't hang in 'rendering'
        const { data: doneRow } = await supabase
          .from("cinema_storyboards")
          .update({ status: "rendered", updated_at: new Date().toISOString() })
          .eq("id", id)
          .select("*")
          .single();
        if (doneRow) finalClaimed = doneRow;
      }

      return NextResponse.json({ ok: true, detail: dispatch.detail, storyboard: finalClaimed });
    }

    if (action === "promote_due") {
      const promoted = await promoteDueSmartWindowRows(supabase);
      return NextResponse.json({ ok: true, promoted });
    }

    if (action === "skip") {
      const id = String(body.id || "");
      if (!id) return NextResponse.json({ error: "Missing storyboard id" }, { status: 400 });
      const { data, error } = await supabase
        .from("cinema_storyboards")
        .update({ status: "skipped", auto_approve_at: null, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, storyboard: data });
    }

    if (action === "delete") {
      const id = String(body.id || "");
      if (!id) return NextResponse.json({ error: "Missing storyboard id" }, { status: 400 });
      const { error } = await supabase.from("cinema_storyboards").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
