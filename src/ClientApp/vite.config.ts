import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const apiDuringDevelopment = process.env.API_URL ?? "http://localhost:8080";

export default defineConfig({
  plugins: [tanstackRouter(), tailwindcss(), react(), babel({ presets: [reactCompilerPreset()] })],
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
