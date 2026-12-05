"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function GenAiCsvTicker({ onSeoPage = false, refreshKey = 0 }: { onSeoPage?: boolean; refreshKey?: number }) {
  const [status, setStatus] = useState<{
    needsRefresh: boolean;
    daysSinceUpload: number | null;
    totalGenAiPages: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/os/genai-csv")
      .then((r) => r.json())
      .then((j) => {
        if (typeof j.needsRefresh === "boolean") setStatus(j);
      })
      .catch(() => null);
  }, [refreshKey]);

  if (!status || !status.needsRefresh) return null;

  return (
    <div className="bg-gradient-to-r from-amber-500/15 via-purple-600/15 to-cyan-500/15 border border-amber-400/40 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse flex-shrink-0" />
        <div className="text-xs text-amber-100">
          <strong className="text-amber-300">Weekly Generative AI Sync Due:</strong>{" "}
          {status.daysSinceUpload === null
            ? "No GSC Generative AI Pages CSV uploaded yet."
            : `Last upload was ${status.daysSinceUpload} days ago (recommended every 7 days).`}{" "}
          Export <strong>Last 28 days → Pages.csv</strong> from Search Console → Generative AI so Editorial can inject winning AI-citation FAQs.
        </div>
      </div>
      {!onSeoPage ? (
        <Link
          href="/admin/seo#genai-upload"
          className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-[#0B0D18] hover:bg-amber-300 flex-shrink-0"
        >
          Upload CSV Now →
        </Link>
      ) : (
        <a
          href="#genai-upload"
          className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-400 text-[#0B0D18] hover:bg-amber-300 flex-shrink-0"
        >
          Jump to Upload ↓
        </a>
      )}
    </div>
  );
}
