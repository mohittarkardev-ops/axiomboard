import type { NextConfig } from "next";

const BUILD_ID =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
  process.env.VERCEL_DEPLOYMENT_ID ||
  `build-${Date.now()}`;

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_ID: BUILD_ID,
  },
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  async headers() {
    const htmlNoCache = [
      {
        key: "Cache-Control",
        value:
          "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      },
      { key: "CDN-Cache-Control", value: "no-store" },
      { key: "Vercel-CDN-Cache-Control", value: "no-store" },
      { key: "Pragma", value: "no-cache" },
      { key: "Expires", value: "0" },
    ];
    return [
      {
        // Explicit root HTML route: never cache across devices or CDNs
        source: "/",
        headers: htmlNoCache,
      },
      {
        // All non-static App Router pages
        source: "/((?!_next/static|_next/image|icons|pdfjs|api).*)",
        headers: htmlNoCache,
      },
      {
        // Always revalidate non-hashed public assets (3D icons & PDF.js worker)
        source: "/(icons|pdfjs)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, must-revalidate",
          },
        ],
      },
      {
        // Version endpoint must always reflect live deployment immediately
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate, max-age=0",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
