import type { NextConfig } from "next";

// Sent with every page: stops other sites showing ours inside a frame, stops
// browsers guessing file types, and keeps private links (dealer order pages)
// from being passed on to other sites.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },

  // Pin the project root to this folder. Without this, a stray
  // package-lock.json in C:\Users\USER-PC makes Next.js treat the whole user
  // folder as the project, watch it, and rebuild over and over.
  turbopack: {
    root: __dirname,
  },
  outputFileTracingRoot: __dirname,

  // Lets the dev server be opened through a temporary Cloudflare tunnel
  // (https://….trycloudflare.com) or from a phone on the home Wi-Fi, for
  // testing the phone scanner. Only affects `npm run dev`, not the live site.
  allowedDevOrigins: ["*.trycloudflare.com", "192.168.*.*"],
};

export default nextConfig;
