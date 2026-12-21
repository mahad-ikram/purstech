"use client";

import { useCallback, useEffect, useState } from "react";

type ApprovalMode = "smart_window" | "full_autopilot" | "manual_gate";
type VideoTemplate = "spotlight_v3" | "cinema_v2" | "agency_v7";

interface DirectorSettings {
  approval_mode: ApprovalMode;
  review_window_hours: number;
  default_youtube_template: string;
  default_linkedin_template: string;
}

interface StoryboardItem {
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
}

interface CatalogEntry {
  slug: string;
  name: string;
  category: string;
}

interface Props {
  onDispatched?: () => void;
}

const ARCS = ["show_first", "hook_proof", "speed_run", "problem_bridge"];
const LIGHTING = ["violet_top_cyan_bot", "cyan_top_violet_bot", "center_indigo_halo", "aurora_diagonal"];
const TEXTURES = ["micro_dots", "fine_grid", "pure_obsidian"];
const AUDIO_MOODS = ["dm9_obsidian", "am9_midnight", "fm9_kinetic"];
const ORB_STYLES = ["liquid_sphere", "orbital_rings", "prism_pulse"];
const WINDOW_OPTIONS = [2, 4, 6, 12];
const VOICE_OPTIONS = [
  { id: "en-US-AndrewNeural", label: "🎙️ Andrew (Male · Founder)" },
  { id: "en-US-AvaNeural", label: "🎙️ Ava (Female · Energetic)" },
  { id: "en-US-BrianNeural", label: "🎙️ Brian (Male · Punchy)" },
  { id: "en-US-EmmaNeural", label: "🎙️ Emma (Female · Warm)" },
  { id: "none", label: "🔇 Music Only (Silent Luxury)" },
];

