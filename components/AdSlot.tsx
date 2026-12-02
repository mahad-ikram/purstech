"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSlotProps {
  slot: string;
  variant?: "display" | "in-article";
  className?: string;
}

export default function AdSlot({
  slot,
  variant = "display",
  className = "",
}: AdSlotProps) {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (pushedRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense duplicate-push or ad-blocker errors safely
    }
  }, [slot]);

  return (
    <div
      className={`my-8 w-full min-h-[100px] overflow-hidden rounded-2xl border border-white/5 bg-[#13131F]/50 px-3 py-2.5 text-center ${className}`}
      aria-label="Advertisement"
    >
      <div className="mb-1.5 text-[10px] font-medium uppercase tracking-widest text-gray-500">
        Advertisement
      </div>
      {variant === "in-article" ? (
        <ins
          className="adsbygoogle"
          style={{ display: "block", textAlign: "center" }}
          data-ad-layout="in-article"
          data-ad-format="fluid"
          data-ad-client="ca-pub-6963502356186067"
          data-ad-slot={slot}
        />
      ) : (
        <ins
          className="adsbygoogle"
          style={{ display: "block" }}
          data-ad-client="ca-pub-6963502356186067"
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      )}
    </div>
  );
}
