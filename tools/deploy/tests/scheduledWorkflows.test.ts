import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { parse } from "yaml";
import { isRequiredBy, readProductionSettings, type Workflow } from "../src/workflowSettings.ts";

type Step = {
  id?: string;
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  env?: Record<string, string>;
  with?: Record<string, unknown>;
};
type Job = { environment?: string; env?: Record<string, string>; steps: Step[] };
type WorkflowFile = { on: { schedule?: { cron: string }[]; workflow_dispatch?: unknown }; jobs: Record<string, Job> };

const readWorkflow = (file: string): WorkflowFile =>
  parse(readFileSync(new URL(`../../../.github/workflows/${file}`, import.meta.url), "utf8")) as WorkflowFile;

const onlyJob = (workflow: WorkflowFile): Job => {
  const jobs = Object.values(workflow.jobs);
  assert.equal(jobs.length, 1);
  return jobs[0] as Job;
};

const configured = "steps.configuration.outputs.configured == 'true'";

const settingReference = (name: string): RegExp => new RegExp(`\\$\\{\\{ (?:secrets|vars)\\.${name} \\}\\}`, "u");

const behavesAsAScheduledProductionWorkflow = (file: string, workflow: Workflow) => {
  const scheduled = readWorkflow(file);
  const job = onlyJob(scheduled);
  const configuration = job.steps.findIndex((step) => step.id === "configuration");

  test("runs on a daily schedule and on demand", () => {
    assert.equal(scheduled.on.schedule?.length, 1);
    assert.match(scheduled.on.schedule?.[0]?.cron ?? "", /^\d+ \d+ \* \* \*$/u);
    assert.notEqual(scheduled.on.workflow_dispatch, undefined);
  });

  test("uses the production environment and checks its configuration first", () => {
    assert.equal(job.environment, "production");
    assert.match(job.steps[configuration]?.run ?? "", new RegExp(`check-configuration ${workflow}$`, "u"));
    const environment = { ...job.env, ...job.steps[configuration]?.env };
    assert.deepEqual(
      readProductionSettings()
        .filter(isRequiredBy(workflow))
        .map(({ name }) => name)
        .filter((name) => !settingReference(name).test(environment[name] ?? "")),
      [],
    );
  });

  test("does nothing else while the configuration is missing", () => {
    for (const step of job.steps.slice(configuration + 1)) {
      assert.equal(step.if, configured, step.name ?? step.uses ?? step.run);
    }
  });
};

describe("the nightly backup workflow", () => {
  behavesAsAScheduledProductionWorkflow("backup.yml", "backup");
  const steps = onlyJob(readWorkflow("backup.yml")).steps;

  test("dumps the production database through Neon's direct endpoint, encrypted to the Operator's public key", () => {
    const dump = steps.find((step) => (step.run ?? "").includes("npm run backup -- dump"));

    assert.match(dump?.env?.["DATABASE_CONNECTION_STRING"] ?? "", settingReference("NEON_DIRECT_CONNECTION_STRING"));
    assert.match(dump?.env?.["BACKUP_AGE_RECIPIENT"] ?? "", settingReference("BACKUP_AGE_RECIPIENT"));
  });

  test("is rehearsed in CI: dump, encrypt, decrypt and restore the migrated schema", () => {
    const ci = readWorkflow("ci.yml");
    const rehearsal = Object.values(ci.jobs)
      .flatMap((job) => job.steps)
      .find((step) => step.run === "npm run backup:test");

    assert.match(rehearsal?.env?.["MIGRATION_BUNDLE"] ?? "", /efbundle$/u);
  });

  test("keeps the encrypted dump as an artifact for 30 days", () => {
    const upload = steps.find((step) => (step.uses ?? "").startsWith("actions/upload-artifact@"));

    assert.equal(upload?.with?.["name"], "database-backup");
    assert.match(String(upload?.with?.["path"]), /\.dump\.age$/u);
    assert.equal(upload?.with?.["retention-days"], 30);
    assert.equal(upload?.with?.["if-no-files-found"], "error");
  });
});

describe("the daily Vercel usage workflow", () => {
  behavesAsAScheduledProductionWorkflow("usage.yml", "usage");

  test("checks the usage with a CLI that reads it on Hobby", () => {
    const steps = onlyJob(readWorkflow("usage.yml")).steps;

    assert.ok(steps.some((step) => step.run === "node tools/deploy/src/cli.ts check-usage"));
    assert.ok(steps.some((step) => (step.run ?? "").includes('npm install --global "vercel@$VERCEL_CLI_VERSION"')));
  });
});

describe("the daily photo sweep workflow", () => {
  behavesAsAScheduledProductionWorkflow("photo-sweep.yml", "photo-sweep");

  test("runs the sweep command of the production image with the production database and photo store", () => {
    const sweep = onlyJob(readWorkflow("photo-sweep.yml")).steps.find((step) => (step.run ?? "").includes("sweep-photos"));
    const appSettings = {
      ConnectionStrings__AmberRow: "NEON_DIRECT_CONNECTION_STRING",
      PhotoStore__ServiceUrl: "PHOTO_STORE_SERVICE_URL",
      PhotoStore__Bucket: "PHOTO_STORE_BUCKET",
      PhotoStore__AccessKey: "PHOTO_STORE_ACCESS_KEY",
      PhotoStore__SecretKey: "PHOTO_STORE_SECRET_KEY",
    };

    assert.match(sweep?.run ?? "", /^docker run --rm .*amber-row-app sweep-photos$/su);
    for (const [appSetting, gitHubSetting] of Object.entries(appSettings)) {
      assert.match(sweep?.env?.[appSetting] ?? "", settingReference(gitHubSetting), appSetting);
      assert.match(sweep?.run ?? "", new RegExp(`--env ${appSetting}\\b`, "u"));
    }
  });
});
