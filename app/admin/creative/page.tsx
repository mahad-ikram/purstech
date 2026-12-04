"use client";

import { useState, useEffect } from "react";

interface UgcRow {
  id: string;
  tool_slug: string;
  title: string;
  status: string;
  drive_url: string | null;
  supabase_staging_url: string | null;
  yt_url: string | null;
  fb_url: string | null;
  ig_url: string | null;
  pinterest_url: string | null;
  ffprobe_ok: boolean;
  created_at: string;
}

export default function AdminCreativePage() {
  const [videos, setVideos] = useState<UgcRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/os/overview")
      .then((r) => r.json())
      .then((j) => setVideos(j.ugcVideos ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 text-white">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Creative &amp; UGC Video Studio</h1>
        <p className="text-xs text-gray-400 mt-1">
          Permanent Google Drive video archives + Day-1 MP4 previews + 4-platform auto-publish status (YouTube Shorts, FB Reels, IG Reels, Pinterest).
        </p>
      </div>

      {loading ? (
        <p className="text-xs text-gray-500">Loading video queue...</p>
      ) : videos.length === 0 ? (
        <div className="rounded-2xl bg-[#13131F] border border-white/10 p-6 text-xs text-gray-300 space-y-2">
          <div className="font-bold text-white text-sm">Ready to Render Your First UGC Video</div>
          <p className="text-gray-400">
            Click <strong>Run Department Now</strong> on <strong>Creative &amp; UGC Marketing</strong> in Company OS to render your first 9:16 &amp; 2:3 tool demo automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {videos.map((v) => (
            <div key={v.id} className="rounded-2xl bg-[#13131F] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white">{v.title}</span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {v.ffprobe_ok && <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">ffprobe ✓</span>}
                  <span className="px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] font-bold">{v.status}</span>
                </div>
              </div>
              <div className="text-[11px] font-mono text-gray-500">/tools/{v.tool_slug} · {new Date(v.created_at).toLocaleString()}</div>
              <div className="flex flex-wrap gap-2">
                {v.drive_url && <a href={v.drive_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded bg-white/10 hover:bg-white/15 text-white font-bold">Google Drive MP4</a>}
                {v.supabase_staging_url && <a href={v.supabase_staging_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded bg-cyan-500/20 text-[#00D4FF] font-bold">Watch / Download MP4</a>}
                {v.yt_url && <a href={v.yt_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded bg-red-500/20 text-red-300 font-bold">YouTube Short</a>}
                {v.fb_url && <a href={v.fb_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded bg-blue-500/20 text-blue-300 font-bold">FB Reel</a>}
                {v.ig_url && <a href={v.ig_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded bg-pink-500/20 text-pink-300 font-bold">IG Reel</a>}
                {v.pinterest_url && <a href={v.pinterest_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded bg-rose-500/20 text-rose-300 font-bold">Pinterest Pin</a>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
