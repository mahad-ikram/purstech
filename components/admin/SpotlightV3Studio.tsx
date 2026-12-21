"use client";

import React, { useEffect, useState } from "react";

type EngineId = "auto" | "spotlight_v3" | "cinema_v2" | "agency_v7";
type VideoFormat = "short" | "long";
type VoiceId = "Puck" | "Aoede" | "Fenrir" | "Leda" | "Zephyr" | "Kore";
type PlatformTab = "youtube" | "linkedin" | "instagram" | "facebook";

interface CopyKit {
  youtube?: { title?: string; description?: string; first_comment?: string; tags?: string[] };
  linkedin?: { title?: string; body?: string; alt_text?: string; first_comment?: string };
  instagram?: { caption?: string; hashtags?: string[]; first_comment?: string };
  facebook?: { title?: string; description?: string; first_comment?: string };
}

interface SpotlightItem {
  id: string;
  tool_slug: string;
  tool_name: string;
  video_format?: VideoFormat;
  style_theme?: string;
  voice_id?: string;
  drive_url?: string | null;
  youtube_url?: string | null;
  copy_kit_json?: string | null;
}

const ENGINES: { id: EngineId; label: string; desc: string; badge: string }[] = [
  { id: "auto", label: "Auto Router", desc: "Spotlight v3 → Cinema v2 → Agency v7", badge: "SMART" },
  { id: "spotlight_v3", label: "Spotlight v3", desc: "Rotating dark styles + Gemini TTS + Long-Form", badge: "NEW" },
  { id: "cinema_v2", label: "Cinema v2", desc: "Editorial 1:1 / 9:16 / 16:9 storyboards", badge: "LIVE" },
  { id: "agency_v7", label: "Agency v7", desc: "Classic high-velocity UGC Shorts queue", badge: "LIVE" },
];

const VOICES: { id: VoiceId; tone: string; vibe: string }[] = [
  { id: "Puck", tone: "Male · Upbeat", vibe: "Creator Energy" },
  { id: "Aoede", tone: "Female · Breezy", vibe: "Warm & Smooth" },
  { id: "Fenrir", tone: "Male · Bold", vibe: "Promo Hype" },
  { id: "Leda", tone: "Female · Bright", vibe: "Design Savvy" },
  { id: "Zephyr", tone: "Bright · Crisp", vibe: "Tutorial Clear" },
  { id: "Kore", tone: "Female · Firm", vibe: "Founder Tone" },
];

const STYLES = [
  { id: "neon_scanner", name: "Neon Laser", swatch: "from-[#6C3AFF] to-[#00D4FF]" },
  { id: "telemetry_vault", name: "Telemetry Vault", swatch: "from-[#10B981] to-[#00D4FF]" },
  { id: "viewfinder_matrix", name: "QR Viewfinder", swatch: "from-[#00D4FF] to-[#10B981]" },
  { id: "biometric_studio", name: "Biometric Studio", swatch: "from-[#10B981] to-[#6C3AFF]" },
  { id: "cad_blueprint_3d", name: "3D CAD Blueprint", swatch: "from-[#00D4FF] to-[#F59E0B]" },
  { id: "terminal_pulse", name: "Terminal Pulse", swatch: "from-[#00D4FF] to-[#6C3AFF]" },
  { id: "glass_dashboard", name: "Glass Dashboard", swatch: "from-[#10B981] to-[#F59E0B]" },
  { id: "editorial_spotlight", name: "Editorial Meter", swatch: "from-[#6C3AFF] to-[#F59E0B]" },
];

const SAMPLE_COPY_KIT: CopyKit = {
  youtube: {
    title: "Fix It Fast With Background Remover on PursTech #Shorts",
    description: "Remove backgrounds free in your browser. Zero sign-up.\nhttps://www.purstech.com/tools/background-remover",
    first_comment: "Try it free right here: https://www.purstech.com/tools/background-remover",
  },
  linkedin: {
    title: "Quick win: Background Remover free in your browser",
    body: "Stop fighting slow editors for a simple cutout. Runs free right in your browser on PursTech.",
    alt_text: "Dark-mode motion video showing PursTech Background Remover tool.",
    first_comment: "Direct link: https://www.purstech.com/tools/background-remover",
  },
  instagram: {
    caption: "Daily design problem solved in seconds. Try it free on PursTech.com!",
    hashtags: ["#PursTech", "#FreeTools", "#DesignTips", "#Reels"],
    first_comment: "Link in bio — which tool should we spotlight tomorrow?",
  },
  facebook: {
    title: "Background Remover — Instant Free Browser Tool",
    description: "Clean cutouts in seconds with no sign-up or watermarks.",
    first_comment: "Open free: https://www.purstech.com/tools/background-remover",
  },
};

export interface SpotlightV3StudioProps {
  initialCopyKit?: CopyKit;
  onDispatched?: () => void;
}

