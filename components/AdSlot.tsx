"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ADSENSE_PUBLISHER_ID,
  isMonetizablePath,
  isNoAdsPage,
  isProductionAdHost,
} from "./AdSenseScript";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSlotProps {
  slot: string;
  variant?: "display" | "in-article";
  className?: string;
  instanceId?: string;
}

export default function AdSlot({
  slot,
  variant = "display",
  className = "",
  instanceId = "default",
}: AdSlotProps) {
  const pathname = usePathname() || "/";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedKeyRef = useRef<string | null>(null);

  const [eligible, setEligible] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const slotKey = `${pathname}:${slot}:${variant}:${instanceId}`;

  useEffect(() => {
    setCollapsed(false);
    const allowed =
      isProductionAdHost() &&
      isMonetizablePath(pathname) &&
      !isNoAdsPage();
    setEligible(allowed);
  }, [pathname, slot, variant]);

  useEffect(() => {
    if (!eligible) return;
    const container = containerRef.current;
    const insEl = insRef.current;
    if (!container || !insEl) return;

    const pushAd = () => {
      if (pushedKeyRef.current === slotKey) return;
      pushedKeyRef.current = slotKey;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        // Ignore duplicate-push or ad-blocker errors safely
      }
    };

    // Observe official Google data-ad-status="unfilled" and collapse ONLY if
    // the slot is still in or below the viewport (never cause an upward scroll jump)
    const mutationObserver = new MutationObserver(() => {
      if (insEl.getAttribute("data-ad-status") === "unfilled") {
        const rect = container.getBoundingClientRect();
        if (rect.top >= 0) {
          setCollapsed(true);
        }
      }
    });
    mutationObserver.observe(insEl, {
      attributes: true,
      attributeFilter: ["data-ad-status"],
    });

    // Lazy-push when approaching viewport to maximize Active View Viewable % & CPM bids
    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              pushAd();
              intersectionObserver?.disconnect();
              break;
            }
          }
        },
        { rootMargin: "300px 0px" }
      );
      intersectionObserver.observe(container);
    } else {
      pushAd();
    }

    return () => {
      mutationObserver.disconnect();
      intersectionObserver?.disconnect();
    };
  }, [eligible, slotKey]);

  if (!eligible || collapsed) return null;

  return (
    <div
      ref={containerRef}
      key={slotKey}
      className={`my-8 w-full min-h-[120px] sm:min-h-[250px] overflow-hidden rounded-2xl border border-white/5 bg-[#13131F]/50 px-3 py-2.5 text-center ${className}`}
      aria-label="Advertisements"
    >
      <div className="mb-1.5 text-[10px] font-medium uppercase tracking-widest text-gray-500">
        Advertisements
      </div>
      {variant === "in-article" ? (
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: "block", textAlign: "center" }}
          data-ad-layout="in-article"
          data-ad-format="fluid"
          data-ad-client={ADSENSE_PUBLISHER_ID}
          data-ad-slot={slot}
        />
      ) : (
        <ins
          ref={insRef}
          className="adsbygoogle"
          style={{ display: "block" }}
          data-ad-client={ADSENSE_PUBLISHER_ID}
          data-ad-slot={slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      )}
    </div>
  );
}
