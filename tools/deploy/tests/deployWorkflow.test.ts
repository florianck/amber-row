import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { parse } from "yaml";
import { isGitHubSetting, readProductionSettings } from "../src/productionConfiguration.ts";

type Step = { id?: string; name?: string; run?: string; if?: string; env?: Record<string, string> };
type Job = { if?: string; needs?: string[]; environment?: string; env?: Record<string, string>; steps: Step[] };

const workflow = parse(readFileSync(new URL("../../../.github/workflows/ci.yml", import.meta.url), "utf8")) as {
  jobs: Record<string, Job>;
};
const deploy = workflow.jobs["deploy"];
const steps = deploy?.steps ?? [];
const stepIndex = (id: string): number => steps.findIndex((step) => step.id === id || step.name === id);

describe("the production deploy job", () => {
  test("needs every job that runs on a push to main", () => {
    const pushJobs = Object.entries(workflow.jobs)
      .filter(([name, job]) => name !== "deploy" && !(job.if ?? "").includes("github.event_name == 'pull_request'"))
      .map(([name]) => name);

    assert.deepEqual([...(deploy?.needs ?? [])].sort(), pushJobs.sort());
  });

  test("runs only on main in the production environment", () => {
    assert.equal(deploy?.if, "github.event_name == 'push' && github.ref == 'refs/heads/main'");
    assert.equal(deploy?.environment, "production");
  });

  test("hands every GitHub environment setting to the configuration check", () => {
    const configurationEnvironment = { ...deploy?.env, ...steps[stepIndex("configuration")]?.env };
    const expected = readProductionSettings()
      .filter(isGitHubSetting)
      .map(({ name }) => name);

    assert.deepEqual(
      expected.filter((name) => !(configurationEnvironment[name] ?? "").includes(name)),
      [],
    );
  });

  test("deploys, then migrates, then promotes, with nothing that lets a failed migration through", () => {
    const migrate = steps.findIndex((step) => (step.run ?? "").includes("efbundle\" --connection"));

    assert.ok(stepIndex("deploy") < migrate && migrate < stepIndex("promote"));
    for (const step of steps.slice(migrate, stepIndex("promote") + 1)) {
      assert.equal(step.if, "steps.configuration.outputs.configured == 'true'");
    }
  });
});
