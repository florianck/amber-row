import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { checkWorkflowConfiguration, readProductionSettings, type Setting } from "../src/productionConfiguration.ts";

const settings: readonly Setting[] = [
  { name: "VERCEL_TOKEN", location: "github-environment-secret", workflows: ["deploy"] },
  { name: "PUBLIC_BASE_URL", location: "github-environment-variable", workflows: ["deploy"] },
  { name: "PublicBaseUrl", location: "vercel-production" },
];

describe("production configuration", () => {
  test("is absent while none of the GitHub environment settings is set", () => {
    assert.deepEqual(checkWorkflowConfiguration(settings, "deploy", { VERCEL_TOKEN: "", PUBLIC_BASE_URL: "" }), {
      state: "absent",
      missing: ["VERCEL_TOKEN", "PUBLIC_BASE_URL"],
    });
  });

  test("is partial while only some GitHub environment settings are set", () => {
    assert.deepEqual(checkWorkflowConfiguration(settings, "deploy", { VERCEL_TOKEN: "token" }), {
      state: "partial",
      missing: ["PUBLIC_BASE_URL"],
    });
  });

  test("is complete once every GitHub environment setting is set, since Vercel settings live in Vercel", () => {
    assert.deepEqual(checkWorkflowConfiguration(settings, "deploy", { VERCEL_TOKEN: "token", PUBLIC_BASE_URL: "https://x" }), {
      state: "complete",
      missing: [],
    });
  });

  test("ignores optional settings, which turn on extras such as the source map upload", () => {
    const withOptional: readonly Setting[] = [
      ...settings,
      { name: "SENTRY_AUTH_TOKEN", location: "github-environment-secret", workflows: ["deploy"], optional: true },
    ];

    assert.deepEqual(checkWorkflowConfiguration(withOptional, "deploy", { VERCEL_TOKEN: "token", PUBLIC_BASE_URL: "https://x" }), {
      state: "complete",
      missing: [],
    });
    assert.deepEqual(checkWorkflowConfiguration(withOptional, "deploy", { SENTRY_AUTH_TOKEN: "token" }), {
      state: "absent",
      missing: ["VERCEL_TOKEN", "PUBLIC_BASE_URL"],
    });
  });
});

describe("configuration of each production workflow", () => {
  const shared: readonly Setting[] = [
    { name: "NEON_DIRECT_CONNECTION_STRING", location: "github-environment-secret", workflows: ["deploy", "backup"] },
    { name: "VERCEL_TOKEN", location: "github-environment-secret", workflows: ["deploy"] },
    { name: "BACKUP_AGE_RECIPIENT", location: "github-repository-variable", workflows: ["backup"] },
  ];

  test("asks only for the settings the workflow uses", () => {
    assert.deepEqual(
      checkWorkflowConfiguration(shared, "backup", { NEON_DIRECT_CONNECTION_STRING: "Host=x", BACKUP_AGE_RECIPIENT: "age1x" }),
      { state: "complete", missing: [] },
    );
  });

  test("stays absent while only settings shared with another workflow are set, so a deployed app does not fail the backup", () => {
    assert.deepEqual(
      checkWorkflowConfiguration(shared, "backup", { NEON_DIRECT_CONNECTION_STRING: "Host=x", VERCEL_TOKEN: "token" }),
      { state: "absent", missing: ["BACKUP_AGE_RECIPIENT"] },
    );
  });

  test("is partial once one of its own settings is set and a shared one is missing", () => {
    assert.deepEqual(checkWorkflowConfiguration(shared, "backup", { BACKUP_AGE_RECIPIENT: "age1x" }), {
      state: "partial",
      missing: ["NEON_DIRECT_CONNECTION_STRING"],
    });
  });

  test("names the workflows that use every GitHub setting in the settings list", () => {
    const unused = readProductionSettings().filter(
      (setting) => setting.location !== "vercel-production" && (setting.workflows ?? []).length === 0,
    );

    assert.deepEqual(unused, []);
  });
});
