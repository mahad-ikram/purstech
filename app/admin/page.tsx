"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PerformanceChart from "@/components/admin/PerformanceChart";
import GenAiCsvTicker from "@/components/admin/GenAiCsvTicker";

export default function AdminDashboardPage() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    fetch("/api/admin/os/overview")
      .then((r) => r.json())
      .then(setData)
      .catch(() => null);
  }, []);

  const depts = (data?.departments as Array<Record<string, unknown>>) || [];
  const ugc = (data?.ugcVideos as Array<Record<string, unknown>>) || [];
  const gsc = (data?.gscCounts as { pending: number; requested: number; indexed: number }) || { pending: 0, requested: 0, indexed: 0 };
  const revs = (data?.revenueSnapshots as Array<Record<string, unknown>>) || [];
  const latestRev = revs[0];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">PursTech Executive Dashboard</h1>
          <p className="text-xs text-gray-400 mt-1">
            Live Google Search Console, AdSense API v2, YouTube Analytics &amp; Autonomous Company OS.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/seo" className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#121426] border border-white/10 text-cyan-300 hover:border-cyan-500/40">
            GSC Regex Analyzer →
          </Link>
          <Link href="/admin/agents" className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#6C3AFF] text-white hover:bg-[#5b2ee6]">
            Company OS Command
          </Link>
        </div>
      </div>

      <GenAiCsvTicker />

      {/* Top Executive KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#121426] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-gray-400">Active OS Departments</div>
          <div className="text-2xl font-extrabold text-white mt-1">{depts.length || 6}</div>
          <div className="text-[11px] text-emerald-400 mt-1">$0.00/mo Autonomous Stack</div>
        </div>
        <div className="bg-[#121426] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-gray-400">Latest AdSense Snapshot</div>
          <div className="text-2xl font-extrabold text-white mt-1">
            ${Number(latestRev?.adsense_estimated_usd || 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-cyan-400 mt-1">
            RPM: ${Number(latestRev?.adsense_rpm_usd || 0).toFixed(2)}
          </div>
        </div>
        <div className="bg-[#121426] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-gray-400">UGC Videos Produced</div>
          <div className="text-2xl font-extrabold text-white mt-1">{ugc.length}</div>
          <div className="text-[11px] text-purple-400 mt-1">5TB Drive + YouTube Shorts</div>
        </div>
        <div className="bg-[#121426] border border-white/10 rounded-2xl p-4">
          <div className="text-xs text-gray-400">GSC Indexing Queue</div>
          <div className="text-2xl font-extrabold text-white mt-1">{gsc.pending} Pending</div>
          <div className="text-[11px] text-gray-400 mt-1">{gsc.indexed} indexed • {gsc.requested} requested</div>
        </div>
      </div>

      {/* Unified Search Console / AdSense / YouTube / Social Multi-Line Graph */}
      <PerformanceChart defaultPlatform="gsc" />
    </div>
  );
}
