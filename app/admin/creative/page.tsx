"use client";

import { useEffect, useState } from "react";
import AdminDataTable from "@/components/admin/AdminDataTable";

interface UgcRow {
  id?: string | number;
  tool_slug: string;
  title?: string;
  status: string;
  ffprobe_ok?: boolean;
  drive_url?: string | null;
  supabase_staging_url?: string | null;
  yt_url?: string | null;
  ig_url?: string | null;
  fb_url?: string | null;
  pinterest_url?: string | null;
  created_at: string;
}

export default function AdminCreativePage() {
  const [rows, setRows] = useState<UgcRow[]>([]);

  useEffect(() => {
    fetch("/api/admin/os/overview")
      .then((r) => r.json())
      .then((j) => setRows(j.ugcVideos || []))
      .catch(() => null);
  }, []);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Creative &amp; UGC Video Studio</h1>
        <p className="text-xs text-gray-400 mt-1">
          Permanent 5 TB Google Drive video archives + Day-1 MP4 previews + 4-platform auto-publish status (YouTube Shorts, IG, FB, Pinterest).
        </p>
      </div>

      <AdminDataTable<UgcRow>
        title="Published & Archived UGC Shorts"
        subtitle="Filter by date range or tool slug; open permanent 5 TB Drive archives or live YouTube Shorts directly."
        rows={rows}
        defaultPageSize={10}
        dateAccessor={(r) => r.created_at}
        searchKeys={(r) => `${r.tool_slug} ${r.title || ""} ${r.status}`}
        emptyText="No UGC videos rendered yet. Trigger Creative & UGC Marketing from Company OS."
        columns={[
          {
            key: "title",
            label: "Video & Tool",
            render: (r) => (
              <div>
                <div className="font-semibold text-white">{r.title || r.tool_slug}</div>
                <div className="text-[11px] font-mono text-cyan-300">/tools/{r.tool_slug}</div>
              </div>
            ),
          },
          {
            key: "status",
            label: "Status",
            render: (r) => (
              <div className="flex items-center gap-1.5">
                {r.ffprobe_ok && <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300">ffprobe ✓</span>}
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300">{r.status}</span>
              </div>
            ),
          },
          {
            key: "links",
            label: "Archives & Platforms",
            render: (r) => (
              <div className="flex flex-wrap gap-1.5">
                {r.drive_url && (
                  <a href={r.drive_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-500/20 text-blue-300 hover:bg-blue-500/30">
                    Google Drive
                  </a>
                )}
                {r.yt_url && (
                  <a href={r.yt_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-red-500/20 text-red-300 hover:bg-red-500/30">
                    YouTube Short
                  </a>
                )}
                {r.supabase_staging_url && (
                  <a href={r.supabase_staging_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30">
                    Preview MP4
                  </a>
                )}
              </div>
            ),
          },
          {
            key: "time",
            label: "Created",
            align: "right",
            render: (r) => <span className="font-mono text-gray-400">{new Date(r.created_at).toLocaleString()}</span>,
          },
        ]}
      />
    </div>
  );
}
