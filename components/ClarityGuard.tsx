"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isProductionAdHost } from "./AdSenseScript";

const CLARITY_PROJECT_ID = "xcn63iiqpm";

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
    __tcfapi?: (
      command: string,
      version: number,
      callback: (
        tcData: {
          gdprApplies?: boolean;
          eventStatus?: string;
          purpose?: { consents?: Record<string, boolean> };
        } | null,
        success: boolean
      ) => void
    ) => void;
    __purstechClarityLoaded?: boolean;
  }
}

function isLikelyEeaTimezone(): boolean {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    return (
      tz.startsWith("Europe/") ||
      tz === "Atlantic/Reykjavik" ||
      tz === "Atlantic/Canary" ||
      tz === "Atlantic/Azores" ||
      tz === "Atlantic/Madeira"
    );
  } catch {
    return false;
  }
}

export default function ClarityGuard() {
  const pathname = usePathname() || "/";
  const isAdminRoute = pathname === "/admin" || pathname.startsWith("/admin/");

  useEffect(() => {
    if (isAdminRoute || !isProductionAdHost()) return;

    let cancelled = false;

    const loadClarity = (grantCookies: boolean) => {
      if (cancelled) return;
      if (!window.__purstechClarityLoaded) {
        window.__purstechClarityLoaded = true;
        const c = window as unknown as Record<string, unknown>;
        if (typeof c.clarity !== "function") {
          const fn = function (...args: unknown[]) {
            ((fn as unknown as { q: unknown[][] }).q =
              (fn as unknown as { q: unknown[][] }).q || []).push(args);
          };
          c.clarity = fn;
        }
        const script = document.createElement("script");
        script.async = true;
        script.src = `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}?ref=bwt`;
        const firstScript = document.getElementsByTagName("script")[0];
        if (firstScript?.parentNode) {
          firstScript.parentNode.insertBefore(script, firstScript);
        } else {
          document.head.appendChild(script);
        }
      }
      try {
        window.clarity?.("consent", grantCookies);
      } catch {
        // Ignore if Clarity is blocked by browser privacy tools
      }
    };

    const bindTcf = (): boolean => {
      if (typeof window.__tcfapi !== "function") return false;
      try {
        window.__tcfapi("addEventListener", 2, (tcData, success) => {
          if (cancelled || !success || !tcData) return;
          if (tcData.gdprApplies === false) {
            loadClarity(true);
            return;
          }
          if (
            tcData.eventStatus === "useractioncomplete" ||
            tcData.eventStatus === "tcloaded"
          ) {
            const hasConsent = Boolean(tcData.purpose?.consents?.["1"]);
            loadClarity(hasConsent);
          }
        });
        return true;
      } catch {
        return false;
      }
    };

    if (bindTcf()) return;

    // Poll briefly while afterInteractive Google CMP initializes __tcfapi
    const likelyEea = isLikelyEeaTimezone();
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (bindTcf()) {
        window.clearInterval(timer);
        return;
      }
      if (attempts >= 12) {
        window.clearInterval(timer);
        // Never enable Clarity cookies without consent in EEA/UK/CH
        loadClarity(!likelyEea);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isAdminRoute]);

  return null;
}
