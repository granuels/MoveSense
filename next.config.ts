import type { NextConfig } from "next";

/**
 * Security headers on every response (a standard set for a site that has
 * no logins and embeds nothing):
 *   X-Content-Type-Options: nosniff  – browsers must trust our file types
 *   Referrer-Policy                  – don't leak full URLs to other sites
 *   X-Frame-Options: DENY            – nobody can show us inside their page
 *                                      (blocks "clickjacking")
 *   Permissions-Policy               – we never need camera, mic or location
 * (A full Content-Security-Policy is left out on purpose: Stockfish needs
 * WebAssembly in a worker and Next.js uses inline scripts; a strict policy
 * would need careful nonces. A good follow-up, not a launch blocker.)
 */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // don't advertise "X-Powered-By: Next.js"
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
