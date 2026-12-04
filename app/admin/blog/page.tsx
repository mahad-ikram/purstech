"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { BLOG_POSTS } from "@/app/blog/data";

export default function AdminBlogPage() {
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("All");

  const posts = useMemo(() => {
    return Object.values(BLOG_POSTS).map((p) => {
      const plain = p.content.replace(/<[^>]+>/g, " ");
      const words = plain.trim().split(/\s+/).filter(Boolean).length;
      return {
        ...p,
        words,
        hasTable: p.content.includes("<table"),
        faqCount: p.faqs?.length ?? 0,
      };
    });
  }, []);

  const categories = useMemo(() => {
    return ["All", ...Array.from(new Set(posts.map((p) => p.category))).sort()];
  }, [posts]);

  const filtered = useMemo(() => {
    return posts.filter((p) => {
      const okCat = cat === "All" || p.category === cat;
      const q = search.trim().toLowerCase();
      const okQ = !q || p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [posts, cat, search]);

  const avgWords = Math.round(posts.reduce((s, p) => s + p.words, 0) / Math.max(1, posts.length));
  const withTables = posts.filter((p) => p.hasTable).length;

  return (
    <div className="space-y-6 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight">Blog Manager (Live Data)</h1>
          <p className="text-xs text-gray-400 mt-1">
            Dynamically synced with <code>app/blog/data.ts</code> — zero hardcoded counts.
          </p>
        </div>
        <Link href="/blog" target="_blank" className="px-4 py-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] text-xs font-bold">
          View Live Blog →
        </Link>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">Published Posts</div>
          <div className="text-2xl font-black text-emerald-400 mt-1">{posts.length}</div>
        </div>
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">Clean Categories</div>
          <div className="text-2xl font-black text-[#00D4FF] mt-1">{categories.length - 1}</div>
        </div>
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">Avg Word Count</div>
          <div className="text-2xl font-black text-purple-300 mt-1">{avgWords}</div>
        </div>
        <div className="rounded-xl bg-[#13131F] border border-white/10 p-4">
          <div className="text-gray-400">Posts With Comparison Tables</div>
          <div className="text-2xl font-black text-amber-300 mt-1">{withTables}/{posts.length}</div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 text-xs">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search all live blog posts..."
          className="flex-1 rounded-xl bg-[#13131F] border border-white/10 px-3.5 py-2.5 text-white"
        />
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="rounded-xl bg-[#13131F] border border-white/10 px-3.5 py-2.5 text-white"
        >
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl bg-[#13131F] border border-white/10 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-white/10 text-gray-400">
            <tr>
              <th className="p-3.5">Article</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Depth</th>
              <th className="p-3.5">Updated</th>
              <th className="p-3.5 text-right">Live</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((p) => (
              <tr key={p.slug} className="hover:bg-white/[0.02]">
                <td className="p-3.5">
                  <div className="font-bold text-white">{p.title}</div>
                  <div className="font-mono text-[11px] text-gray-500">/blog/{p.slug}</div>
                </td>
                <td className="p-3.5">
                  <span className="px-2 py-0.5 rounded bg-[#6C3AFF]/20 text-[#00D4FF] font-semibold">{p.category}</span>
                </td>
                <td className="p-3.5 font-mono text-gray-300">
                  {p.words}w · {p.faqCount} FAQs {p.hasTable ? "· Table ✓" : ""}
                </td>
                <td className="p-3.5 text-gray-400">{p.updatedAt}</td>
                <td className="p-3.5 text-right">
                  <Link href={`/blog/${p.slug}`} target="_blank" className="text-[#00D4FF] hover:underline font-bold">
                    Open →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
