import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vitest/config";

const apiDuringDevelopment = process.env.API_URL ?? "http://localhost:8080";
const buildVersion = process.env.BUILD_VERSION ?? "local";

const colors = { background: "#0f0d0b", amber: "#e2a24c" };

function stampBuildVersion(): Plugin {
  return {
    name: "amber-row:build-version",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { name: "build-version", content: buildVersion }, injectTo: "head" },
    ],
  };
}

const installableApp = VitePWA({
  registerType: "prompt",
  injectRegister: false,
  includeManifestIcons: false,
  manifest: {
    id: "/",
    name: "Amber Row",
    short_name: "Amber Row",
    description: "Deine Hausbar",
    lang: "de",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: colors.background,
    theme_color: colors.amber,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  },
  workbox: {
    globPatterns: ["**/*.{js,css,html,woff2,png,svg}"],
    clientsClaim: true,
    navigateFallback: "/index.html",
    navigateFallbackDenylist: [/^\/api\//u, /^\/robots\.txt$/u],
    runtimeCaching: [
      {
        // Bottle photos come straight from the public bucket, another origin. <img> loads them without CORS, so the
        // responses are opaque (status 0), and Workbox's CacheFirst caches them only when status 0 is allowed.
        urlPattern: ({ request, sameOrigin }) => !sameOrigin && request.destination === "image",
        handler: "CacheFirst",
        options: {
          cacheName: "bottle-photos",
          cacheableResponse: { statuses: [0, 200] },
          expiration: { maxEntries: 300, purgeOnQuotaError: true },
        },
      },
    ],
  },
});

export default defineConfig({
  define: { "import.meta.env.BUILD_VERSION": JSON.stringify(buildVersion) },
  plugins: [
    tanstackRouter(),
    tailwindcss(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    stampBuildVersion(),
    installableApp,
  ],
  server: {
    proxy: {
      "/api": apiDuringDevelopment,
      "/robots.txt": apiDuringDevelopment,
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "app",
          environment: "jsdom",
          include: ["src/**/*.test.{ts,tsx}"],
          setupFiles: ["./src/testing/setup.ts"],
        },
      },
      {
        test: {
          name: "tooling",
          environment: "node",
          // oxlint's RuleTester registers its cases through the global describe and it.
          globals: true,
          include: ["lint-rules/**/*.test.ts", "scripts/**/*.test.ts"],
        },
      },
    ],
  },
});
