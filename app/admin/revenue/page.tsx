"use client";

import { useEffect, useState } from "react";
import AdminDataTable from "@/components/admin/AdminDataTable";
import PerformanceChart from "@/components/admin/PerformanceChart";

interface RevRow {
  snapshot_date: string;
  adsense_estimated_usd: number;
  adsense_rpm_usd: number;
  pageviews?: number;
  infra_cost_usd?: number;
}

export default function AdminRevenuePage() {
  const [rows, setRows] = useState<RevRow[]>([]);

  useEffect(() => {
    fetch("/api/admin/os/overview")
      .then((r) => r.json())
      .then((j) => setRows(j.revenueSnapshots || []))
      .catch(() => null);
  }, []);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Finance &amp; Revenue Command</h1>
        <p className="text-xs text-gray-400 mt-1">
          Live Google AdSense API v2 earnings, RPM trends, and strict $0.00/mo infrastructure guardrail.
        </p>
      </div>

      <PerformanceChart defaultPlatform="adsense" />

      <AdminDataTable<RevRow>
        title="Daily AdSense & Infra Cost Snapshots"
        rows={rows}
        defaultPageSize={10}
        dateAccessor={(r) => r.snapshot_date}
        searchKeys={(r) => r.snapshot_date}
        columns={[
          { key: "date", label: "Date", render: (r) => <span className="font-mono text-cyan-300">{r.snapshot_date}</span> },
          { key: "earn", label: "Est. Earnings", align: "right", render: (r) => <span className="font-bold text-emerald-300">${Number(r.adsense_estimated_usd || 0).toFixed(2)}</span> },
          { key: "rpm", label: "Page RPM", align: "right", render: (r) => `$${Number(r.adsense_rpm_usd || 0).toFixed(2)}` },
          { key: "pv", label: "Pageviews", align: "right", render: (r) => Number(r.pageviews || 0).toLocaleString() },
          { key: "cost", label: "Infra Cost", align: "right", render: (r) => <span className="text-emerald-400">${Number(r.infra_cost_usd || 0).toFixed(2)}</span> },
        ]}
      />
    </div>
  );
}
