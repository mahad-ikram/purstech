"use client";

import { useState, useEffect } from "react";

interface UgcRow {
  id: string;
  tool_slug: string;
  title: string;
  status: string;
  drive_url: string | null;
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
          Permanent Google Drive video archives + 4-platform auto-publish status (YouTube Shorts, Facebook Reels, Instagram Reels, Pinterest).
        </p>
      </div>

      {loading ? (
        <p className="text-xs text-gray-500">Loading video queue...</p>
      ) : videos.length === 0 ? (
        <div className="rounded-2xl bg-[#13131F] border border-white/10 p-6 text-xs text-gray-300 space-y-2">
          <div className="font-bold text-white text-sm">Ready for Phase 3 UGC Video Factory</div>
          <p className="text-gray-400">
            No rendered videos in <code>ugc_video_queue</code> yet. Once Phase 3 connects <code>purstech-video-worker</code> + Google Drive archival, every daily 9:16 and 2:3 cut will appear here with its permanent Drive link and live publish badges.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {videos.map((v) => (
            <div key={v.id} className="rounded-2xl bg-[#13131F] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{v.title}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#6C3AFF]/20 text-[#00D4FF] font-bold">{v.status}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {v.drive_url && <a href={v.drive_url} target="_blank" rel="noopener noreferrer" className="px-3 py-1 rounded bg-white/10 text-white font-bold">Google Drive MP4</a>}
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
