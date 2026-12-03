"use client";

import { useState, useEffect, useCallback } from "react";

interface GscQueueItem {
  id: string;
  url: string;
  page_type: string;
  title: string;
  indexnow_submitted: boolean;
  sitemap_submitted: boolean;
  status: "pending_manual_request" | "requested" | "indexed" | "issue";
  requested_at: string | null;
  verified_at: string | null;
  inspection_notes: string | null;
  created_at: string;
}

export default function AdminSeoPage() {
  const [items, setItems] = useState<GscQueueItem[]>([]);
  const [schemaReady, setSchemaReady] = useState(true);
  const [filter, setFilter] = useState<string>("pending_manual_request");
  const [newUrl, setNewUrl] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/os/gsc-queue");
      const json = await res.json();
      setSchemaReady(json.schemaReady !== false);
      setItems(json.items ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const copyUrl = (item: GscQueueItem) => {
    navigator.clipboard.writeText(item.url);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const updateStatus = async (id: string, status: GscQueueItem["status"]) => {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/os/gsc-queue", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) {
        const json = await res.json();
        setItems((prev) => prev.map((it) => (it.id === id ? json.item : it)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const addUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl.trim()) return;
    const res = await fetch("/api/admin/os/gsc-queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: newUrl.trim(), title: newTitle.trim() || newUrl.trim() }),
    });
    if (res.ok) {
      setNewUrl("");
      setNewTitle("");
      await load();
    }
  };

  const filtered = filter === "all" ? items : items.filter((i) => i.status === filter);
  const counts = {
    pending: items.filter((i) => i.status === "pending_manual_request").length,
    requested: items.filter((i) => i.status === "requested").length,
    indexed: items.filter((i) => i.status === "indexed").length,
  };

  return (
    <div className="space-y-6 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">SEO &amp; Google Search Console Indexing Queue</h1>
          <p className="text-xs text-gray-400 mt-1">
            Copy newly generated tool &amp; blog URLs, submit them in Google Search Console, and click Request Done to track verification.
          </p>
        </div>
        <a
          href="https://search.google.com/search-console?resource_id=sc-domain%3Apurstech.com"
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] text-xs font-bold text-white"
        >
          Open Google Search Console →
        </a>
      </div>

      {!schemaReady && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/40 p-4 text-xs text-amber-200">
          Run <code>supabase/purstech_os.sql</code> in Supabase SQL Editor first to initialize <code>gsc_indexing_queue</code>.
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-[#13131F] border border-amber-500/30 p-4">
          <div className="text-gray-400">Pending Manual Request</div>
          <div className="text-2xl font-black text-amber-300 mt-1">{counts.pending}</div>
        </div>
        <div className="rounded-xl bg-[#13131F] border border-cyan-500/30 p-4">
          <div className="text-gray-400">Requested (Awaiting 48h Check)</div>
          <div className="text-2xl font-black text-[#00D4FF] mt-1">{counts.requested}</div>
        </div>
        <div className="rounded-xl bg-[#13131F] border border-emerald-500/30 p-4">
          <div className="text-gray-400">Verified Indexed</div>
          <div className="text-2xl font-black text-emerald-400 mt-1">{counts.indexed}</div>
        </div>
      </div>

      <form onSubmit={addUrl} className="rounded-2xl bg-[#13131F] border border-white/10 p-4 flex flex-col sm:flex-row gap-2.5 text-xs">
        <input
          value={newUrl}
          onChange={(e) => setNewUrl(e.target.value)}
          placeholder="https://www.purstech.com/tools/..."
          className="flex-1 rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white font-mono"
        />
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Page Title (optional)"
          className="sm:w-56 rounded-xl bg-[#0A0A14] border border-white/10 px-3 py-2 text-white"
        />
        <button type="submit" className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 font-bold text-[#00D4FF]">
          + Add URL
        </button>
      </form>

      <div className="flex flex-wrap gap-2 text-xs">
        {[
          ["pending_manual_request", `Pending (${counts.pending})`],
          ["requested", `Requested (${counts.requested})`],
          ["indexed", `Indexed (${counts.indexed})`],
          ["all", `All (${items.length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`px-3.5 py-1.5 rounded-lg font-bold ${filter === k ? "bg-[#6C3AFF] text-white" : "bg-[#13131F] text-gray-400 border border-white/10"}`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {loading ? (
          <p className="text-xs text-gray-500">Loading indexing queue...</p>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl bg-[#13131F] border border-white/10 p-6 text-xs text-gray-400">
            No URLs in this bucket.
          </div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="rounded-2xl bg-[#13131F] border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-[#6C3AFF]/20 text-[#00D4FF] font-bold uppercase text-[10px]">
                    {item.page_type}
                  </span>
                  <span className="font-bold text-white">{item.title}</span>
                  {item.indexnow_submitted && <span className="text-[10px] text-emerald-400">✓ IndexNow</span>}
                  {item.sitemap_submitted && <span className="text-[10px] text-emerald-400">✓ Sitemap</span>}
                </div>
                <div className="font-mono text-gray-400 truncate">{item.url}</div>
                {item.requested_at && (
                  <div className="text-[11px] text-gray-500">Requested: {new Date(item.requested_at).toLocaleString()}</div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => copyUrl(item)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 font-bold text-white"
                >
                  {copiedId === item.id ? "✓ Copied!" : "Copy URL"}
                </button>
                <a
                  href={`https://search.google.com/search-console/inspect?resource_id=sc-domain%3Apurstech.com&id=${encodeURIComponent(item.url)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 font-bold text-[#00D4FF]"
                >
                  Inspect in GSC
                </a>
                {item.status === "pending_manual_request" && (
                  <button
                    onClick={() => updateStatus(item.id, "requested")}
                    disabled={busyId === item.id}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-bold text-white"
                  >
                    {busyId === item.id ? "Saving..." : "Request Done ✓"}
                  </button>
                )}
                {item.status === "requested" && (
                  <button
                    onClick={() => updateStatus(item.id, "indexed")}
                    disabled={busyId === item.id}
                    className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5829E0] font-bold text-white"
                  >
                    Mark Indexed ✓
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
