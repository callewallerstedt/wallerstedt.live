import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  typedRoutes: true,
  images: {
    // Playlist covers come straight from Spotify.
    remotePatterns: [
      { protocol: "https", hostname: "**.spotifycdn.com" },
      { protocol: "https", hostname: "i.scdn.co" },
    ],
  },
  experimental: {
    // Tab switches reuse the last RSC payload instead of waiting on the ledger.
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  async redirects() {
    return [
      { source: "/os/:path*", destination: "/bolag/:path*", permanent: false },
    ];
  },
  async headers() {
    const privateHeaders = [
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
    ];

    return [
      {
        source: "/vault/:path*",
        headers: privateHeaders,
      },
      {
        source: "/os",
        headers: privateHeaders,
      },
      {
        source: "/os/:path*",
        headers: privateHeaders,
      },
      {
        source: "/bolag",
        headers: privateHeaders,
      },
      {
        source: "/bolag/:path*",
        headers: privateHeaders,
      },
      {
        source: "/trading",
        headers: privateHeaders,
      },
      {
        source: "/trading/:path*",
        headers: privateHeaders,
      },
      {
        source: "/api/accounting/:path*",
        headers: privateHeaders,
      },
      {
        source: "/api/os/:path*",
        headers: privateHeaders,
      },
      {
        source: "/api/trading/:path*",
        headers: privateHeaders,
      },
      {
        source: "/agent/:path*",
        headers: privateHeaders,
      },
      {
        source: "/:key/live",
        headers: privateHeaders,
      },
      {
        source: "/live/:key",
        headers: privateHeaders,
      },
      {
        source: "/elon.shortcut",
        headers: [
          { key: "Content-Type", value: "application/vnd.apple.shortcut" },
          { key: "Content-Disposition", value: 'attachment; filename="Elon.shortcut"' },
        ],
      },
      {
        source: "/accounting-sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
      {
        source: "/bolag-sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
};

export default nextConfig;
