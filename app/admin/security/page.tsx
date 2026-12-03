"use client";

import { useState, useEffect } from "react";

interface QuotaRow {
  provider: string;
  requests_used: number;
  tokens_used: number;
  daily_limit: number;
  status: string;
}

export default function AdminSecurityPage() {
  const [quotas, setQuotas] = useState<QuotaRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/os/overview")
      .then((r) => r.json())
      .then((j) => setQuotas(j.quotas ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 text-white">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Cybersecurity &amp; $0.00 API Quota Governor</h1>
        <p className="text-xs text-gray-400 mt-1">
          Live daily free-tier consumption across every API. 80% triggers soft downgrade; 95% enforces hard stop until midnight PT reset.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        {loading ? (
          <p className="text-gray-500">Loading quota ledger...</p>
        ) : quotas.length === 0 ? (
          <div className="col-span-full rounded-2xl bg-[#13131F] border border-white/10 p-5 text-gray-400">
            Run <code>supabase/purstech_os.sql</code> in Supabase SQL Editor to seed today&apos;s API quota gauges.
          </div>
        ) : (
          quotas.map((q) => {
            const pct = q.daily_limit > 0 ? Math.min(100, Math.round((q.requests_used / q.daily_limit) * 100)) : 0;
            return (
              <div key={q.provider} className="rounded-2xl bg-[#13131F] border border-white/10 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase text-white">{q.provider}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    q.status === "hard_stop" ? "bg-red-500/20 text-red-300" :
                    q.status === "soft_throttle" ? "bg-amber-500/20 text-amber-300" :
                    "bg-emerald-500/20 text-emerald-300"
                  }`}>
                    {q.status}
                  </span>
                </div>
                <div className="font-mono text-gray-300">
                  {q.requests_used.toLocaleString()} / {q.daily_limit.toLocaleString()} req ({pct}%)
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full ${pct >= 95 ? "bg-red-500" : pct >= 80 ? "bg-amber-400" : "bg-[#00D4FF]"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
