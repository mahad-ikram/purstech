import Link from "next/link";

export default function NotFound() {
  return (
    <main
      data-no-ads="true"
      className="min-h-screen bg-[#0A0A14] text-white flex items-center justify-center px-6 py-20"
    >
      <div className="max-w-lg w-full text-center bg-[#13131F] border border-white/10 rounded-3xl p-8 sm:p-10 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6C3AFF]/15 border border-[#6C3AFF]/30 text-[#A78BFA] text-xs font-bold uppercase tracking-wider mb-5">
          404 · Page Not Found
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-3">
          This page doesn&apos;t exist
        </h1>
        <p className="text-sm sm:text-base text-gray-400 leading-relaxed mb-8">
          The URL may have moved or been mistyped. Explore all 80+ free,
          browser-based tools or read our technical guides below.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2AE8] text-white text-sm font-bold transition-colors"
          >
            Back to Home
          </Link>
          <Link
            href="/tools"
            className="px-5 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/50 text-gray-200 text-sm font-bold transition-colors"
          >
            Browse All Tools
          </Link>
          <Link
            href="/blog"
            className="px-5 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/50 text-gray-200 text-sm font-bold transition-colors"
          >
            Read Blog
          </Link>
        </div>
      </div>
    </main>
  );
}
