import type { NextConfig } from "next";

// Builds with webpack + the WebAssembly SWC compiler (see package.json scripts): Windows Smart App
// Control blocks Next's unsigned native SWC binary, and Turbopack only ships inside that binary.
// Tailwind runs through PostCSS (postcss.config.mjs).
const nextConfig: NextConfig = {
  // Every portal page is per-user and behind a login, so Cache Components stays off.
  poweredByHeader: false,
};

export default nextConfig;
