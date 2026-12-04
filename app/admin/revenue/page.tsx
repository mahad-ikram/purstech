"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface RevSnapshot {
  snapshot_date: string;
  estimated_usd: number;
  rpm_usd: number;
  pageviews: number;
  clicks: number;
}

export default function AdminRevenuePage() {
  const [snapshots, setSnapshots] = useState<RevSnapshot[]>([]);
  const [quotaCount, setQuotaCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/os/overview")
      .then((r) => r.json())
      .then((j) => {
        setSnapshots(j.revenueSnapshots ?? []);
        setQuotaCount((j.quotas ?? []).length);
      })
      .finally(() => setLoading(false));
  }, []);

  const latest = snapshots[0] ?? null;

  return (
    <div className="space-y-6 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Finance &amp; Monetization</h1>
          <p className="text-xs text-gray-400 mt-1">
            Google AdSense live monetization status, daily revenue snapshots, and strict $0.00/month infrastructure cost tracking.
          </p>
        </div>
        <a
          href="https://www.google.com/adsense"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
        >
          Open Google AdSense Console →
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
        <div className="rounded-2xl bg-[#13131F] border border-emerald-500/30 p-5">
          <div className="text-gray-400">AdSense Account Status</div>
          <div className="text-xl font-black text-emerald-400 mt-1">APPROVED (Live)</div>
          <div className="font-mono text-[11px] text-gray-500 mt-1">ca-pub-6963502356186067</div>
        </div>
        <div className="rounded-2xl bg-[#13131F] border border-white/10 p-5">
          <div className="text-gray-400">Latest Synced Earnings</div>
          <div className="text-xl font-black text-[#00D4FF] mt-1">
            {latest ? `$${Number(latest.estimated_usd).toFixed(2)}` : "Awaiting OAuth"}
          </div>
          <div className="font-mono text-[11px] text-gray-500 mt-1">
            {latest ? `RPM $${Number(latest.rpm_usd).toFixed(2)} · ${latest.pageviews} views` : "Add GOOGLE_OPS_REFRESH_TOKEN"}
          </div>
        </div>
        <div className="rounded-2xl bg-[#13131F] border border-white/10 p-5">
          <div className="text-gray-400">Monthly Infra &amp; AI Cost</div>
          <div className="text-xl font-black text-emerald-400 mt-1">$0.00 / mo</div>
          <div className="text-[11px] text-gray-500 mt-1">100% Free-Tier Guardrail Active</div>
        </div>
        <div className="rounded-2xl bg-[#13131F] border border-white/10 p-5">
          <div className="text-gray-400">Monetized Canonical Pages</div>
          <div className="text-xl font-black text-purple-300 mt-1">119 URLs</div>
          <div className="text-[11px] text-gray-500 mt-1">70 Tools · 33 Flagship Blogs</div>
        </div>
      </div>

      {snapshots.length > 0 && (
        <div className="rounded-2xl bg-[#13131F] border border-white/10 p-5 space-y-3 text-xs">
          <div className="font-bold text-sm text-white">Recent Daily AdSense Snapshots</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="text-gray-400 border-b border-white/10">
                <tr>
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Earnings</th>
                  <th className="py-2 pr-3">RPM</th>
                  <th className="py-2 pr-3">Pageviews</th>
                  <th className="py-2">Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono">
                {snapshots.map((s) => (
                  <tr key={s.snapshot_date}>
                    <td className="py-2 pr-3 text-gray-300">{s.snapshot_date}</td>
                    <td className="py-2 pr-3 text-emerald-400">${Number(s.estimated_usd).toFixed(2)}</td>
                    <td className="py-2 pr-3 text-[#00D4FF]">${Number(s.rpm_usd).toFixed(2)}</td>
                    <td className="py-2 pr-3 text-gray-300">{s.pageviews.toLocaleString()}</td>
                    <td className="py-2 text-gray-300">{s.clicks.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-[#13131F] border border-white/10 p-5 space-y-3 text-xs">
        <div className="font-bold text-sm text-white">Live AdSense Management API v2 Sync</div>
        <p className="text-gray-400 leading-relaxed">
          The Finance worker (<code>.github/workflows/dept-finance.yml</code>) runs daily at 07:00 UTC (or on-demand from{" "}
          <Link href="/admin/agents" className="text-[#00D4FF] underline">Company OS</Link>). Once you add{" "}
          <code>GOOGLE_CLIENT_ID</code>, <code>GOOGLE_CLIENT_SECRET</code>, and <code>GOOGLE_OPS_REFRESH_TOKEN</code> in GitHub Actions secrets,
          real daily AdSense earnings, RPM, and pageviews populate automatically above.
        </p>
        {!loading && quotaCount > 0 && (
          <div className="text-emerald-400 font-semibold">
            ✓ Connected to Supabase api_quota_ledger ({quotaCount} free-tier providers monitored today).
          </div>
        )}
      </div>
    </div>
  );
}
