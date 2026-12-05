"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AdminDataTable from "@/components/admin/AdminDataTable";

interface DeptRow {
  id: string;
  name: string;
  sub_departments: string;
  workflow_file: string;
  cron_utc: string;
  status: string;
  last_result?: string;
}

interface TaskRow {
  id: string | number;
  department_id: string;
  title: string;
  status: string;
  retry_count?: number;
  created_at: string;
}

export default function AgentsOSPage() {
  const [data, setData] = useState<{
    departments: DeptRow[];
    tasks: TaskRow[];
    gscCounts: { pending: number };
    envStatus: Record<string, boolean>;
  } | null>(null);
  const [busyDept, setBusyDept] = useState<string | null>(null);
  const [banner, setBanner] = useState<string>("");

  async function refresh() {
    const r = await fetch("/api/admin/os/overview");
    if (r.ok) setData(await r.json());
  }

  useEffect(() => {
    refresh();
  }, []);

  async function runDept(d: DeptRow) {
    setBusyDept(d.id);
    setBanner("");
    try {
      const r = await fetch("/api/admin/os/dispatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ departmentId: d.id, workflowFile: d.workflow_file }),
      });
      const j = await r.json();
      setBanner(r.ok ? j.message || `Dispatched ${d.name}` : `Error: ${j.error}`);
      await refresh();
    } finally {
      setBusyDept(null);
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">PursTech OS — Virtual Company Command</h1>
          <p className="text-xs text-gray-400 mt-1">
            Live department status, 2-stage Manager QA task queue, and $0.00/mo API quota governor.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/seo" className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#121426] border border-white/10 text-cyan-300">
            GSC Queue ({data?.gscCounts?.pending ?? 0} Pending)
          </Link>
          <button onClick={refresh} className="px-4 py-2 rounded-xl text-xs font-bold bg-[#6C3AFF] text-white hover:bg-[#5b2ee6]">
            Refresh Live
          </button>
        </div>
      </div>

      {banner && (
        <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl px-4 py-2.5 text-xs text-purple-200">
          {banner}
        </div>
      )}

      {/* Live API & OAuth Readiness Pills */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          ["Gemini API", data?.envStatus?.gemini],
          ["Groq QA Key", data?.envStatus?.groq],
          ["GitHub PAT", data?.envStatus?.githubPat],
          ["Supabase Admin", data?.envStatus?.supabaseAdmin],
          ["Google Ops (GSC/AdSense)", data?.envStatus?.googleOps],
          ["Google Media (YouTube)", data?.envStatus?.googleMedia],
        ].map(([label, ready]) => (
          <div key={String(label)} className="bg-[#121426] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-gray-300 truncate">{String(label)}</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ready ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
              {ready ? "Ready" : "Missing"}
            </span>
          </div>
        ))}
      </div>

      {/* 6 Department Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {(data?.departments || []).map((d) => (
          <div key={d.id} className="bg-[#121426] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">{d.name}</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300">
                  {d.status || "Idle"}
                </span>
              </div>
              <p className="text-[11px] text-gray-400 mt-1">{d.sub_departments}</p>
              <p className="text-[11px] text-gray-500 mt-0.5 font-mono">
                {d.cron_utc} • {d.workflow_file}
              </p>
              {d.last_result && (
                <div className="mt-3 p-2.5 rounded-lg bg-[#0B0D18] border border-white/5 text-[11px] text-gray-300 leading-relaxed">
                  {d.last_result}
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={busyDept === d.id}
              onClick={() => runDept(d)}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#6C3AFF] hover:bg-[#5b2ee6] text-white disabled:opacity-50"
            >
              {busyDept === d.id ? "Dispatching..." : "Run Department Now"}
            </button>
          </div>
        ))}
      </div>

      {/* GSC-Style Paginated Task & Manager QA Log */}
      <AdminDataTable<TaskRow>
        title="Recent Department Tasks & Manager QA Log"
        subtitle="Paginated task execution history with automatic stale-dispatch reconciliation."
        rows={data?.tasks || []}
        defaultPageSize={10}
        dateAccessor={(r) => r.created_at}
        searchKeys={(r) => `${r.department_id} ${r.title} ${r.status}`}
        columns={[
          { key: "dept", label: "Department", render: (r) => <span className="font-mono text-cyan-300">{r.department_id}</span> },
          { key: "title", label: "Task", render: (r) => <span className="text-gray-200">{r.title}</span> },
          {
            key: "status",
            label: "Status",
            render: (r) => (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  r.status === "approved" || r.status === "completed"
                    ? "bg-emerald-500/15 text-emerald-300"
                    : r.status === "building"
                    ? "bg-cyan-500/15 text-cyan-300"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                {r.status}
              </span>
            ),
          },
          { key: "retries", label: "Retries", render: (r) => <span className="text-gray-400">{r.retry_count ?? 0}/3</span> },
          {
            key: "time",
            label: "Time",
            align: "right",
            render: (r) => <span className="text-gray-400 font-mono">{new Date(r.created_at).toLocaleString()}</span>,
          },
        ]}
      />
    </div>
  );
}
