import type { NextConfig } from "next";
import { getSecurityHeaders } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  eslint: {
    // All ESLint rules are set to "warn" level so they won't fail the build.
    // Set SKIP_ESLINT=true in env vars to skip ESLint entirely during builds.
    ignoreDuringBuilds: process.env.SKIP_ESLINT === "true",
  },
  typescript: {
    // `npm run typecheck` must pass; CI/build will fail on TS errors when this is false.
    ignoreBuildErrors: false,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: getSecurityHeaders(),
      },
    ];
  },
};

export default nextConfig;
