import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

// Without an explicit VITE_SITE_URL, use SITE_URL or the production domain that Vercel provides.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const fallbackSiteUrl = process.env.SITE_URL || (vercelHost && `https://${vercelHost}`);
if (fallbackSiteUrl && !loadEnv("production", fileURLToPath(new URL(".", import.meta.url)), "VITE_").VITE_SITE_URL) {
  process.env.VITE_SITE_URL = fallbackSiteUrl;
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@shared": fileURLToPath(new URL("../shared", import.meta.url)),
    },
  },
  server: { port: 5173, fs: { allow: [".."] } },
  preview: { port: 4173 },
  build: {
    target: "es2022",
    sourcemap: false,
    cssCodeSplit: true,
    // The prerender script reads this to preload each route's chunk.
    manifest: true,
    // The one chunk above 500 kB is the Firestore SDK, which is only loaded on demand.
    chunkSizeWarningLimit: 600,
    // Vendor groups cache independently of app code. The Firebase SDK is
    // only ever loaded through dynamic import() (booking submit, tracking, admin).
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "vendor-react", test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/, priority: 30 },
            { name: "vendor-motion", test: /node_modules[\\/]motion|framer-motion|motion-dom|motion-utils/, priority: 20 },
            { name: "vendor-forms", test: /node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
  },
});
