"use client";

import React, { useEffect, useMemo, useState } from "react";

type Platform = "gsc" | "visits" | "adsense" | "youtube" | "social";
type DateRange = "24h" | "7d" | "28d" | "3m" | "6m" | "12m" | "16m" | "custom";

interface SeriesPoint {
  label: string;
  m1: number;
  m2: number;
  m3: number;
  m4: number;
}

interface MetricDef {
  key: "m1" | "m2" | "m3" | "m4";
  label: string;
  color: string;
  bg: string;
  format: (v: number) => string;
  invert?: boolean;
}

const PLATFORM_METRICS: Record<Exclude<Platform, "social">, MetricDef[]> = {
  gsc: [
    { key: "m1", label: "Total clicks", color: "#3B82F6", bg: "from-blue-600/30 to-blue-900/10 border-blue-500/40", format: (v) => v.toLocaleString() },
    { key: "m2", label: "Total impressions", color: "#8B5CF6", bg: "from-purple-600/30 to-purple-900/10 border-purple-500/40", format: (v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}K` : v.toLocaleString()) },
    { key: "m3", label: "Average CTR", color: "#10B981", bg: "from-emerald-600/30 to-emerald-900/10 border-emerald-500/40", format: (v) => `${v.toFixed(2)}%` },
    { key: "m4", label: "Average position", color: "#F59E0B", bg: "from-amber-600/30 to-amber-900/10 border-amber-500/40", format: (v) => v.toFixed(1), invert: true },
  ],
  adsense: [
    { key: "m1", label: "Estimated earnings", color: "#10B981", bg: "from-emerald-600/30 to-emerald-900/10 border-emerald-500/40", format: (v) => `$${v.toFixed(2)}` },
    { key: "m2", label: "Page views", color: "#3B82F6", bg: "from-blue-600/30 to-blue-900/10 border-blue-500/40", format: (v) => v.toLocaleString() },
    { key: "m3", label: "Page RPM", color: "#8B5CF6", bg: "from-purple-600/30 to-purple-900/10 border-purple-500/40", format: (v) => `$${v.toFixed(2)}` },
    { key: "m4", label: "Ad clicks", color: "#F59E0B", bg: "from-amber-600/30 to-amber-900/10 border-amber-500/40", format: (v) => v.toLocaleString() },
  ],
  visits: [
    { key: "m1", label: "Internal Tool Visits", color: "#06B6D4", bg: "from-cyan-600/30 to-cyan-900/10 border-cyan-500/40", format: (v) => v.toLocaleString() },
    { key: "m2", label: "Active Tools Used", color: "#8B5CF6", bg: "from-purple-600/30 to-purple-900/10 border-purple-500/40", format: (v) => v.toLocaleString() },
    { key: "m3", label: "Avg Visits / Day", color: "#10B981", bg: "from-emerald-600/30 to-emerald-900/10 border-emerald-500/40", format: (v) => v.toFixed(1) },
    { key: "m4", label: "Peak Day Visits", color: "#F59E0B", bg: "from-amber-600/30 to-amber-900/10 border-amber-500/40", format: (v) => v.toLocaleString() },
  ],
  youtube: [
    { key: "m1", label: "Views", color: "#EF4444", bg: "from-red-600/30 to-red-900/10 border-red-500/40", format: (v) => v.toLocaleString() },
    { key: "m2", label: "Watch minutes", color: "#8B5CF6", bg: "from-purple-600/30 to-purple-900/10 border-purple-500/40", format: (v) => v.toFixed(1) },
    { key: "m3", label: "Likes", color: "#3B82F6", bg: "from-blue-600/30 to-blue-900/10 border-blue-500/40", format: (v) => v.toLocaleString() },
    { key: "m4", label: "Subscribers +", color: "#10B981", bg: "from-emerald-600/30 to-emerald-900/10 border-emerald-500/40", format: (v) => v.toLocaleString() },
  ],
};

export default function PerformanceChart({ defaultPlatform = "gsc" }: { defaultPlatform?: Platform }) {
  const [platform, setPlatform] = useState<Platform>(defaultPlatform);
  const [range, setRange] = useState<DateRange>("28d");
  const [customStart, setCustomStart] = useState(() => new Date(Date.now() - 14 * 86400_000).toISOString().slice(0, 10));
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [active, setActive] = useState<Record<string, boolean>>({ m1: true, m2: true, m3: false, m4: false });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [series, setSeries] = useState<SeriesPoint[]>([]);
  const [totals, setTotals] = useState({ m1: 0, m2: 0, m3: 0, m4: 0 });
  const [metaNote, setMetaNote] = useState<string>("");

  useEffect(() => {
    if (platform === "social") return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams({ platform, range });
        if (range === "custom") {
          qs.set("start", customStart);
          qs.set("end", customEnd);
        }
        const r = await fetch(`/api/admin/os/analytics?${qs.toString()}`);
        const data = await r.json();
        if (cancelled) return;
        if (!r.ok || data.error) {
          setError(data.error || "Failed to load live analytics.");
          setSeries([]);
        } else {
          setSeries(data.series || []);
          setTotals(data.totals || { m1: 0, m2: 0, m3: 0, m4: 0 });
          setMetaNote(data.note || "");
        }
      } catch (e: unknown) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Network error");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [platform, range, customStart, customEnd]);

  const metrics = platform === "social" ? [] : PLATFORM_METRICS[platform];

  const chartPaths = useMemo(() => {
    if (!series.length || platform === "social") return [];
    const W = 900;
    const H = 220;
    const padX = 24;
    const padY = 18;
    const stepX = series.length > 1 ? (W - padX * 2) / (series.length - 1) : 0;

    return metrics
      .filter((m) => active[m.key])
      .map((m) => {
        const vals = series.map((s) => s[m.key]);
        const maxV = Math.max(...vals, 1e-6);
        const minV = Math.min(...vals, 0);
        const span = Math.max(maxV - minV, 1e-6);
        const pts = series.map((s, i) => {
          const x = padX + i * stepX;
          const rawNorm = (s[m.key] - minV) / span;
          const norm = m.invert ? 1 - rawNorm : rawNorm;
          const y = H - padY - norm * (H - padY * 2);
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        });
        return { key: m.key, color: m.color, d: `M ${pts.join(" L ")}` };
      });
  }, [series, metrics, active, platform]);

  return (
    <div className="bg-[#121426] border border-white/10 rounded-2xl p-5 space-y-4">
      {/* Platform Tabs + Date Range Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#0B0D18] p-1 rounded-xl border border-white/10">
          {(
            [
              ["gsc", "Search Console"],
              ["visits", "Site Visits"],
              ["adsense", "AdSense"],
              ["youtube", "YouTube"],
              ["social", "IG / FB / Pin / LinkedIn"],
            ] as [Platform, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPlatform(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                platform === id ? "bg-[#6C3AFF] text-white shadow" : "text-gray-400 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {platform !== "social" && (
          <div className="flex flex-wrap items-center gap-1 bg-[#0B0D18] p-1 rounded-xl border border-white/10">
            {(["24h", "7d", "28d", "3m", "6m", "12m", "16m", "custom"] as DateRange[]).map((rKey) => (
              <button
                key={rKey}
                type="button"
                onClick={() => setRange(rKey)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold uppercase transition-all ${
                  range === rKey ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40" : "text-gray-400 hover:text-white"
                }`}
              >
                {rKey}
              </button>
            ))}
          </div>
        )}
      </div>

      {range === "custom" && platform !== "social" && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-300 bg-[#0B0D18] p-3 rounded-xl border border-white/10">
          <span>Custom range:</span>
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="bg-[#121426] border border-white/10 rounded-lg px-2.5 py-1 text-white"
          />
          <span>to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="bg-[#121426] border border-white/10 rounded-lg px-2.5 py-1 text-white"
          />
        </div>
      )}

      {platform === "social" ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 py-4">
          {[
            { name: "Instagram Reels", secret: "META_SYSTEM_USER_TOKEN", status: "Ready to connect" },
            { name: "Facebook Reels", secret: "FB_PAGE_ID", status: "Ready to connect" },
            { name: "Pinterest Video Pins", secret: "PINTEREST_ACCESS_TOKEN", status: "Ready to connect" },
            { name: "LinkedIn Company", secret: "LINKEDIN_ACCESS_TOKEN", status: "Roadmap slot ready" },
          ].map((ch) => (
            <div key={ch.name} className="bg-[#0B0D18] border border-white/10 rounded-xl p-4">
              <div className="text-sm font-bold text-white">{ch.name}</div>
              <div className="text-[11px] text-cyan-400 mt-1">{ch.status}</div>
              <div className="text-[11px] text-gray-500 mt-2 font-mono">{ch.secret}</div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Clickable GSC-style KPI Toggle Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {metrics.map((m) => {
              const on = !!active[m.key];
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setActive((prev) => ({ ...prev, [m.key]: !prev[m.key] }))}
                  className={`text-left p-4 rounded-xl border transition-all bg-gradient-to-br ${
                    on ? m.bg : "from-white/[0.02] to-transparent border-white/10 opacity-55 hover:opacity-85"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-gray-300">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: m.color }} />
                    <span>{m.label}</span>
                  </div>
                  <div className="text-2xl font-extrabold text-white mt-1.5 tabular-nums">
                    {loading ? "…" : m.format(totals[m.key])}
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-3">
              {error}
            </div>
          )}

          {/* Responsive Interactive SVG Multi-Line Chart */}
          <div className="relative bg-[#0B0D18] border border-white/10 rounded-xl p-3">
            {series.length === 0 && !loading ? (
              <div className="h-52 flex items-center justify-center text-xs text-gray-500">
                No time-series data returned for this range yet.
              </div>
            ) : (
              <svg
                viewBox="0 0 900 220"
                className="w-full h-56 overflow-visible"
                onMouseLeave={() => setHoverIdx(null)}
              >
                {[0.25, 0.5, 0.75].map((f) => (
                  <line
                    key={f}
                    x1={24}
                    x2={876}
                    y1={18 + f * 184}
                    y2={18 + f * 184}
                    stroke="rgba(255,255,255,0.06)"
                    strokeDasharray="4 4"
                  />
                ))}
                {chartPaths.map((p) => (
                  <path key={p.key} d={p.d} fill="none" stroke={p.color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                ))}
                {series.map((pt, idx) => {
                  const x = 24 + (series.length > 1 ? (idx * 852) / (series.length - 1) : 426);
                  return (
                    <rect
                      key={pt.label + idx}
                      x={x - 10}
                      y={0}
                      width={20}
                      height={220}
                      fill="transparent"
                      onMouseEnter={() => setHoverIdx(idx)}
                    />
                  );
                })}
                {hoverIdx !== null && series[hoverIdx] && (
                  <line
                    x1={24 + (series.length > 1 ? (hoverIdx * 852) / (series.length - 1) : 426)}
                    x2={24 + (series.length > 1 ? (hoverIdx * 852) / (series.length - 1) : 426)}
                    y1={10}
                    y2={210}
                    stroke="rgba(255,255,255,0.25)"
                    strokeDasharray="3 3"
                  />
                )}
              </svg>
            )}

            {hoverIdx !== null && series[hoverIdx] && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-[11px] bg-[#121426] border border-white/10 rounded-lg px-3 py-2">
                <span className="font-mono text-cyan-300">{series[hoverIdx].label}</span>
                <div className="flex flex-wrap gap-4">
                  {metrics.map((m) => (
                    <span key={m.key} className="text-gray-200">
                      <span style={{ color: m.color }}>●</span> {m.label}: <strong>{m.format(series[hoverIdx][m.key])}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {metaNote && <div className="text-[11px] text-gray-500 mt-2">{metaNote}</div>}
          </div>
        </>
      )}
    </div>
  );
}
