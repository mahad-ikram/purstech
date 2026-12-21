import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
const REPO_RE = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
const VALID_ENGINES = new Set(["auto", "spotlight_v3", "cinema_v2", "agency_v7"]);
const VALID_FORMATS = new Set(["short", "long"]);
const VALID_VOICES = new Set(["Puck", "Aoede", "Fenrir", "Leda", "Zephyr", "Kore"]);
const VALID_STYLES = new Set([
  "auto",
  "",
  "neon_scanner",
  "telemetry_vault",
  "viewfinder_matrix",
  "biometric_studio",
  "cad_blueprint_3d",
  "terminal_pulse",
  "glass_dashboard",
  "editorial_spotlight",
]);

/**
 * GET /api/admin/creative/spotlight
 * Protected by proxy.ts (/api/admin/:path*). Returns recent Spotlight v3 runs & current defaults.
 */
export async function GET() {
  try {
    const supabase = createAdminClient();
    const [{ data: items, error }, { data: settings }] = await Promise.all([
      supabase
        .from("cinema_storyboards")
        .select("id, tool_slug, tool_name, video_format, style_theme, voice_id, drive_url, youtube_url, copy_kit_json, created_at")
        .eq("linkedin_template", "spotlight_v3")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("cinema_director_settings")
        .select("default_youtube_template, default_linkedin_template, default_tts_voice, default_video_format")
        .eq("id", "default")
        .maybeSingle(),
    ]);

    if (error) {
      return NextResponse.json({ ok: false, error: "Failed to load spotlight history" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, items: items ?? [], settings: settings ?? null });
  } catch {
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}

/**
 * POST /api/admin/creative/spotlight
 * Saves optional engine/voice defaults and dispatches render-spotlight-v3.yml using Vercel's GITHUB_PAT.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action ?? "dispatch").trim();
    const engine = String(body?.engine ?? "spotlight_v3").trim();
    const videoFormat = String(body?.videoFormat ?? "short").trim();
    const voice = String(body?.voice ?? "Puck").trim();

    if (!VALID_ENGINES.has(engine)) {
      return NextResponse.json({ ok: false, error: "Invalid engine selection." }, { status: 400 });
    }
    if (!VALID_FORMATS.has(videoFormat)) {
      return NextResponse.json({ ok: false, error: "Invalid video format." }, { status: 400 });
    }
    if (!VALID_VOICES.has(voice)) {
      return NextResponse.json({ ok: false, error: "Invalid Gemini TTS voice." }, { status: 400 });
    }

    if (action === "save_defaults") {
      const supabase = createAdminClient();
      const { error } = await supabase
        .from("cinema_director_settings")
        .update({
          default_linkedin_template: engine,
          default_youtube_template: engine,
          default_tts_voice: voice,
          default_video_format: videoFormat,
          updated_at: new Date().toISOString(),
        })
        .eq("id", "default");
      if (error) {
        return NextResponse.json({ ok: false, error: "Failed to save defaults." }, { status: 500 });
      }
      return NextResponse.json({ ok: true, saved: { engine, voice, videoFormat } });
    }

    const slug = String(body?.toolSlug ?? "").trim().toLowerCase();
    const name = String(body?.toolName ?? slug.replace(/-/g, " ")).trim().slice(0, 100);
    const category =
      String(body?.category ?? "utility").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "utility";
    const style = String(body?.style ?? "auto").trim();
    const uploadYouTube = Boolean(body?.uploadYouTube);
    const dryRun = Boolean(body?.dryRun);

    if (!SLUG_RE.test(slug)) {
      return NextResponse.json({ ok: false, error: "Invalid tool slug (lowercase letters, digits, hyphens only)." }, { status: 400 });
    }
    if (!VALID_STYLES.has(style)) {
      return NextResponse.json({ ok: false, error: "Invalid visual style theme." }, { status: 400 });
    }

    // Matches existing Vercel env var GITHUB_PAT used across /api/admin/* routes
    const ghToken = (
      process.env.GITHUB_PAT ||
      process.env.GITHUB_WORKFLOW_TOKEN ||
      process.env.GITHUB_TOKEN ||
      ""
    ).trim();
    const workerRepo = (process.env.VIDEO_WORKER_REPO || "mahad-ikram/purstech-video-worker").trim();

    if (!ghToken) {
      return NextResponse.json({ ok: false, error: "GITHUB_PAT is not configured in Vercel Environment Variables." }, { status: 500 });
    }
    if (!REPO_RE.test(workerRepo)) {
      return NextResponse.json({ ok: false, error: "Invalid VIDEO_WORKER_REPO configuration." }, { status: 500 });
    }

    // Route to the exact GitHub Actions workflow for the selected engine
    const workflowFile =
      engine === "agency_v7"
        ? "render-videos.yml"
        : engine === "cinema_v2"
        ? "render-cinema-v2-lab.yml"
        : "render-spotlight-v3.yml";

    const workflowInputs: Record<string, string> =
      engine === "agency_v7"
        ? { slug, publish_mode: dryRun ? "dry_run" : "scheduled" }
        : engine === "cinema_v2"
        ? { slug, ratios: videoFormat === "long" ? "16x9" : "1x1,9x16", archive_to_drive: String(!dryRun) }
        : {
            slug,
            name,
            category,
            video_format: videoFormat,
            style: style === "auto" ? "" : style,
            voice,
            upload_yt: String(uploadYouTube && videoFormat === "long"),
            dry_run: String(dryRun),
          };

    const ghResp = await fetch(
      `https://api.github.com/repos/${workerRepo}/actions/workflows/${workflowFile}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${ghToken}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ref: "main", inputs: workflowInputs }),
      }
    );

    if (!ghResp.ok) {
      return NextResponse.json(
        { ok: false, error: `GitHub dispatch failed (HTTP ${ghResp.status}). Check GITHUB_PAT workflow scope.` },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true, dispatched: { slug, videoFormat, voice, style } });
  } catch {
    return NextResponse.json({ ok: false, error: "Malformed request payload." }, { status: 400 });
  }
}
