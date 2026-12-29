import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is static, so the build is a plain folder, out/, that Cloudflare Pages can serve.
  output: "export",
  devIndicators: false,
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
