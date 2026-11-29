import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { checkProductionConfiguration } from "../src/productionConfiguration.ts";

const settings = [
  { name: "VERCEL_TOKEN", location: "github-environment-secret" },
  { name: "PUBLIC_BASE_URL", location: "github-environment-variable" },
  { name: "PublicBaseUrl", location: "vercel-production" },
] as const;

describe("production configuration", () => {
  test("is absent while none of the GitHub environment settings is set", () => {
    assert.deepEqual(checkProductionConfiguration(settings, { VERCEL_TOKEN: "", PUBLIC_BASE_URL: "" }), {
      state: "absent",
      missing: ["VERCEL_TOKEN", "PUBLIC_BASE_URL"],
    });
  });

  test("is partial while only some GitHub environment settings are set", () => {
    assert.deepEqual(checkProductionConfiguration(settings, { VERCEL_TOKEN: "token" }), {
      state: "partial",
      missing: ["PUBLIC_BASE_URL"],
    });
  });

  test("is complete once every GitHub environment setting is set, since Vercel settings live in Vercel", () => {
    assert.deepEqual(checkProductionConfiguration(settings, { VERCEL_TOKEN: "token", PUBLIC_BASE_URL: "https://x" }), {
      state: "complete",
      missing: [],
    });
  });

  test("ignores optional settings, which turn on extras such as the source map upload", () => {
    const withOptional = [
      ...settings,
      { name: "SENTRY_AUTH_TOKEN", location: "github-environment-secret", optional: true },
    ] as const;

    assert.deepEqual(checkProductionConfiguration(withOptional, { VERCEL_TOKEN: "token", PUBLIC_BASE_URL: "https://x" }), {
      state: "complete",
      missing: [],
    });
    assert.deepEqual(checkProductionConfiguration(withOptional, { SENTRY_AUTH_TOKEN: "token" }), {
      state: "absent",
      missing: ["VERCEL_TOKEN", "PUBLIC_BASE_URL"],
    });
  });
});
