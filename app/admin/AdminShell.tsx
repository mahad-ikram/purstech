"use client";

// app/admin/AdminShell.tsx
// ─────────────────────────────────────────────────────────────────────────────
// Hardened Admin PWA shell — desktop sidebar + mobile bottom tab bar + topbar
// + visibility-aware unread badge with 401 session-expiry auto-redirect
// + PWA Service Worker registration & Android/iOS Install App prompt.
//
// SECURITY: authentication is enforced at the edge by proxy.ts. On logout or
// 401 session expiry, hard-replaces location to /admin/login to clear Next.js
// client router cache and prevent Android Back-button data exposure.
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const NAV_ITEMS = [
  { icon: "📊", label: "Dashboard",  href: "/admin"           },
  { icon: "💬", label: "Messages",   href: "/admin/messages"  },
  { icon: "🔧", label: "Tools",      href: "/admin/tools"     },
  { icon: "🏢", label: "Company OS", href: "/admin/agents"    },
  { icon: "🎬", label: "UGC Studio", href: "/admin/creative"  },
  { icon: "💼", label: "LinkedIn",   href: "/admin/linkedin"  },
  { icon: "🛡️", label: "Security",   href: "/admin/security"  },
  { icon: "📝", label: "Blog",       href: "/admin/blog"      },
  { icon: "💰", label: "Revenue",    href: "/admin/revenue"   },
  { icon: "🔍", label: "SEO",        href: "/admin/seo"       },
  { icon: "👥", label: "Users",      href: "/admin/users"     },
  { icon: "⚙️", label: "Settings",   href: "/admin/settings"  },
];

