import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable static optimization where possible
  reactStrictMode: true,

  // Next 15 streams page metadata into <body> for every user agent outside its bot list
  // (Googlebot included), where Google ignores the canonical. Treat all agents as
  // HTML-limited so title/canonical/robots are always rendered in <head>.
  htmlLimitedBots: /.*/,

  // Enable standalone output for Docker / SSR deployment
  output: 'standalone',

  // Image optimization
  images: {
    unoptimized: true,
    // Many of our "png" assets in /public are actually inline SVG content (exported from Figma).
    // Allow SVGs so Next/Image doesn't throw at runtime (which can cause 500s in dev).
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },

  // Headers for multi-tenant support
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
        ],
      },
    ];
  },
};

export default nextConfig;



