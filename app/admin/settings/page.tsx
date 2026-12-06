"use client";

import { useEffect, useState } from "react";

interface CompanySettings {
  global_autonomy_enabled: boolean;
  enabled_departments: Record<string, boolean>;
  quota_soft_throttle_pct: number;
  youtube_publish_mode: "scheduled" | "now";
  gsc_target_ctr_pct: number;
}

const DEPT_LABELS: Array<[string, string, string]> = [
  ["maintenance_seo", "Maintenance & SEO/GEO", "Daily 01:00 UTC parity audit & sitemap sync"],
  ["cybersecurity", "Cybersecurity & Compliance", "Daily 03:00 UTC CVE, secret & AdSense policy audit"],
  ["editorial", "Editorial & Content", "Daily 05:00 UTC anti-slop SEO/AEO/GEO/AIO blog engine"],
  ["finance", "Finance & Quota Governor", "Daily 07:00 UTC AdSense v2 sync & $0.00 quota guard"],
  ["creative_ugc", "Creative & UGC Marketing", "Daily 09:00 UTC Agency Studio Shorts + 5TB Drive archive"],
  ["product_rd", "Product & Tool R&D", "Mon/Thu 11:00 UTC GSC gap scout & PR Tool Forge"],
  ["linkedin_growth", "LinkedIn Growth Engine", "Daily 13:00 UTC 6-community carousels, cards & videos"],
];

function ToggleRow({
  label,
  sub,
  value,
  onChange,
  danger = false,
}: {
  label: string;
  sub: string;
  value: boolean;
  onChange: (v: boolean) => void;
  danger?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-3.5 border-b border-white/5 last:border-0">
      <div className="pr-4">
        <div className={`text-sm font-semibold ${danger && !value ? "text-amber-400" : "text-white"}`}>{label}</div>
        <div className="text-xs text-gray-400 mt-0.5">{sub}</div>
      </div>
      <button
        type="button"
        onClick={() => onChange(!value)}
        className={`w-12 h-6 rounded-full transition-all relative flex-shrink-0 ${
          value ? "bg-[#6C3AFF]" : danger ? "bg-amber-600/60" : "bg-gray-700"
        }`}
      >
        <div className={`w-4 h-4 bg-white rounded-full absolute top-1 transition-all ${value ? "left-7" : "left-1"}`} />
      </button>
    </div>
  );
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<CompanySettings>({
    global_autonomy_enabled: true,
    enabled_departments: {
      maintenance_seo: true,
      cybersecurity: true,
      editorial: true,
      finance: true,
      creative_ugc: true,
      product_rd: true,
      linkedin_growth: true,
    },
    quota_soft_throttle_pct: 80,
    youtube_publish_mode: "scheduled",
    gsc_target_ctr_pct: 2.0,
  });
  const [schemaReady, setSchemaReady] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string>("");

  useEffect(() => {
    fetch("/api/admin/os/settings")
      .then((r) => r.json())
      .then((j) => {
        setSchemaReady(j.schemaReady !== false);
        if (j.settings) setSettings(j.settings);
      })
      .catch(() => null);
  }, []);

  async function save() {
    setSaving(true);
    setMsg("");
    try {
      const r = await fetch("/api/admin/os/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const j = await r.json();
      setMsg(r.ok ? "Master controls saved live to Supabase." : `Error: ${j.error}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">PursTech OS — Master Controls</h1>
          <p className="text-xs text-gray-400 mt-1">
            Live Supabase-backed governance switches checked by every autonomous department before execution.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={save}
          className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#6C3AFF] hover:bg-[#5b2ee6] text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Master Controls"}
        </button>
      </div>

      {!schemaReady && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-300">
          Run <code className="font-mono">supabase/phase4a_os_upgrade.sql</code> in Supabase SQL Editor to persist Master Controls.
        </div>
      )}

      {msg && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3 text-xs text-emerald-300">
          {msg}
        </div>
      )}

      <div className="bg-[#121426] border border-white/10 rounded-2xl p-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-cyan-300 mb-2">Global Governance</h2>
        <ToggleRow
          label="Global Autonomous Operations"
          sub="Master kill switch. Turning this OFF pauses all scheduled department runs immediately."
          value={settings.global_autonomy_enabled}
          onChange={(v) => setSettings((s) => ({ ...s, global_autonomy_enabled: v }))}
          danger
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Quota Soft-Throttle (%)</label>
            <input
              type="number"
              min={50}
              max={95}
              value={settings.quota_soft_throttle_pct}
              onChange={(e) => setSettings((s) => ({ ...s, quota_soft_throttle_pct: Number(e.target.value) }))}
              className="w-full bg-[#0B0D18] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">YouTube Publish Mode</label>
            <select
              value={settings.youtube_publish_mode}
              onChange={(e) => setSettings((s) => ({ ...s, youtube_publish_mode: e.target.value as "scheduled" | "now" }))}
              className="w-full bg-[#0B0D18] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            >
              <option value="scheduled">Peak-Hour Scheduled (Recommended)</option>
              <option value="now">Publish Immediately</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">GSC Strike-Zone CTR Target (%)</label>
            <input
              type="number"
              step="0.1"
              min={0.5}
              max={15}
              value={settings.gsc_target_ctr_pct}
              onChange={(e) => setSettings((s) => ({ ...s, gsc_target_ctr_pct: Number(e.target.value) }))}
              className="w-full bg-[#0B0D18] border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      </div>

      <div className="bg-[#121426] border border-white/10 rounded-2xl p-5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-purple-300 mb-2">Per-Department Autonomy Switches</h2>
        {DEPT_LABELS.map(([id, label, sub]) => (
          <ToggleRow
            key={id}
            label={label}
            sub={sub}
            value={settings.enabled_departments?.[id] !== false}
            onChange={(v) =>
              setSettings((s) => ({
                ...s,
                enabled_departments: { ...s.enabled_departments, [id]: v },
              }))
            }
          />
        ))}
      </div>
    </div>
  );
}
