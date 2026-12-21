import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages read the signed-in user on every request, so the classic dynamic rendering model is used.
  cacheComponents: false,
  serverExternalPackages: ["@electric-sql/pglite", "exceljs", "pdfkit", "mammoth"],
  // The official template and the PDF fonts are read from disk at runtime.
  outputFileTracingIncludes: {
    "/**": ["./templates/**", "./assets/**"],
  },
  experimental: {
    serverActions: { bodySizeLimit: "5mb" },
  },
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
