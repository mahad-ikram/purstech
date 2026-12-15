// app/admin/layout.tsx
// Server Component wrapper providing PWA metadata, iOS standalone tags,
// viewport theme color, formatDetection off, and robots noindex for /admin.

import type { Metadata, Viewport } from "next";
import AdminShell from "./AdminShell";

export const metadata: Metadata = {
  title: {
    default: "PursTech Admin OS",
    template: "%s | PursTech Admin",
  },
  description: "PursTech Admin Control Panel",
  manifest: "/admin-manifest.webmanifest",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
  formatDetection: {
    telephone: false,
    date: false,
    address: false,
    email: false,
  },
  icons: {
    icon: [
      { url: "/admin-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/admin-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/admin-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "PursTech Admin",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#0D0D1A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
