// public/admin-sw.js
// PursTech Admin PWA Service Worker (scoped strictly to /admin)
//
// SECURITY INVARIANTS:
//   1. NEVER intercepts or caches /api/* requests or non-GET requests.
//   2. NEVER caches authenticated /admin or /admin/* HTML responses.
//   3. Strict path guard: only handles navigations for /admin and /admin/*.
//   4. CSP-safe offline fallback (zero inline scripts or event handlers).
//   5. Wipes any non-static caches on ADMIN_LOGOUT message.

const CACHE_NAME = "purstech-admin-shell-v2";
const STATIC_ASSETS = [
  "/admin-icon-192.png",
  "/admin-icon-512.png",
  "/admin-icon-maskable-512.png",
];

const OFFLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <meta name="theme-color" content="#0D0D1A" />
  <title>PursTech Admin — Offline</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;
      background:#0A0A14;color:#fff;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
    .card{max-width:340px;background:#0D0D1A;border:1px solid rgba(255,255,255,.08);
      border-radius:16px;padding:28px 24px}
    h1{margin:0 0 8px;font-size:18px;font-weight:800}
    p{margin:0 0 20px;font-size:13px;color:#9ca3af;line-height:1.5}
    a.btn{display:block;background:#6C3AFF;color:#fff;text-decoration:none;border-radius:12px;
      padding:11px 18px;font-size:13px;font-weight:700}
  </style>
</head>
<body>
  <div class="card">
    <h1>You're offline</h1>
    <p>PursTech Admin requires a live connection to verify your session and load real-time data.</p>
    <a class="btn" href="/admin">Retry connection</a>
  </div>
</body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.origin && event.origin !== self.location.origin) return;
  if (event.data && event.data.type === "ADMIN_LOGOUT") {
    event.waitUntil(
      caches.keys().then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;

  // Never intercept non-GET, DevTools only-if-cached mismatch, or cross-origin requests
  if (req.method !== "GET") return;
  if (req.cache === "only-if-cached" && req.mode !== "same-origin") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // STRICT NETWORK-ONLY: never intercept /api/* routes
  if (url.pathname.startsWith("/api/")) return;

  // Static public icons: cache-first (never store error/opaque responses)
  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req))
    );
    return;
  }

  // Strict path guard: only handle navigations strictly inside /admin or /admin/*
  const isAdminPath = url.pathname === "/admin" || url.pathname.startsWith("/admin/");
  if (req.mode === "navigate" && isAdminPath) {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 503,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store, no-cache, must-revalidate",
            },
          })
      )
    );
  }
});
