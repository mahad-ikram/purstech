"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";

export const ADSENSE_PUBLISHER_ID = "ca-pub-6963502356186067";
const FUNDING_CHOICES_PUB_ID = "pub-6963502356186067";

const PRODUCTION_AD_HOSTS = new Set(["www.purstech.com", "purstech.com"]);

const MONETIZABLE_EXACT_PATHS = new Set([
  "/",
  "/tools",
  "/blog",
  "/about",
  "/word-counter",
  "/word-to-pdf",
]);

const MONETIZABLE_PREFIXES = ["/tools/", "/blog/", "/categories/"];

export function isProductionAdHost(): boolean {
  if (typeof window === "undefined") return false;
  return PRODUCTION_AD_HOSTS.has(window.location.hostname.toLowerCase());
}

export function isMonetizablePath(pathname: string): boolean {
  const clean = pathname || "/";
  if (MONETIZABLE_EXACT_PATHS.has(clean)) return true;
  return MONETIZABLE_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export function isNoAdsPage(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(document.querySelector('[data-no-ads="true"]'));
}

export default function AdSenseScript() {
  const pathname = usePathname() || "/";
  const [canLoad, setCanLoad] = useState(false);

  useEffect(() => {
    const allowed =
      isProductionAdHost() &&
      isMonetizablePath(pathname) &&
      !isNoAdsPage();

    if (!allowed) return;
    setCanLoad(true);

    // Signal Google Funding Choices (Ad Blocking Recovery) frame presence once
    const signalGooglefcPresent = () => {
      try {
        const framesMap = window.frames as unknown as Record<string, unknown>;
        if (!framesMap["googlefcPresent"]) {
          if (document.body) {
            const iframe = document.createElement("iframe");
            iframe.style.cssText =
              "width:0;height:0;border:none;z-index:-1000;left:-1000px;top:-1000px;display:none;";
            iframe.name = "googlefcPresent";
            iframe.setAttribute("aria-hidden", "true");
            document.body.appendChild(iframe);
          } else {
            window.setTimeout(signalGooglefcPresent, 50);
          }
        }
      } catch {
        // Ignore cross-frame or restricted environment errors safely
      }
    };

    signalGooglefcPresent();
  }, [pathname]);

  if (!canLoad) return null;

  return (
    <>
      <Script
        id="google-adsense-script"
        async
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_ID}`}
        crossOrigin="anonymous"
        strategy="afterInteractive"
      />
      <Script
        id="google-fc-adblock-recovery"
        async
        src={`https://fundingchoicesmessages.google.com/i/${FUNDING_CHOICES_PUB_ID}?ers=1`}
        strategy="afterInteractive"
      />
    </>
  );
}
