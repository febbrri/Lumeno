import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    // Use this app's root instead of inferring it from ../package-lock.json.
    root: __dirname,
  },
  experimental: {
    // Do not restore stale route artifacts between development sessions.
    turbopackFileSystemCacheForDev: false,
  },
};

export default nextConfig;

