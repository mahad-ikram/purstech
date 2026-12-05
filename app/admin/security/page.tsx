"use client";

import { useEffect, useState } from "react";
import AdminDataTable from "@/components/admin/AdminDataTable";

interface QaRow {
  id?: string | number;
  department_id?: string;
  stage_a_passed?: boolean;
  stage_b_passed?: boolean;
  score?: number;
  summary?: string;
  created_at: string;
}

export default function AdminSecurityPage() {
  const [rows, setRows] = useState<QaRow[]>([]);
  const [secSummary, setSecSummary] = useState<string>("");

  useEffect(() => {
    fetch("/api/admin/os/overview")
      .then((r) => r.json())
      .then((j) => {
        setRows(j.qaVerifications || []);
        const secDept = (j.departments || []).find((d: { id: string; last_result?: string }) => d.id === "cybersecurity");
        if (secDept?.last_result) setSecSummary(secDept.last_result);
      })
      .catch(() => null);
  }, []);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Cybersecurity, Compliance &amp; QA Audits</h1>
        <p className="text-xs text-gray-400 mt-1">
          Daily CVE scanner, secret leak detector, Edge HMAC-SHA256 admin guard, and AdSense ads.txt compliance.
        </p>
      </div>

      {secSummary && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl px-5 py-4 text-xs text-emerald-200 font-mono">
          Latest Security Audit: {secSummary}
        </div>
      )}

      <AdminDataTable<QaRow>
        title="2-Stage Executive Manager QA & Security Log"
        rows={rows}
        defaultPageSize={10}
        dateAccessor={(r) => r.created_at}
        searchKeys={(r) => `${r.department_id || ""} ${r.summary || ""}`}
        emptyText="No QA verification entries logged yet."
        columns={[
          { key: "dept", label: "Department", render: (r) => <span className="font-mono text-cyan-300">{r.department_id || "system"}</span> },
          {
            key: "stages",
            label: "Stages",
            render: (r) => (
              <span className="text-[11px]">
                Stage A: {r.stage_a_passed ? "✓" : "–"} • Stage B: {r.stage_b_passed ? "✓" : "–"}
              </span>
            ),
          },
          { key: "summary", label: "Audit Summary", render: (r) => <span className="text-gray-200">{r.summary || "Passed"}</span> },
          { key: "time", label: "Time", align: "right", render: (r) => <span className="font-mono text-gray-400">{new Date(r.created_at).toLocaleString()}</span> },
        ]}
      />
    </div>
  );
}