function formatCountdown(iso?: string | null): string {
  if (!iso) return "";
  const diffMs = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return "Auto-approving on next hourly check";
  const mins = Math.ceil(diffMs / 60000);
  if (mins < 60) return `Auto-approves in ${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `Auto-approves in ${hrs}h ${rem}m`;
}

export default function GeminiDirectorStudio({ onDispatched }: Props) {
  const [settings, setSettings] = useState<DirectorSettings>({
    approval_mode: "smart_window",
    review_window_hours: 4,
    default_youtube_template: "auto",
    default_linkedin_template: "auto",
  });
  const [storyboards, setStoryboards] = useState<StoryboardItem[]>([]);
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [manualSlug, setManualSlug] = useState<string>("");
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(true);
  const [needsMigration, setNeedsMigration] = useState<boolean>(false);

  // Inline editable copy state for active storyboard
  const [editHook, setEditHook] = useState<string>("");
  const [editYtTitle, setEditYtTitle] = useState<string>("");
  const [editYtCta, setEditYtCta] = useState<string>("");
  const [editLiCaption, setEditLiCaption] = useState<string>("");
  const [editLiFirstComment, setEditLiFirstComment] = useState<string>("");
  const [editVoiceId, setEditVoiceId] = useState<string>("en-US-AndrewNeural");
  const [editVoiceScript, setEditVoiceScript] = useState<string>("");
  const [dirtyCopy, setDirtyCopy] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string>("");
  const [banner, setBanner] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string>("");

  const loadDirector = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/creative/storyboard", { cache: "no-store" });
      const data = await res.json();
      if (data.settings) setSettings(data.settings);
      if (Array.isArray(data.storyboards)) {
        setStoryboards(data.storyboards);
        setSelectedId((prev) => {
          if (prev && data.storyboards.some((s: StoryboardItem) => s.id === prev)) return prev;
          return data.storyboards[0]?.id || "";
        });
      }
      if (Array.isArray(data.catalog)) setCatalog(data.catalog);
      if (typeof data.geminiConfigured === "boolean") setGeminiConfigured(data.geminiConfigured);
      setNeedsMigration(Boolean(data.needsMigration));
      if (Array.isArray(data.autoPromotedIds) && data.autoPromotedIds.length > 0) {
        setBanner(`⏱️ Smart Window auto-approved & queued ${data.autoPromotedIds.length} storyboard(s) for render.`);
      }
    } catch (e) {
      setBanner(`❌ Failed to load Gemini Director: ${String(e)}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirector();
  }, [loadDirector]);

  const active = storyboards.find((s) => s.id === selectedId) || storyboards[0] || null;

  const activeId = active?.id || "";
  useEffect(() => {
    if (!active) return;
    setEditHook(typeof active.storyboard_json?.hook_eyebrow === "string" ? active.storyboard_json.hook_eyebrow : "");
    setEditYtTitle(active.youtube_title || "");
    setEditYtCta(active.youtube_cta || "");
    setEditLiCaption(active.linkedin_caption || "");
    setEditLiFirstComment(active.linkedin_first_comment || "");
    setEditVoiceId(typeof active.storyboard_json?.voice_id === "string" ? active.storyboard_json.voice_id : "en-US-AndrewNeural");
    setEditVoiceScript(typeof active.storyboard_json?.voiceover_script === "string" ? active.storyboard_json.voiceover_script : "");
    setDirtyCopy(false);
    // Only re-sync local draft inputs when switching to a different storyboard ID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  const handleSetMode = async (mode: ApprovalMode, hours = settings.review_window_hours) => {
    setBusyAction("mode");
    setBanner("");
    try {
      const res = await fetch("/api/admin/creative/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_mode", approval_mode: mode, review_window_hours: hours }),
      });
      const data = await res.json();
      if (res.ok && data.settings) {
        setSettings(data.settings);
        if (onDispatched) onDispatched();
        setBanner(
          mode === "smart_window"
            ? `⏱️ Smart Review Window active (${hours}h) — hourly autopilot auto-renders even if you never open the dashboard.`
            : mode === "full_autopilot"
            ? "⚡ Full Autopilot active — Gemini plans and renders immediately with zero manual gate."
            : "🛑 Manual Gate active — videos wait for your explicit approval before rendering."
        );
      } else {
        setBanner(`❌ ${data.error || "Could not save mode"}`);
      }
    } catch (e) {
      setBanner(`❌ ${String(e)}`);
    } finally {
      setBusyAction("");
    }
  };

  const handlePlan = async (mode: "auto_plan" | "plan_tool") => {
    setBusyAction(mode);
    setBanner("");
    try {
      const res = await fetch("/api/admin/creative/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode,
          tool_slug: mode === "plan_tool" ? manualSlug.trim() : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.storyboard) {
        setStoryboards((prev) => [data.storyboard, ...prev.filter((s) => s.id !== data.storyboard.id)]);
        setSelectedId(data.storyboard.id);
        setBanner(
          data.dispatchedImmediately
            ? `⚡ Full Autopilot planned & dispatched /tools/${data.storyboard.tool_slug} (${data.dispatchNote}).`
            : data.geminiStatus === "live"
            ? `✨ Gemini 3.8 Flash planned /tools/${data.storyboard.tool_slug} with fresh 432-variant DNA & rotational voiceover.`
            : `✨ Planned /tools/${data.storyboard.tool_slug} (Fallback copy — ${data.geminiError || "Gemini unavailable"}). Edit below or render now.`
        );
        if (onDispatched) onDispatched();
      } else {
        setBanner(`❌ ${data.error || "Failed to generate storyboard"}`);
      }
    } catch (e) {
      setBanner(`❌ ${String(e)}`);
    } finally {
      setBusyAction("");
    }
  };

  const handleUpdateField = async (id: string, patch: Record<string, unknown>): Promise<boolean> => {
    setStoryboards((prev) =>
      prev.map((s) => (s.id === id ? ({ ...s, ...patch } as StoryboardItem) : s))
    );
    try {
      const res = await fetch("/api/admin/creative/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_plan", id, ...patch }),
      });
      const data = await res.json();
      if (res.ok && data.storyboard) {
        setStoryboards((prev) => prev.map((s) => (s.id === id ? data.storyboard : s)));
        return true;
      }
      setBanner(`❌ Failed to save storyboard update: ${data.error || `HTTP ${res.status}`}`);
      return false;
    } catch (e) {
      setBanner(`❌ Network error saving storyboard update: ${String(e)}`);
      return false;
    }
  };

  const handleSaveCopyEdits = async (): Promise<boolean> => {
    if (!active) return true;
    setBusyAction("save-copy");
    try {
      const updatedJson = {
        ...(active.storyboard_json || {}),
        hook_eyebrow: editHook.trim(),
        voice_id: editVoiceId,
        voiceover_script: editVoiceScript.trim(),
      };
      const saved = await handleUpdateField(active.id, {
        storyboard_json: updatedJson,
        youtube_title: editYtTitle.trim(),
        youtube_cta: editYtCta.trim(),
        linkedin_caption: editLiCaption.trim(),
        linkedin_first_comment: editLiFirstComment.trim(),
      });
      if (saved) {
        setDirtyCopy(false);
        setBanner("✅ Copy, Voiceover & Frame-0 Hook saved to storyboard.");
      }
      return saved;
    } finally {
      setBusyAction("");
    }
  };

  const handleApproveRender = async (id: string) => {
    if (dirtyCopy && active?.id === id) {
      const saved = await handleSaveCopyEdits();
      if (!saved) return;
    }
    setBusyAction(`render-${id}`);
    setBanner("");
    try {
      const res = await fetch("/api/admin/creative/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve_and_render", id }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.storyboard) {
          setStoryboards((prev) => prev.map((s) => (s.id === id ? data.storyboard : s)));
        }
        setBanner(`🎬 Approved & dispatched to GitHub Actions (${data.detail}) — archives straight to 5 TB Google Drive.`);
        if (onDispatched) onDispatched();
      } else {
        setBanner(`❌ ${data.error || "Dispatch failed"}`);
      }
    } catch (e) {
      setBanner(`❌ ${String(e)}`);
    } finally {
      setBusyAction("");
    }
  };

  const handleSkip = async (id: string) => {
    setBusyAction(`skip-${id}`);
    try {
      const res = await fetch("/api/admin/creative/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "skip", id }),
      });
      const data = await res.json();
      if (res.ok && data.storyboard) {
        setStoryboards((prev) => prev.map((s) => (s.id === id ? data.storyboard : s)));
        setBanner("⏭️ Storyboard skipped — auto-approve timer cancelled.");
        if (onDispatched) onDispatched();
      }
    } finally {
      setBusyAction("");
    }
  };

  const handleDelete = async (id: string) => {
    setBusyAction(`del-${id}`);
    try {
      const res = await fetch("/api/admin/creative/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id }),
      });
      if (res.ok) {
        setStoryboards((prev) => {
          const next = prev.filter((s) => s.id !== id);
          if (selectedId === id) setSelectedId(next[0]?.id || "");
          return next;
        });
        setBanner("🗑️ Storyboard removed.");
        if (onDispatched) onDispatched();
      }
    } finally {
      setBusyAction("");
    }
  };

  const copyText = async (key: string, text?: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(""), 1600);
    } catch {
      setBanner("❌ Browser blocked clipboard access.");
    }
  };

  return (
    <div className="bg-[#121426] border border-violet-500/30 rounded-2xl p-5 space-y-5 shadow-xl shadow-violet-950/20">
      {/* Header + 3-Mode Busy-Proof Autopilot Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-[#23CFEE] via-[#38BEF5] to-[#7991F6]">
              ✨ Gemini Creative Director · 432-Variant Cinema Studio
            </h2>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
              {geminiConfigured ? "Gemini 3.8 Flash" : "Deterministic Fallback"}
            </span>
          </div>
          <p className="text-xs text-gray-400 mt-1">
            Auto-picks the next tool, rotates 432 visual/audio variants, routes YouTube vs LinkedIn templates, and auto-renders on hourly cron when you&apos;re busy.
          </p>
        </div>

        {/* 3-Mode Autopilot Switch + Configurable Window */}
        <div className="inline-flex flex-wrap items-center gap-1.5 bg-[#0A0A14] border border-white/10 rounded-xl p-1 self-start">
          <button
            type="button"
            disabled={busyAction === "mode"}
            onClick={() => handleSetMode("smart_window", settings.review_window_hours || 4)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              settings.approval_mode === "smart_window"
                ? "bg-gradient-to-r from-[#7C3AED] to-[#23CFEE] text-white shadow-md"
                : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            ⏱️ Smart Window
          </button>
          {settings.approval_mode === "smart_window" && (
            <select
              aria-label="Review window hours"
              value={settings.review_window_hours}
              onChange={(e) => handleSetMode("smart_window", Number(e.target.value))}
              className="bg-[#121426] border border-white/10 rounded-lg px-2 py-1 text-[11px] font-bold text-cyan-300"
            >
              {WINDOW_OPTIONS.map((h) => (
                <option key={h} value={h}>{h}h</option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={busyAction === "mode"}
            onClick={() => handleSetMode("full_autopilot", settings.review_window_hours)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              settings.approval_mode === "full_autopilot"
                ? "bg-emerald-600 text-white shadow-md"
                : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            ⚡ Full Autopilot
          </button>
          <button
            type="button"
            disabled={busyAction === "mode"}
            onClick={() => handleSetMode("manual_gate", settings.review_window_hours)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              settings.approval_mode === "manual_gate"
                ? "bg-amber-600 text-white shadow-md"
                : "text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            🛑 Manual Gate
          </button>
        </div>
      </div>

      {needsMigration && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-200">
          ⚠️ Run <code className="font-mono text-white">supabase/phase6_cinema_director.sql</code> in Supabase SQL Editor once to enable persistent storyboards &amp; 3-Mode Autopilot.
        </div>
      )}

      {/* Action Bar: Auto-Pick Next Tool or Plan Specific Tool */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <button
          type="button"
          onClick={() => handlePlan("auto_plan")}
          disabled={Boolean(busyAction)}
          className="md:col-span-4 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#4F46E5] to-[#23CFEE] hover:opacity-95 disabled:opacity-50 text-xs font-extrabold text-white shadow-lg shadow-violet-900/30 transition-all"
        >
          {busyAction === "auto_plan" ? "Gemini Planning Next Video..." : "✨ Auto-Pick Next Tool & Storyboard"}
        </button>

        <div className="md:col-span-5 flex gap-2">
          <input
            type="text"
            list="purstech-tool-slugs"
            value={manualSlug}
            onChange={(e) => setManualSlug(e.target.value)}
            placeholder="Or pick a specific slug (e.g. image-to-excel)"
            className="flex-1 bg-[#0A0A14] border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500"
          />
          <datalist id="purstech-tool-slugs">
            {catalog.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name}
              </option>
            ))}
          </datalist>
          <button
            type="button"
            onClick={() => handlePlan("plan_tool")}
            disabled={Boolean(busyAction) || !manualSlug.trim()}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold text-white transition-all"
          >
            {busyAction === "plan_tool" ? "Planning..." : "Plan Tool"}
          </button>
        </div>

        <div className="md:col-span-3 flex items-center justify-end gap-2">
          <span className="text-[11px] text-gray-400">
            {settings.approval_mode === "smart_window"
              ? `Hourly cron (${settings.review_window_hours}h)`
              : settings.approval_mode === "full_autopilot"
              ? "Zero-touch publishing"
              : "Waits for your click"}
          </span>
          <button
            type="button"
            onClick={loadDirector}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300"
          >
            ↻
          </button>
        </div>
      </div>

      {banner && (
        <div className="bg-[#0A0A14] border border-cyan-500/25 rounded-xl px-3.5 py-2.5 text-xs text-gray-100">
          {banner}
        </div>
      )}

      {/* Active Storyboard Review & Template Routing Card */}
      {active && (
        <div className="bg-[#0A0A14] border border-white/10 rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-extrabold text-white">{active.tool_name}</span>
                <span className="text-[11px] font-mono text-cyan-300">/tools/{active.tool_slug}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    active.status === "rendered"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : active.status === "rendering" || active.status === "auto_approved"
                      ? "bg-cyan-500/20 text-cyan-300"
                      : active.status === "pending_review"
                      ? "bg-amber-500/20 text-amber-300"
                      : active.status === "skipped"
                      ? "bg-gray-500/20 text-gray-400"
                      : "bg-red-500/20 text-red-300"
                  }`}
                >
                  {active.status}
                </span>
                {active.status === "pending_review" && active.auto_approve_at && (
                  <span className="text-[11px] font-semibold text-cyan-300">
                    · {formatCountdown(active.auto_approve_at)}
                  </span>
                )}
              </div>
              {active.selection_reason && (
                <p className="text-[11px] text-gray-400 mt-1">{active.selection_reason}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {active.drive_url && (
                <a
                  href={active.drive_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 text-xs font-bold"
                >
                  Open 5 TB Drive MP4
                </a>
              )}
              {active.status === "pending_review" && (
                <button
                  type="button"
                  disabled={Boolean(busyAction)}
                  onClick={() => handleSkip(active.id)}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold"
                >
                  Skip
                </button>
              )}
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => handleDelete(active.id)}
                className="px-2.5 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-semibold"
              >
                Delete
              </button>
              <button
                type="button"
                disabled={Boolean(busyAction) || active.status === "rendering"}
                onClick={() => handleApproveRender(active.id)}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#23CFEE] hover:opacity-95 disabled:opacity-50 text-xs font-extrabold text-white shadow-md"
              >
                {active.status === "rendering"
                  ? "Rendering..."
                  : busyAction === `render-${active.id}`
                  ? "Dispatching..."
                  : "🎬 Approve & Render Now"}
              </button>
            </div>
          </div>

          {/* Platform Template Router (YouTube vs LinkedIn) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#121426] border border-white/10 rounded-xl p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-red-300">▶ YouTube Shorts Template</div>
                <div className="text-[10px] text-gray-400">9×16 vertical discovery cut</div>
              </div>
              <div className="inline-flex rounded-lg bg-[#0A0A14] p-0.5 border border-white/10">
                {(["spotlight_v3", "cinema_v2", "agency_v7"] as VideoTemplate[]).map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => handleUpdateField(active.id, { youtube_template: tpl })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                      active.youtube_template === tpl
                        ? "bg-red-600 text-white"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    {tpl === "spotlight_v3" ? "Spotlight v3" : tpl === "cinema_v2" ? "Cinema v2" : "Agency v7"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-sky-300">💼 LinkedIn Video Template</div>
                <div className="text-[10px] text-gray-400">1×1 square feed authority cut</div>
              </div>
              <div className="inline-flex rounded-lg bg-[#0A0A14] p-0.5 border border-white/10">
                {(["spotlight_v3", "cinema_v2", "agency_v7"] as VideoTemplate[]).map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => handleUpdateField(active.id, { linkedin_template: tpl })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all ${
                      active.linkedin_template === tpl
                        ? "bg-[#0A66C2] text-white"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    {tpl === "spotlight_v3" ? "Spotlight v3" : tpl === "cinema_v2" ? "Cinema v2" : "Agency v7"}
                  </button>
                ))}
              </div>
            </div>

            {active.template_rationale && (
              <div className="md:col-span-2 text-[11px] text-cyan-200/90 border-t border-white/5 pt-2">
                <span className="font-bold text-cyan-300">Gemini Routing Note:</span> {active.template_rationale}
              </div>
            )}
          </div>

          {/* 432-Variant Anti-Repetition DNA Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-400">Narrative Arc</span>
              <select
                value={active.arc_id}
                onChange={(e) => handleUpdateField(active.id, { arc_id: e.target.value })}
                className="w-full bg-[#121426] border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white"
              >
                {ARCS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-400">Lighting</span>
              <select
                value={active.lighting_id}
                onChange={(e) => handleUpdateField(active.id, { lighting_id: e.target.value })}
                className="w-full bg-[#121426] border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white"
              >
                {LIGHTING.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-400">Backdrop</span>
              <select
                value={active.texture_id}
                onChange={(e) => handleUpdateField(active.id, { texture_id: e.target.value })}
                className="w-full bg-[#121426] border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white"
              >
                {TEXTURES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-400">Audio Key</span>
              <select
                value={active.audio_mood}
                onChange={(e) => handleUpdateField(active.id, { audio_mood: e.target.value })}
                className="w-full bg-[#121426] border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white"
              >
                {AUDIO_MOODS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-400">3D Orb Style</span>
              <select
                value={active.orb_style}
                onChange={(e) => handleUpdateField(active.id, { orb_style: e.target.value })}
                className="w-full bg-[#121426] border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-white"
              >
                {ORB_STYLES.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Rotational Male/Female Neural Voiceover + Sidechain Ducking */}
          <div className="bg-[#121426] border border-violet-500/20 rounded-xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-violet-300">🎙️ Energetic Neural Voiceover (Auto-Rotates Male ↔ Female · -10 dB Sidechain)</span>
                <span className="text-[10px] font-mono text-gray-400">
                  {editVoiceScript.trim() ? `${editVoiceScript.trim().split(/\s+/).length} words · ~${Math.max(4, Math.round(editVoiceScript.trim().split(/\s+/).length / 2.7))}s` : "0 words"}
                </span>
              </div>
              <select
                value={editVoiceId}
                onChange={(e) => {
                  const nextVoice = e.target.value;
                  setEditVoiceId(nextVoice);
                  handleUpdateField(active.id, {
                    storyboard_json: {
                      ...(active.storyboard_json || {}),
                      hook_eyebrow: editHook.trim(),
                      voice_id: nextVoice,
                      voiceover_script: editVoiceScript.trim(),
                    },
                  });
                }}
                className="bg-[#0A0A14] border border-white/10 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-cyan-200"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={editVoiceScript}
              onChange={(e) => {
                setEditVoiceScript(e.target.value);
                setDirtyCopy(true);
              }}
              placeholder="Energetic 42–50 word spoken narrator script with approachable CTA..."
              className="w-full bg-[#0A0A14] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-100 resize-y"
            />
          </div>

          {/* Inline Editable Hook Eyebrow + Copywriting & CTA Kit */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[#121426] border border-white/10 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-red-300">YouTube Copy &amp; Frame-0 Hook</span>
                <div className="flex items-center gap-1.5">
                  {dirtyCopy && (
                    <button
                      type="button"
                      disabled={busyAction === "save-copy"}
                      onClick={handleSaveCopyEdits}
                      className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-[10px] font-bold text-white"
                    >
                      Save Edits
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `yt-${active.id}`,
                        `${editYtTitle}\n\n${active.youtube_description}\n\nPinned CTA: ${editYtCta}`
                      )
                    }
                    className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-gray-200"
                  >
                    {copiedKey === `yt-${active.id}` ? "✓ Copied YT" : "Copy YT Kit"}
                  </button>
                </div>
              </div>
              <label className="block space-y-1">
                <span className="text-[10px] font-mono text-cyan-300">Frame-0 Hook Eyebrow (Rendered in Video)</span>
                <input
                  type="text"
                  maxLength={36}
                  value={editHook}
                  onChange={(e) => {
                    setEditHook(e.target.value);
                    setDirtyCopy(true);
                  }}
                  className="w-full bg-[#0A0A14] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-cyan-200"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] text-gray-400">YouTube Title</span>
                <input
                  type="text"
                  value={editYtTitle}
                  onChange={(e) => {
                    setEditYtTitle(e.target.value);
                    setDirtyCopy(true);
                  }}
                  className="w-full bg-[#0A0A14] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] text-gray-400">Pinned Comment CTA</span>
                <input
                  type="text"
                  value={editYtCta}
                  onChange={(e) => {
                    setEditYtCta(e.target.value);
                    setDirtyCopy(true);
                  }}
                  className="w-full bg-[#0A0A14] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-emerald-300"
                />
              </label>
            </div>

            <div className="bg-[#121426] border border-white/10 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-sky-300">LinkedIn Caption &amp; 1st Comment</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyText(`li-${active.id}`, editLiCaption)}
                    className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-gray-200"
                  >
                    {copiedKey === `li-${active.id}` ? "✓ Caption" : "Copy Caption"}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(`lic-${active.id}`, editLiFirstComment)}
                    className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-gray-200"
                  >
                    {copiedKey === `lic-${active.id}` ? "✓ 1st Cmt" : "Copy 1st Cmt"}
                  </button>
                </div>
              </div>
              <textarea
                rows={4}
                value={editLiCaption}
                onChange={(e) => {
                  setEditLiCaption(e.target.value);
                  setDirtyCopy(true);
                }}
                className="w-full bg-[#0A0A14] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-200 resize-y"
              />
              <input
                type="text"
                value={editLiFirstComment}
                onChange={(e) => {
                  setEditLiFirstComment(e.target.value);
                  setDirtyCopy(true);
                }}
                placeholder="LinkedIn 1st comment with direct tool link..."
                className="w-full bg-[#0A0A14] border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-cyan-300"
              />
            </div>
          </div>
        </div>
      )}

      {/* Recent Storyboard Queue Strip */}
      {storyboards.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[10px] font-bold uppercase text-gray-500 shrink-0">Queue:</span>
          {storyboards.slice(0, 8).map((sb) => (
            <button
              key={sb.id}
              type="button"
              onClick={() => setSelectedId(sb.id)}
              className={`shrink-0 px-3 py-1.5 rounded-xl border text-[11px] font-semibold transition-all ${
                active?.id === sb.id
                  ? "bg-violet-500/20 border-violet-400/50 text-white"
                  : "bg-[#0A0A14] border-white/10 text-gray-400 hover:text-white"
              }`}
            >
              {sb.tool_slug} · <span className="text-cyan-300">{sb.arc_id}</span> · {sb.status}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
