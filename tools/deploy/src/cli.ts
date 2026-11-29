import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkProductionConfiguration, readProductionSettings } from "./productionConfiguration.ts";
import { pruneImages } from "./pruneImages.ts";
import { smokeCheck } from "./smokeCheck.ts";

const usage =
  "usage: npm run deploy -- check-configuration" +
  " | smoke-check --base-url <url> --expected-version <version> [--attempts <n>]" +
  " | prune-images --current <deployment> [--previous <deployment>] [--dry-run]";

const required = (value: string | undefined, name: string): string => {
  if (value === undefined || value === "") {
    throw new Error(`${usage}\nmissing ${name}`);
  }
  return value;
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
  default:
    throw new Error(usage);
}