const MOBILE_TABS = [
  { icon: "📊", label: "Home",    href: "/admin"          },
  { icon: "💬", label: "Inbox",   href: "/admin/messages" },
  { icon: "🏢", label: "OS",      href: "/admin/agents"   },
  { icon: "💰", label: "Revenue", href: "/admin/revenue"  },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newMessages, setNewMessages] = useState<number | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  // ── Register /admin-scoped PWA Service Worker & install listeners ───────
  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || "";
    const isTouchMac = /Macintosh/.test(ua) && (window.navigator.maxTouchPoints || 0) > 1;
    setIsIos((/iPad|iPhone|iPod/.test(ua) || isTouchMac) && !(window as Window & { MSStream?: unknown }).MSStream);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/admin-sw.js", { scope: "/admin" })
        .then((reg) => {
          swRegRef.current = reg;
        })
        .catch(() => {
          // Non-fatal: admin panel works normally without SW
        });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
      setShowIosGuide(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  // ── Mobile drawer scroll lock + Escape key handling ─────────────────────
  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sidebarOpen]);

  // ── Visibility-aware unread polling + instant 401 session-expiry guard ──
  const fetchNewCount = useCallback(() => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") {
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    fetch("/api/admin/messages?status=new&limit=1", {
      cache: "no-store",
      signal: ctrl.signal,
    })
      .then((r) => {
        if (r.status === 401) {
          window.location.replace("/admin/login");
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((j) => {
        if (j !== null) setNewMessages(j?.counts?.new ?? 0);
      })
      .catch((err) => {
        if (err && err.name === "AbortError") return;
        setNewMessages(null);
      });
  }, []);

  useEffect(() => {
    if (pathname?.startsWith("/admin/login")) return;
    fetchNewCount();
    const id = setInterval(fetchNewCount, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        swRegRef.current?.update().catch(() => {});
        fetchNewCount();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
      abortRef.current?.abort();
    };
  }, [pathname, fetchNewCount]);

  const handleInstallClick = async () => {
    if (installPrompt) {
      const promptEvent = installPrompt;
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch {
        // Ignore browser-cancelled or already-consumed prompt errors
      } finally {
        setInstallPrompt(null);
      }
      return;
    }
    if (isIos && !isStandalone) {
      setShowIosGuide((prev) => !prev);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "ADMIN_LOGOUT" });
      }
      await fetch("/api/admin/logout", { method: "POST", cache: "no-store" });
    } catch {
      // Ignore — proxy.ts enforces auth on next request either way
    }
    // Hard replace clears Next.js client router cache & prevents Back-button leaks
    window.location.replace("/admin/login");
  };

  // Login page renders without sidebar/chrome (SW still registered above)
  if (pathname?.startsWith("/admin/login")) return <>{children}</>;

  const canShowInstall = !isStandalone && (installPrompt !== null || isIos);

  return (
    <div className="min-h-screen bg-[#0A0A14] text-white flex font-sans">

      {/* ── Mobile overlay ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ── */}
      <aside
        aria-label="Admin navigation"
        className={`
        fixed top-0 left-0 h-full w-64 bg-[#0D0D1A] border-r border-white/5
        flex flex-col z-50 transition-transform duration-300
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        lg:translate-x-0 lg:static lg:z-auto
      `}
      >
        {/* Logo */}
        <div className="p-6 border-b border-white/5 flex items-start justify-between">
          <div>
            <Link href="/" className="text-xl font-black">
              Purs<span className="text-[#6C3AFF]">Tech</span>
            </Link>
            <div className="text-xs text-gray-600 mt-1 font-medium">Admin Panel</div>
            <div className="flex items-center gap-1.5 mt-2">
              <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
              <span className="text-xs text-green-400 font-semibold">All systems live</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden text-gray-500 hover:text-white p-1 text-base"
          >
            ✕
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/admin" && pathname.startsWith(item.href));
            const hasBadge =
              item.href === "/admin/messages" &&
              newMessages != null &&
              newMessages > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? "bg-[#6C3AFF] text-white shadow-lg shadow-violet-900/30"
                    : "text-gray-500 hover:text-white hover:bg-white/5"
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span className="flex-1">{item.label}</span>
                {hasBadge ? (
                  <span className="bg-[#FF3A6C] text-white text-[10px] font-bold px-2 py-0.5 rounded-full min-w-[22px] text-center">
                    {newMessages! > 99 ? "99+" : newMessages}
                  </span>
                ) : active ? (
                  <span className="w-1.5 h-1.5 bg-white rounded-full" />
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className="p-4 border-t border-white/5 space-y-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {canShowInstall && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#6C3AFF]/15 text-[#A78BFA] border border-[#6C3AFF]/30 hover:bg-[#6C3AFF]/25 transition-all"
            >
              <span>📲</span> Install Phone App
            </button>
          )}
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-gray-500 hover:text-white hover:bg-white/5 transition-all"
          >
            <span>🌐</span> View Live Site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-gray-500 hover:text-red-400 hover:bg-red-500/5 disabled:opacity-50 transition-all"
          >
            <span>🚪</span> {loggingOut ? "Logging out..." : "Log Out"}
          </button>
        </div>
      </aside>

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar */}
        <header className="bg-[#0D0D1A] border-b border-white/5 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden text-gray-400 hover:text-white transition-colors p-1 text-lg"
            >
              ☰
            </button>
            <Link href="/admin" className="lg:hidden text-base font-black tracking-tight">
              Purs<span className="text-[#6C3AFF]">Tech</span>
              <span className="text-[11px] font-semibold text-gray-500 ml-1.5">OS</span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            {canShowInstall && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="flex items-center gap-1.5 bg-[#6C3AFF]/15 border border-[#6C3AFF]/40 text-[#C4B5FD] rounded-full px-3 py-1.5 text-xs font-semibold hover:bg-[#6C3AFF]/25 transition-all"
              >
                <span>📲</span>
                <span>Install App</span>
              </button>
            )}
            {newMessages != null && newMessages > 0 && (
              <Link
                href="/admin/messages"
                className="hidden sm:flex items-center gap-2 bg-[#FF3A6C]/10 border border-[#FF3A6C]/30 rounded-full px-3 py-1.5 text-xs hover:bg-[#FF3A6C]/20 transition-all"
              >
                <span className="text-base">💬</span>
                <span className="text-[#FF3A6C] font-bold">{newMessages} new</span>
              </Link>
            )}
            <div className="hidden sm:flex items-center gap-2 bg-[#13131F] border border-white/5 rounded-full px-3 py-1.5 text-xs">
              <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
              <span className="text-gray-400">purstech.com</span>
            </div>
            <div className="w-8 h-8 rounded-full bg-[#6C3AFF] flex items-center justify-center text-sm font-black">
              P
            </div>
          </div>
        </header>

        {/* iOS Safari Add-to-Home-Screen Helper Banner */}
        {showIosGuide && (
          <div className="bg-[#16132B] border-b border-[#6C3AFF]/30 px-4 py-3 flex items-center justify-between gap-3 text-xs text-gray-200">
            <span>
              To install on iPhone/iPad: tap the Safari <strong>Share</strong> icon, then choose{" "}
              <strong>Add to Home Screen</strong>.
            </span>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="text-gray-400 hover:text-white font-bold px-2 py-1"
              aria-label="Dismiss install guide"
            >
              ✕
            </button>
          </div>
        )}

        {/* Page content (extra bottom clearance on mobile for fixed tab bar) */}
        <main className="flex-1 p-4 md:p-6 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-6 overflow-auto">
          {children}
        </main>

        {/* ── Mobile Bottom Tab Bar (< lg) ── */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0D0D1A]/95 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-16">
            {MOBILE_TABS.map((tab) => {
              const active =
                pathname === tab.href ||
                (tab.href !== "/admin" && pathname.startsWith(tab.href));
              const hasBadge =
                tab.href === "/admin/messages" &&
                newMessages != null &&
                newMessages > 0;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    active ? "text-[#A78BFA]" : "text-gray-500 hover:text-gray-300"
                  }`}
                >
                  <span className="text-lg leading-none">{tab.icon}</span>
                  <span>{tab.label}</span>
                  {hasBadge && (
                    <span className="absolute top-1.5 right-3 bg-[#FF3A6C] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full min-w-[16px] text-center leading-none">
                      {newMessages! > 99 ? "99+" : newMessages}
                    </span>
                  )}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-gray-500 hover:text-gray-300 transition-colors"
            >
              <span className="text-lg leading-none">☰</span>
              <span>More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
