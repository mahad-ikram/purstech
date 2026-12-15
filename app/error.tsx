"use client";

import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main
      data-no-ads="true"
      className="min-h-screen bg-[#0A0A14] text-white flex items-center justify-center px-6 py-20"
    >
      <div className="max-w-lg w-full text-center bg-[#13131F] border border-white/10 rounded-3xl p-8 sm:p-10 shadow-2xl">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold uppercase tracking-wider mb-5">
          Unexpected Error
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-3">
          Something went wrong
        </h1>
        <p className="text-sm text-gray-400 leading-relaxed mb-8">
          Please try reloading this view, or return to the PursTech homepage.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-[#6C3AFF] hover:bg-[#5B2AE8] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl bg-[#0A0A14] border border-white/10 hover:border-[#6C3AFF]/50 text-gray-200 text-sm font-bold transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