export default function SpotlightV3Studio({ initialCopyKit, onDispatched }: SpotlightV3StudioProps) {
  const [engine, setEngine] = useState<EngineId>("spotlight_v3");
  const [videoFormat, setVideoFormat] = useState<VideoFormat>("short");
  const [voice, setVoice] = useState<VoiceId>("Puck");
  const [style, setStyle] = useState<string>("auto");
  const [toolSlug, setToolSlug] = useState<string>("background-remover");
  const [uploadYouTube, setUploadYouTube] = useState<boolean>(true);
  const [dryRun, setDryRun] = useState<boolean>(false);
  const [platform, setPlatform] = useState<PlatformTab>("youtube");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingDefaults, setSavingDefaults] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [liveCopyKit, setLiveCopyKit] = useState<CopyKit>(initialCopyKit ?? SAMPLE_COPY_KIT);
  const [latestItem, setLatestItem] = useState<SpotlightItem | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/creative/spotlight")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.ok) return;
        if (data.settings) {
          if (data.settings.default_linkedin_template) setEngine(data.settings.default_linkedin_template as EngineId);
          if (data.settings.default_tts_voice) setVoice(data.settings.default_tts_voice as VoiceId);
          if (data.settings.default_video_format) setVideoFormat(data.settings.default_video_format as VideoFormat);
        }
        const first: SpotlightItem | undefined = data.items?.[0];
        if (first) {
          setLatestItem(first);
          if (first.copy_kit_json) {
            try {
              const parsed = JSON.parse(first.copy_kit_json);
              if (parsed?.copy_kit) setLiveCopyKit(parsed.copy_kit);
            } catch {
              /* keep fallback sample kit */
            }
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleCopy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      /* ignore clipboard denial */
    }
  }

  async function handleSaveDefaults() {
    setSavingDefaults(true);
    setStatusMsg(null);
    try {
      const resp = await fetch("/api/admin/creative/spotlight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_defaults", engine, videoFormat, voice }),
      });
      const data = await resp.json();
      setStatusMsg(
        resp.ok && data?.ok
          ? { ok: true, text: `Saved defaults: engine=${engine}, voice=${voice}, format=${videoFormat}.` }
          : { ok: false, text: data?.error || "Failed to save defaults." }
      );
    } catch {
      setStatusMsg({ ok: false, text: "Network error saving defaults." });
    } finally {
      setSavingDefaults(false);
    }
  }

  async function handleRun() {
    setBusy(true);
    setStatusMsg(null);
    try {
      const resp = await fetch("/api/admin/creative/spotlight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "dispatch", engine, videoFormat, voice, style, toolSlug, uploadYouTube, dryRun }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setStatusMsg({ ok: false, text: data?.error || "Dispatch failed." });
      } else {
        setStatusMsg({ ok: true, text: `Dispatched ${toolSlug} (${videoFormat}, voice: ${voice}) to GitHub Actions.` });
        onDispatched?.();
      }
    } catch {
      setStatusMsg({ ok: false, text: "Network error dispatching workflow." });
    } finally {
      setBusy(false);
    }
  }

  const activeCopyText =
    platform === "youtube"
      ? `${liveCopyKit.youtube?.title ?? ""}\n\n${liveCopyKit.youtube?.description ?? ""}\n\nFirst Comment: ${liveCopyKit.youtube?.first_comment ?? ""}`
      : platform === "linkedin"
      ? `${liveCopyKit.linkedin?.title ?? ""}\n\n${liveCopyKit.linkedin?.body ?? ""}\n\nAlt Text: ${liveCopyKit.linkedin?.alt_text ?? ""}\nFirst Comment: ${liveCopyKit.linkedin?.first_comment ?? ""}`
      : platform === "instagram"
      ? `${liveCopyKit.instagram?.caption ?? ""}\n\n${(liveCopyKit.instagram?.hashtags ?? []).join(" ")}\n\nFirst Comment: ${liveCopyKit.instagram?.first_comment ?? ""}`
      : `${liveCopyKit.facebook?.title ?? ""}\n\n${liveCopyKit.facebook?.description ?? ""}\n\nFirst Comment: ${liveCopyKit.facebook?.first_comment ?? ""}`;

  return (
    <section className="rounded-2xl border border-white/10 bg-[#0A0A14] p-6 text-slate-100 shadow-2xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#13131F] text-lg font-black tracking-tight">
            <span className="text-[#6C3AFF]">P</span>
            <span className="text-[#00D4FF]">T</span>
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight">
              Purs<span className="text-[#6C3AFF]">Tech</span> Creative Studio v3
            </h2>
            <p className="text-xs text-slate-400">
              3-Engine Router · Gemini TTS Voices · Short &amp; Long-Form YouTube/LinkedIn
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#13131F] p-1">
          {(["short", "long"] as VideoFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setVideoFormat(fmt)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                videoFormat === fmt ? "bg-[#6C3AFF] text-white shadow" : "text-slate-400 hover:text-white"
              }`}
            >
              {fmt === "short" ? "Short (9:16 + 1:1 + 16:9)" : "Long-Form (16:9 · 2.5–4.5m)"}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-6">
        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
          Video Generation Engine
        </label>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ENGINES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setEngine(item.id)}
              className={`rounded-xl border p-3.5 text-left transition ${
                engine === item.id
                  ? "border-[#6C3AFF] bg-[#19152E]"
                  : "border-white/10 bg-[#13131F] hover:border-white/25"
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span className="text-sm font-semibold">{item.label}</span>
                <span className="rounded-full bg-[#00D4FF]/15 px-2 py-0.5 text-[10px] font-bold text-[#00D4FF]">
                  {item.badge}
                </span>
              </div>
              <p className="text-xs text-slate-400">{item.desc}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="mb-6 grid gap-5 lg:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-[#13131F] p-4">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Target Tool Slug
          </label>
          <input
            value={toolSlug}
            onChange={(e) => setToolSlug(e.target.value)}
            placeholder="e.g. packaging-dieline"
            className="w-full rounded-lg border border-white/10 bg-[#0A0A14] px-3 py-2 text-sm text-white outline-none focus:border-[#6C3AFF]"
          />
          <label className="mt-3 flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={uploadYouTube} onChange={(e) => setUploadYouTube(e.target.checked)} className="accent-[#6C3AFF]" />
            Auto-upload Long-Form 16:9 to YouTube (no #Shorts)
          </label>
          <label className="mt-2 flex items-center gap-2 text-xs text-slate-400">
            <input type="checkbox" checked={dryRun} onChange={(e) => setDryRun(e.target.checked)} className="accent-[#00D4FF]" />
            Dry run (artifacts only)
          </label>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#13131F] p-4 lg:col-span-2">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Gemini 2.5 Flash TTS Voice
          </label>
          <div className="grid gap-2 sm:grid-cols-3">
            {VOICES.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setVoice(v.id)}
                className={`rounded-lg border px-3 py-2 text-left transition ${
                  voice === v.id
                    ? "border-[#00D4FF] bg-[#0B2330]"
                    : "border-white/10 bg-[#0A0A14] hover:border-white/25"
                }`}
              >
                <div className="text-sm font-bold">{v.id}</div>
                <div className="text-[11px] text-slate-400">{v.tone} · {v.vibe}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Visual Style Theme (Auto-Rotates Daily)
          </label>
          <button
            type="button"
            onClick={() => setStyle("auto")}
            className={`text-xs font-semibold ${style === "auto" ? "text-[#10B981]" : "text-slate-400 hover:text-white"}`}
          >
            {style === "auto" ? "✓ Auto-Rotate Active" : "Reset to Auto-Rotate"}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStyle(st.id)}
              className={`rounded-xl border p-2.5 text-left transition ${
                style === st.id
                  ? "border-[#10B981] bg-[#122620]"
                  : "border-white/10 bg-[#13131F] hover:border-white/25"
              }`}
            >
              <div className={`mb-2 h-2 w-full rounded-full bg-gradient-to-r ${st.swatch}`} />
              <div className="text-xs font-semibold">{st.name}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="mb-6 rounded-xl border border-white/10 bg-[#13131F] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["youtube", "linkedin", "instagram", "facebook"] as PlatformTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setPlatform(tab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  platform === tab ? "bg-[#6C3AFF] text-white" : "bg-[#0A0A14] text-slate-400 hover:text-white"
                }`}
              >
                {tab}
              </button>
            ))}
            {latestItem && (
              <span className="ml-2 text-[11px] text-slate-400">
                Latest: <strong className="text-slate-200">{latestItem.tool_name}</strong> ({latestItem.video_format ?? "short"})
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleCopy(platform, activeCopyText)}
            className="rounded-lg border border-[#00D4FF]/40 bg-[#00D4FF]/10 px-3 py-1.5 text-xs font-semibold text-[#00D4FF] hover:bg-[#00D4FF]/20"
          >
            {copiedKey === platform ? "Copied!" : `Copy ${platform} Kit`}
          </button>
        </div>
        <pre className="whitespace-pre-wrap rounded-lg border border-white/10 bg-[#0A0A14] p-3 text-xs leading-relaxed text-slate-200">
          {activeCopyText}
        </pre>
      </div>

      {statusMsg && (
        <div
          className={`mb-4 rounded-xl border px-4 py-2.5 text-xs font-medium ${
            statusMsg.ok
              ? "border-[#10B981]/40 bg-[#10B981]/10 text-[#6EE7B7]"
              : "border-[#FF3A6C]/40 bg-[#FF3A6C]/10 text-[#FDA4AF]"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleSaveDefaults}
          disabled={savingDefaults}
          className="rounded-xl border border-white/15 bg-[#13131F] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-white/30 disabled:opacity-60"
        >
          {savingDefaults ? "Saving..." : "Save as Default Engine & Voice"}
        </button>
        <button
          type="button"
          onClick={handleRun}
          disabled={busy}
          className="rounded-xl bg-[#6C3AFF] px-6 py-2.5 text-sm font-bold text-white shadow-lg transition hover:bg-[#5A2DE8] disabled:opacity-60"
        >
          {busy ? "Dispatching Render..." : `Generate ${videoFormat === "long" ? "Long-Form" : "Spotlight"} Video`}
        </button>
      </div>
    </section>
  );
}
