"use client";

import { useState } from "react";
import Link from "next/link";

const SAFE_YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export interface LiteYouTubeProps {
  videoId: string;
  title: string;
  thumbnailUrl?: string;
  orientation?: "16:9" | "9:16";
  toolSlug?: string;
  toolName?: string;
}

export default function LiteYouTubeEmbed({
  videoId,
  title,
  thumbnailUrl,
  orientation = "16:9",
  toolSlug,
  toolName,
}: LiteYouTubeProps) {
  const [playing, setPlaying] = useState(false);
  const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const [imgSrc, setImgSrc] = useState(thumbnailUrl || fallbackThumb);

  if (!SAFE_YT_ID_RE.test(videoId)) return null;

  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`;

  // ── 9:16 Vertical YouTube Short → 2-Column Split Product Showcase Card ─────
  if (orientation === "9:16") {
    return (
      <section
        aria-label={`Video tutorial: ${title}`}
        className="my-10 bg-[#13131F] border border-[#6C3AFF]/25 rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="w-full max-w-[260px] shrink-0">
            <div className="relative aspect-[9/16] w-full overflow-hidden rounded-xl bg-[#0A0A14] border border-white/10">
              {playing ? (
                <iframe
                  src={embedUrl}
                  title={title}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 h-full w-full border-0"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setPlaying(true)}
                  aria-label={`Play video: ${title}`}
                  className="group relative h-full w-full cursor-pointer text-left"
                >
                  <img
                    src={imgSrc}
                    alt={title}
                    loading="lazy"
                    onError={() => {
                      if (imgSrc !== fallbackThumb) setImgSrc(fallbackThumb);
                    }}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#6C3AFF] text-white shadow-lg shadow-[#6C3AFF]/40 transition-transform group-hover:scale-110">
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6 ml-0.5">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                  </span>
                  <span className="absolute bottom-3 left-3 right-3 text-xs font-semibold text-white/95 line-clamp-2">
                    ▶ Watch 60s Walkthrough
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 text-center sm:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#6C3AFF]/15 border border-[#6C3AFF]/30 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#A78BFA] mb-3">
              ▶ Quick Video Walkthrough
            </span>
            <h2 className="text-xl font-extrabold text-white leading-snug mb-2">{title}</h2>
            <p className="text-sm text-gray-400 leading-relaxed mb-5">
              See the exact workflow in under a minute — 100% browser-based, zero uploads, and completely free.
            </p>
            {toolSlug && (
              <Link
                href={`/tools/${toolSlug}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] px-5 py-3 text-sm font-bold text-white transition-all"
              >
                <span>Launch {toolName || "Free Tool"} Now</span>
                <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
        </div>
      </section>
    );
  }

  // ── 16:9 Landscape Video → Full-Width Privacy-Mode Player + Tool CTA ───────
  return (
    <section
      aria-label={`Video tutorial: ${title}`}
      className="my-10 bg-[#13131F] border border-[#6C3AFF]/25 rounded-2xl overflow-hidden"
    >
      <div className="relative aspect-video w-full bg-[#0A0A14]">
        {playing ? (
          <iframe
            src={embedUrl}
            title={title}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play video: ${title}`}
            className="group relative h-full w-full cursor-pointer text-left"
          >
            <img
              src={imgSrc}
              alt={title}
              loading="lazy"
              onError={() => {
                if (imgSrc !== fallbackThumb) setImgSrc(fallbackThumb);
              }}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#6C3AFF] text-white shadow-xl shadow-[#6C3AFF]/40 transition-transform group-hover:scale-110">
                <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7 ml-1">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#A78BFA] mb-1">▶ Video Guide</p>
          <h2 className="text-base font-bold text-white">{title}</h2>
        </div>
        {toolSlug && (
          <Link
            href={`/tools/${toolSlug}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6C3AFF] hover:bg-[#5829E0] px-4 py-2.5 text-xs font-bold text-white transition-all shrink-0"
          >
            <span>Try {toolName || "Free Tool"}</span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </div>
    </section>
  );
}
