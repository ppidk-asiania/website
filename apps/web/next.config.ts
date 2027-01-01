import path from "node:path";
import type { NextConfig } from "next";
import { securityHeaders, TRANSPILE_PACKAGES } from "@website/config/next";

const standalone: NextConfig =
  process.env["NEXT_OUTPUT"] === "standalone"
    ? { output: "standalone", outputFileTracingRoot: path.resolve(import.meta.dirname, "../..") }
    : {};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  cacheComponents: true,
  // Admin changes arrive at once (/api/revalidate); if that call is lost, old content is gone within 5 minutes.
  cacheLife: { minutes: { stale: 300, revalidate: 60, expire: 300 } },
  experimental: { authInterrupts: true },
  transpilePackages: TRANSPILE_PACKAGES,
  serverExternalPackages: ["mysql2"],
  ...standalone,
  async redirects() {
    return [
      { source: "/articles", destination: "/news", permanent: true },
      // Old account pages moved to the settings tabs; links in sent e-mails still use them.
      { source: "/account", destination: "/settings/account", permanent: true },
      {
        source: "/account/:tab(profile|signature)",
        destination: "/settings/:tab",
        permanent: true,
      },
      { source: "/settings", destination: "/settings/profile", permanent: false },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders("SAMEORIGIN") }];
  },
};

export default nextConfig;
