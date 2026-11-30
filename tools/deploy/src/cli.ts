import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkProductionConfiguration, readPreviewSettings, readProductionSettings } from "./productionConfiguration.ts";
import { neonApiUrl } from "./neon.ts";
import { deployPreview, type PreviewSettings, removePreview } from "./preview.ts";
import { pruneImages } from "./pruneImages.ts";
import { smokeCheck } from "./smokeCheck.ts";

const usage =
  "usage: npm run deploy -- check-configuration" +
  " | check-preview-configuration" +
  " | smoke-check --base-url <url> --expected-version <version> [--attempts <n>]" +
  " | prune-images --current <deployment> [--previous <deployment>] [--dry-run]" +
  " | deploy-preview --pull-request <n> --commit <sha> --migration-bundle <path>" +
  " | remove-preview --pull-request <n>";

const required = (value: string | undefined, name: string): string => {
  if (value === undefined || value === "") {
    throw new Error(`${usage}\nmissing ${name}`);
  }
  return value;
};

const environment = (name: string): string => required(process.env[name], name);

const previewSettings = (): PreviewSettings => ({
  neon: {
    apiUrl: process.env["NEON_API_URL"] ?? neonApiUrl,
    apiKey: environment("NEON_API_KEY"),
    projectId: environment("NEON_PROJECT_ID"),
    pollDelayMs: 500,
  },
  database: environment("NEON_DATABASE_NAME"),
  role: environment("NEON_ROLE_NAME"),
  photoBucket: environment("PHOTO_STORE_BUCKET"),
  aliasPrefix: environment("PREVIEW_ALIAS_PREFIX"),
  repository: environment("GITHUB_REPOSITORY"),
});

const pullRequestNumber = (value: string | undefined): number => {
  const number = Number(required(value, "--pull-request"));
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw new Error(`${usage}\n--pull-request must be a pull request number`);
  }
  return number;
};

const [command, ...args] = process.argv.slice(2);

switch (command) {
  case "check-configuration": {
    const { state, missing } = checkProductionConfiguration(readProductionSettings(), process.env);
    appendFileSync(required(process.env["GITHUB_OUTPUT"], "GITHUB_OUTPUT"), `configured=${state === "complete"}\n`);
    if (state === "absent") {
      console.log(
        "::notice title=Production deploy skipped::The production environment is not configured yet. " +
          "Set its settings from tools/deploy/production-settings.json to deploy.",
      );
    } else if (state === "partial") {
      console.log(`::error title=Production configuration incomplete::Missing in the production environment: ${missing.join(", ")}`);
      process.exitCode = 1;
    }
    break;
  }
  case "check-preview-configuration": {
    const { state, missing } = checkProductionConfiguration(readPreviewSettings(), process.env);
    appendFileSync(required(process.env["GITHUB_OUTPUT"], "GITHUB_OUTPUT"), `configured=${state === "complete"}\n`);
    if (state === "absent") {
      console.log(
        "::notice title=Preview skipped::The preview environment is not configured yet. " +
          "Set its settings from tools/deploy/preview-settings.json to give every pull request a preview.",
      );
    } else if (state === "partial") {
      console.log(`::error title=Preview configuration incomplete::Missing in the preview environment: ${missing.join(", ")}`);
      process.exitCode = 1;
    }
    break;
  }
  case "smoke-check": {
    const { values } = parseArgs({
      args,
      options: { "base-url": { type: "string" }, "expected-version": { type: "string" }, attempts: { type: "string", default: "10" } },
    });
    const passed = await smokeCheck({
      baseUrl: required(values["base-url"], "--base-url"),
      expectedVersion: required(values["expected-version"], "--expected-version"),
      attempts: Number(values.attempts),
      retryDelayMs: 6_000,
    });
    process.exitCode = passed ? 0 : 1;
    break;
  }
  case "prune-images": {
    const { values } = parseArgs({
      args,
      options: { current: { type: "string" }, previous: { type: "string" }, "dry-run": { type: "boolean", default: false } },
    });
    const withinLimit = pruneImages({
      current: required(values.current, "--current"),
      previous: values.previous,
      dryRun: values["dry-run"],
      repository: required(process.env["GITHUB_REPOSITORY"], "GITHUB_REPOSITORY"),
    });
    process.exitCode = withinLimit ? 0 : 1;
    break;
  }
  case "deploy-preview": {
    const { values } = parseArgs({
      args,
      options: { "pull-request": { type: "string" }, commit: { type: "string" }, "migration-bundle": { type: "string" } },
    });
    await deployPreview(previewSettings(), {
      pullRequest: pullRequestNumber(values["pull-request"]),
      commit: required(values.commit, "--commit"),
      migrationBundle: required(values["migration-bundle"], "--migration-bundle"),
    });
    break;
  }
  case "remove-preview": {
    const { values } = parseArgs({ args, options: { "pull-request": { type: "string" } } });
    await removePreview(previewSettings(), { pullRequest: pullRequestNumber(values["pull-request"]) });
    break;
  }
  default:
    throw new Error(usage);
}
