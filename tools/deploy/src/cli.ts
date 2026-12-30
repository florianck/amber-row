import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { migrate } from "./migration.ts";
import { neonApiUrl } from "./neon.ts";
import { deployPreview, type PreviewSettings, removePreview } from "./preview.ts";
import {
  checkWorkflowConfiguration,
  isWorkflow,
  readPreviewSettings,
  readProductionSettings,
  type Workflow,
} from "./workflowSettings.ts";
import { checkShippedBundle } from "./shippedBundle.ts";
import { smokeCheck } from "./smokeCheck.ts";
import { checkUsage, readUsageFromVercel } from "./usage.ts";

const usage =
  "usage: npm run deploy -- check-configuration deploy|backup|photo-sweep|usage|preview" +
  " | migrate --migration-bundle <path>" +
  " | smoke-check --base-url <url> --expected-version <version> [--attempts <n>]" +
  " | check-shipped-bundle --base-url <url> --build <directory>" +
  " | deploy-preview --pull-request <n> --commit <sha> --source <checkout> --migration-bundle <path> --migration-runtime <image>" +
  " | remove-preview --pull-request <n>" +
  " | check-usage";

const required = (value: string | undefined, name: string): string => {
  if (value === undefined || value === "") {
    throw new Error(`${usage}\nmissing ${name}`);
  }
  return value;
};

const skipped: Record<Workflow, string> = {
  deploy: "Production deploy skipped",
  backup: "Backup skipped",
  "photo-sweep": "Photo sweep skipped",
  usage: "Usage check skipped",
  preview: "Preview skipped",
};

const environmentOf = (workflow: Workflow) =>
  workflow === "preview"
    ? { label: "Preview", settings: readPreviewSettings(), file: "tools/deploy/preview-settings.json" }
    : { label: "Production", settings: readProductionSettings(), file: "tools/deploy/production-settings.json" };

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
  vercel: { orgId: environment("VERCEL_ORG_ID"), projectId: environment("VERCEL_PROJECT_ID") },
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
    const workflow = args[0] ?? "";
    if (!isWorkflow(workflow)) {
      throw new Error(usage);
    }
    const { label, settings, file } = environmentOf(workflow);
    const { state, missing } = checkWorkflowConfiguration(settings, workflow, process.env);
    appendFileSync(required(process.env["GITHUB_OUTPUT"], "GITHUB_OUTPUT"), `configured=${state === "complete"}\n`);
    if (state === "absent") {
      console.log(
        `::notice title=${skipped[workflow]}::The ${label.toLowerCase()} configuration for ${workflow} is not set yet. ` +
          `Set ${missing.join(", ")} as listed in ${file} to turn it on.`,
      );
    } else if (state === "partial") {
      console.log(`::error title=${label} configuration incomplete::Missing for ${workflow}: ${missing.join(", ")}`);
      process.exitCode = 1;
    }
    break;
  }
  case "migrate": {
    const { values } = parseArgs({ args, options: { "migration-bundle": { type: "string" } } });
    process.exitCode = migrate(
      required(values["migration-bundle"], "--migration-bundle"),
      environment("NEON_DIRECT_CONNECTION_STRING"),
    );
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
  case "check-shipped-bundle": {
    const { values } = parseArgs({ args, options: { "base-url": { type: "string" }, build: { type: "string" } } });
    const same = await checkShippedBundle(required(values["base-url"], "--base-url"), required(values.build, "--build"));
    process.exitCode = same ? 0 : 1;
    break;
  }
  case "check-usage": {
    process.exitCode = checkUsage(readUsageFromVercel(environment("VERCEL_ORG_ID")), console.log) ? 0 : 1;
    break;
  }
  case "deploy-preview": {
    const { values } = parseArgs({
      args,
      options: {
        "pull-request": { type: "string" },
        commit: { type: "string" },
        source: { type: "string" },
        "migration-bundle": { type: "string" },
        "migration-runtime": { type: "string" },
      },
    });
    await deployPreview(previewSettings(), {
      pullRequest: pullRequestNumber(values["pull-request"]),
      commit: required(values.commit, "--commit"),
      checkout: required(values.source, "--source"),
      migrationBundle: required(values["migration-bundle"], "--migration-bundle"),
      migrationRuntime: required(values["migration-runtime"], "--migration-runtime"),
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
