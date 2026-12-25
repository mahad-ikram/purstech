"use client";

import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import type { BlogSummaryCard } from "@/lib/blog-registry.server";

// Schemas have been moved to page.tsx (server component) so crawlers see them
// without JavaScript. This file handles only interactive UI logic.

export default function BlogClient({ posts }: { posts: BlogSummaryCard[] }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const railRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const allPosts = posts;
  const featured = allPosts[0] ?? null;
  const restPosts = allPosts.slice(1);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set("All", allPosts.length);
    for (const post of allPosts) {
      counts.set(post.category, (counts.get(post.category) ?? 0) + 1);
    }
    return counts;
  }, [allPosts]);

  const categories = useMemo(() => Array.from(categoryCounts.keys()), [categoryCounts]);

  const isFiltering = Boolean(search.trim()) || category !== "All";

  const filteredPosts = useMemo(() => {
    const pool = isFiltering ? allPosts : restPosts;
    const q = search.trim().toLowerCase();
    return pool.filter((post) => {
      const matchesSearch =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        post.keywords.some((k) => k.toLowerCase().includes(q));
      const matchesCategory = category === "All" || post.category === category;
      return matchesSearch && matchesCategory;
    });
  }, [allPosts, restPosts, isFiltering, search, category]);

  const updateScrollState = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    updateScrollState();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => updateScrollState()) : null;
    ro?.observe(el);

    const onNativeWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    el.addEventListener("wheel", onNativeWheel, { passive: false });
    window.addEventListener("resize", updateScrollState);
    return () => {
      ro?.disconnect();
      el.removeEventListener("wheel", onNativeWheel);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState, categories.length]);

  const scrollRail = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const handleSelectCategory = (cat: string, buttonEl: HTMLButtonElement) => {
    setCategory(cat);
    buttonEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  };

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white font-sans">

      {/* ── Navbar ── */}
      <nav className="border-b border-white/5 px-4 h-16 sticky top-0 bg-[#0A0A14]/95 backdrop-blur-md z-40 flex items-center w-full">
        <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-tight flex-shrink-0">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/tools" className="text-sm text-gray-400 hover:text-white transition-colors font-medium">All Tools</Link>
            <Link href="/blog" className="text-sm text-white font-semibold transition-colors">Blog</Link>
            <Link href="/about" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">About</Link>
            <Link href="/contact" className="hidden md:inline text-sm text-gray-400 hover:text-white transition-colors font-medium">Contact</Link>
            <Link href="/tools" className="px-3.5 py-1.5 rounded-lg bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-xs font-bold transition-all flex-shrink-0">
              84+ Free Tools ⚡
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-4 py-12">

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-gray-600 mb-8 flex items-center gap-2">
          <Link href="/" className="hover:text-gray-400 transition-colors">Home</Link>
          <span aria-hidden="true">›</span>
          <span className="text-gray-400">Blog</span>
        </nav>

        {/* Hero */}
        <div className="mb-12">
          <div className="inline-flex items-center gap-2 bg-[#6C3AFF]/10 border border-[#6C3AFF]/20 rounded-full px-4 py-1.5 text-xs text-[#6C3AFF] font-semibold mb-4">
            ✍️ PursTech Blog
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4">
            Tips, Guides &amp;{" "}
            <span className="bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] bg-clip-text text-transparent">
              Tool News
            </span>
          </h1>
          <p className="text-gray-500 text-lg max-w-xl">
            Tutorials, tool guides, developer tips and product updates — written to help you work faster.
          </p>
        </div>

        {/* Featured post */}
        {featured && !isFiltering && (
          <Link
            href={`/blog/${featured.slug}`}
            className="block group mb-10 relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#6C3AFF]/20 via-[#13131F] to-[#00D4FF]/10 border border-[#6C3AFF]/20 hover:border-[#6C3AFF]/50 transition-all hover:shadow-2xl hover:shadow-violet-900/30"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8 md:p-12">
              <div className="flex flex-col justify-center">
                <div className="flex items-center gap-3 mb-4 flex-wrap">
                  <span className="bg-gradient-to-r from-[#6C3AFF] to-[#00D4FF] text-white text-xs font-extrabold px-3 py-1 rounded-full">
                    ⭐ FEATURED
                  </span>
                  <span className="text-xs bg-[#6C3AFF]/10 text-[#6C3AFF] border border-[#6C3AFF]/20 px-2.5 py-1 rounded-full font-semibold">
                    {featured.category}
                  </span>
                  <span className="text-xs text-gray-500">{featured.readTime}</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-white mb-4 group-hover:text-[#00D4FF] transition-colors leading-snug">
                  {featured.title}
                </h2>
                <p className="text-gray-400 leading-relaxed mb-6">{featured.excerpt}</p>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#6C3AFF] to-[#00D4FF] flex items-center justify-center text-white font-extrabold">MI</div>
                  <div>
                    <div className="text-white font-semibold text-sm">Mahad Ikram</div>
                    <time dateTime={featured.publishedISO}>{featured.publishedAt}</time>
                  </div>
                </div>
              </div>
              <div className="hidden md:flex items-center justify-center">
                {featured.heroImage ? (
                  <img
                    src={featured.heroImage}
                    alt={featured.heroAlt ?? featured.title}
                    width={1280}
                    height={720}
                    className="w-full h-64 object-cover rounded-2xl border border-white/10"
                  />
                ) : (
                  <div className="w-full h-64 bg-gradient-to-br from-[#6C3AFF]/30 to-[#00D4FF]/20 rounded-2xl flex items-center justify-center text-7xl">
                    📖
                  </div>
                )}
              </div>
            </div>
          </Link>
        )}

        {/* Search + Sleek Responsive Category Pill Rail */}
        <section
          aria-label="Filter articles"
          className="bg-[#13131F] border border-white/10 rounded-2xl p-4 sm:p-5 mb-8 space-y-4"
        >
          {/* Search input row */}
          <div className="relative">
            <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm pointer-events-none">
              🔍
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${allPosts.length} guides, tools, and tutorials...`}
              aria-label="Search blog articles"
              className="w-full pl-10 pr-10 py-3 rounded-xl bg-[#0A0A14] border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:border-[#6C3AFF]/60 focus:ring-2 focus:ring-[#6C3AFF]/20 transition-all text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white text-xs flex items-center justify-center transition-colors"
              >
                ×
              </button>
            )}
          </div>

          {/* Category Pill Rail — Zero native scrollbar, smooth touch swipe, edge fades & desktop chevron controls */}
          <div className="relative flex items-center">
            {/* Left fade + chevron button */}
            {canScrollLeft && (
              <div className="absolute left-0 top-0 bottom-0 z-10 flex items-center pr-6 bg-gradient-to-r from-[#13131F] via-[#13131F]/90 to-transparent pointer-events-none">
                <button
                  type="button"
                  onClick={() => scrollRail(-1)}
                  aria-label="Scroll categories left"
                  className="pointer-events-auto w-8 h-8 rounded-full bg-[#1C1C2E] hover:bg-[#6C3AFF] border border-white/15 text-white shadow-lg flex items-center justify-center transition-all active:scale-95"
                >
                  <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M12.5 5L7.5 10L12.5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            )}

            <div
              ref={railRef}
              onScroll={updateScrollState}
              role="group"
              aria-label="Filter articles by category"
              className="flex items-center gap-2 overflow-x-auto scrollbar-hide scroll-smooth snap-x snap-mandatory py-1 w-full"
            >
              {categories.map((cat) => {
                const isActive = category === cat;
                const count = categoryCounts.get(cat) ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={isActive}
                    onClick={(e) => handleSelectCategory(cat, e.currentTarget)}
                    className={`snap-start inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap flex-shrink-0 transition-all cursor-pointer ${
                      isActive
                        ? "bg-[#6C3AFF] text-white shadow-md shadow-[#6C3AFF]/30 border border-[#8B5CF6]"
                        : "bg-[#0A0A14] border border-white/10 text-gray-300 hover:text-white hover:border-[#6C3AFF]/50 hover:bg-[#1A1A2E]"
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        isActive ? "bg-white/20 text-white" : "bg-white/5 text-gray-500"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Right fade + chevron button */}
            {canScrollRight && (
              <div className="absolute right-0 top-0 bottom-0 z-10 flex items-center pl-6 bg-gradient-to-l from-[#13131F] via-[#13131F]/90 to-transparent pointer-events-none">
                <button
                  type="button"
                  onClick={() => scrollRail(1)}
                  aria-label="Scroll categories right"
                  className="pointer-events-auto w-8 h-8 rounded-full bg-[#1C1C2E] hover:bg-[#6C3AFF] border border-white/15 text-white shadow-lg flex items-center justify-center transition-all active:scale-95"
                >
                  <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M7.5 5L12.5 10L7.5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {isFiltering && (
            <div className="flex items-center justify-between text-xs text-gray-400 pt-1 border-t border-white/5">
              <span>
                Showing <strong className="text-white">{filteredPosts.length}</strong>{" "}
                {filteredPosts.length === 1 ? "article" : "articles"}
                {category !== "All" && <span> in <strong className="text-[#00D4FF]">{category}</strong></span>}
                {search && <span> matching &quot;{search}&quot;</span>}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategory("All");
                }}
                className="text-[#6C3AFF] hover:text-[#00D4FF] font-semibold transition-colors"
              >
                Reset filters
              </button>
            </div>
          )}
        </section>

        {/* Posts grid */}
        {filteredPosts.length === 0 ? (
          <div className="bg-[#13131F] border border-white/5 rounded-3xl p-16 text-center mb-12">
            <div className="text-5xl mb-4">🔍</div>
            <h3 className="text-xl font-extrabold text-white mb-2">No articles found</h3>
            <p className="text-gray-500 mb-6">Try a different search or category</p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("All");
              }}
              className="px-6 py-3 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2EE0] text-white text-sm font-bold transition-all"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
            {filteredPosts.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="group bg-[#13131F] border border-white/5 rounded-2xl p-6 hover:border-[#6C3AFF]/40 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-900/20 flex flex-col gap-3"
              >
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-xs bg-[#6C3AFF]/10 text-[#6C3AFF] border border-[#6C3AFF]/20 px-2.5 py-1 rounded-full font-semibold">
                    {post.category}
                  </span>
                  <span className="text-xs text-gray-600">{post.readTime}</span>
                </div>
                <h2 className="font-extrabold text-white text-base leading-snug group-hover:text-[#6C3AFF] transition-colors line-clamp-2">
                  {post.title}
                </h2>
                <p className="text-gray-500 text-sm leading-relaxed line-clamp-2 flex-1">
                  {post.excerpt}
                </p>
                <div className="flex items-center justify-between pt-3 border-t border-white/5">
                  <time dateTime={post.publishedISO} className="text-xs text-gray-600">
                    {post.publishedAt}
                  </time>
                  <span className="text-xs text-[#6C3AFF] font-semibold group-hover:text-[#00D4FF] transition-colors">
                    Read article →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 mt-20 py-10 text-center bg-[#0A0A14] w-full min-w-0">
        <div className="max-w-7xl mx-auto px-4">
          <Link href="/" className="text-xl font-black tracking-tight">
            Purs<span className="text-[#6C3AFF]">Tech</span>
          </Link>
          <p className="text-xs text-gray-500 mt-1.5">
            84+ Free Browser-Based Online Tools — No Login, No Uploads, 100% Client-Side Privacy.
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4 text-xs text-gray-400">
            <Link href="/tools" className="hover:text-white transition-colors">All Tools</Link>
            <Link href="/blog" className="hover:text-white transition-colors">Blog &amp; Guides</Link>
            <Link href="/about" className="hover:text-white transition-colors">About Us</Link>
            <Link href="/contact" className="hover:text-white transition-colors">Contact</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
            <Link href="/disclaimer" className="hover:text-white transition-colors">Disclaimer</Link>
          </div>
          <p className="text-gray-600 text-xs mt-4">
            © 2026 PursTech · Engineered by <Link href="/about" className="text-gray-500 hover:text-gray-300">Mahad Ikram</Link>. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
