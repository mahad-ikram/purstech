"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

interface Department {
  id: string;
  name: string;
  sub_departments: string;
  workflow_file: string;
  cron_utc: string;
  status: string;
  last_run_at: string | null;
  last_result: string | null;
  enabled: boolean;
}

interface CompanyTask {
  id: string;
  department_id: string;
  sub_department: string | null;
  task_type: string;
  title: string;
  pr_url: string | null;
  status: string;
  retry_count: number;
  error_trace: string | null;
  created_at: string;
}

interface QuotaRow {
  provider: string;
  requests_used: number;
  tokens_used: number;
  daily_limit: number;
  status: string;
}

interface OverviewResponse {
  schemaReady: boolean;
  departments: Department[];
  tasks: CompanyTask[];
  quotas: QuotaRow[];
  gscCounts: { pending: number; requested: number; indexed: number; issue: number };
  envStatus: {
    geminiConfigured: boolean;
    groqConfigured: boolean;
    githubPatConfigured: boolean;
    supabaseConfigured: boolean;
  };
  fetchedAt: string;
}

export default function CompanyOsCommandPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyDept, setBusyDept] = useState<string | null>(null);
  const [toast, setToast] = useState<string>("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/os/overview");
      const json = await res.json();
      setData(json);
    } catch {
      setToast("Could not load PursTech OS overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dispatchDept = async (dept: Department) => {
    setBusyDept(dept.id);
    setToast("");
    try {
      const res = await fetch("/api/admin/os/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ departmentId: dept.id, workflowFile: dept.workflow_file }),
      });
      const json = await res.json();
      if (!res.ok) setToast(`Error: ${json.error || "Dispatch failed"}`);
      else {
        setToast(`Dispatched ${dept.name} (${dept.workflow_file}).`);
        await load();
      }
    } finally {
      setBusyDept(null);
    }
  };

  return (
    <div className="space-y-6 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">PursTech OS — Virtual Company Command</h1>
          <p className="text-xs text-gray-400 mt-1">
            Live department status, 2-stage Manager QA task queue, and $0.00/mo API quota governor. Zero dummy data.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/seo" className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-[#00D4FF]">
            GSC Queue ({data?.gscCounts?.pending ?? 0} Pending)
          </Link>
          <button onClick={load} className="px-3.5 py-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] text-xs font-bold">
            {loading ? "Refreshing..." : "Refresh Live"}
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-xl bg-[#6C3AFF]/15 border border-[#6C3AFF]/40 px-4 py-3 text-xs text-[#00D4FF]">
          {toast}
        </div>
      )}

      {data && !data.schemaReady && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/40 p-5 space-y-2 text-xs">
          <div className="font-bold text-amber-300 text-sm">Supabase Schema Not Initialized Yet</div>
          <p className="text-gray-300">
            Run <code>supabase/purstech_os.sql</code> once in your Supabase SQL Editor to create all 8 PursTech OS tables and seed your 6 departments and 8 Batch 3 GSC URLs.
          </p>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {[
            { label: "Gemini API Key", ok: data.envStatus.geminiConfigured },
            { label: "Groq QA Key", ok: data.envStatus.groqConfigured },
            { label: "GitHub Dispatch PAT", ok: data.envStatus.githubPatConfigured },
            { label: "Supabase Admin DB", ok: data.envStatus.supabaseConfigured },
          ].map((item) => (
            <div key={item.label} className="rounded-xl bg-[#13131F] border border-white/10 p-3.5 flex items-center justify-between">
              <span className="text-gray-300 font-semibold">{item.label}</span>
              <span className={`px-2 py-0.5 rounded-full font-bold ${item.ok ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"}`}>
                {item.ok ? "Ready" : "Missing"}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {(data?.departments ?? []).map((dept) => (
          <div key={dept.id} className="rounded-2xl bg-[#13131F] border border-white/10 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-sm text-white">{dept.name}</h2>
                <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold capitalize ${
                  dept.status === "running" ? "bg-cyan-500/20 text-cyan-300" :
                  dept.status === "error" ? "bg-red-500/20 text-red-300" :
                  "bg-emerald-500/20 text-emerald-300"
                }`}>
                  {dept.status}
                </span>
              </div>
              <p className="text-xs text-gray-400">{dept.sub_departments}</p>
              <div className="text-[11px] text-gray-500 font-mono">
                {dept.cron_utc} · {dept.workflow_file}
              </div>
              {dept.last_result && (
                <div className="rounded-lg bg-[#0A0A14] border border-white/5 p-2.5 text-[11px] text-gray-300">
                  {dept.last_result}
                </div>
              )}
            </div>
            <button
              onClick={() => dispatchDept(dept)}
              disabled={busyDept === dept.id}
              className="w-full py-2 rounded-xl bg-[#6C3AFF]/20 hover:bg-[#6C3AFF] border border-[#6C3AFF]/40 text-xs font-bold text-white transition disabled:opacity-50"
            >
              {busyDept === dept.id ? "Dispatching..." : "Run Department Now"}
            </button>
          </div>
        ))}
      </div>

      <div className="rounded-2xl bg-[#13131F] border border-white/10 p-5 space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">Recent Department Tasks &amp; Manager QA Log</h2>
        {(data?.tasks?.length ?? 0) === 0 ? (
          <p className="text-xs text-gray-500">No tasks logged yet. Trigger a department above to see real execution and QA traces here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-gray-400 border-b border-white/10">
                <tr>
                  <th className="py-2 pr-3">Department</th>
                  <th className="py-2 pr-3">Task</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Retries</th>
                  <th className="py-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data?.tasks.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-3 font-mono text-[#00D4FF]">{t.department_id}</td>
                    <td className="py-2.5 pr-3 text-gray-200">
                      {t.pr_url ? <a href={t.pr_url} target="_blank" rel="noopener noreferrer" className="underline">{t.title}</a> : t.title}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`px-2 py-0.5 rounded-full font-bold ${
                        t.status === "approved" || t.status === "merged" ? "bg-emerald-500/20 text-emerald-300" :
                        t.status === "rejected" || t.status === "ceo_review" ? "bg-red-500/20 text-red-300" :
                        "bg-cyan-500/20 text-cyan-300"
                      }`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-gray-400">{t.retry_count}/3</td>
                    <td className="py-2.5 text-gray-500">{new Date(t.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
