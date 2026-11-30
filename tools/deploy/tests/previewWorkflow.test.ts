import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { parse } from "yaml";
import { isGitHubSetting, readPreviewSettings } from "../src/productionConfiguration.ts";

type Step = { id?: string; name?: string; uses?: string; run?: string; if?: string; with?: Record<string, string>; env?: Record<string, string> };
type Job = {
  if?: string;
  environment?: string;
  permissions?: Record<string, string>;
  env?: Record<string, string>;
  steps: Step[];
};

const source = readFileSync(new URL("../../../.github/workflows/preview.yml", import.meta.url), "utf8");
const workflow = parse(source) as {
  on: Record<string, { types?: string[] }>;
  concurrency: { group: string; "cancel-in-progress": boolean };
  permissions: Record<string, string>;
  jobs: Record<string, Job>;
};
const jobs = { deploy: workflow.jobs["deploy"], remove: workflow.jobs["remove"] };

const configured = "steps.configuration.outputs.configured == 'true'";

describe("the preview workflow", () => {
  test("runs on the pull request's own events, which never hand secrets to a fork", () => {
    assert.deepEqual(Object.keys(workflow.on), ["pull_request"]);
    assert.deepEqual(workflow.on["pull_request"]?.types, ["opened", "synchronize", "reopened", "closed"]);
    assert.doesNotMatch(source, /pull_request_target/u);
  });

  test("previews only pull requests that collaborators opened from a branch of this repository", () => {
    for (const job of Object.values(jobs)) {
      assert.match(job?.if ?? "", /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/u);
      assert.match(
        job?.if ?? "",
        /contains\(fromJSON\('\["OWNER", "MEMBER", "COLLABORATOR"\]'\), github\.event\.pull_request\.author_association\)/u,
      );
    }
  });

  test("deploys while the pull request is open and removes the preview when it closes", () => {
    assert.match(jobs.deploy?.if ?? "", /github\.event\.action != 'closed'/u);
    assert.match(jobs.remove?.if ?? "", /github\.event\.action == 'closed'/u);
  });

  test("runs one pull request's preview jobs one after another, never cancelling a half-done one", () => {
    assert.equal(workflow.concurrency.group, "preview-${{ github.event.pull_request.number }}");
    assert.equal(workflow.concurrency["cancel-in-progress"], false);
  });

  test("uses the preview environment and may only read the code and write the pull request comment", () => {
    assert.deepEqual(workflow.permissions, { contents: "read" });
    for (const job of Object.values(jobs)) {
      assert.equal(job?.environment, "preview");
      assert.deepEqual(job?.permissions, { contents: "read", "pull-requests": "write" });
    }
  });

  test("skips every step after the configuration check while the preview environment is not configured", () => {
    for (const job of Object.values(jobs)) {
      const steps = job?.steps ?? [];
      const check = steps.findIndex((step) => step.id === "configuration");

      assert.equal(steps[check]?.run, "node tools/deploy/src/cli.ts check-preview-configuration");
      assert.ok(check >= 0);
      for (const step of steps.slice(check + 1)) {
        assert.equal(step.if, configured, `${step.name ?? step.uses} runs without the configuration`);
      }
    }
  });

  test("hands every GitHub setting of the preview environment to the configuration check and the preview command", () => {
    const expected = readPreviewSettings()
      .filter(isGitHubSetting)
      .map(({ name }) => name);
    for (const job of Object.values(jobs)) {
      const steps = job?.steps ?? [];
      for (const step of steps.filter((candidate) => candidate.id === "configuration" || candidate.id === "preview")) {
        const environment = { ...job?.env, ...step.env };
        assert.deepEqual(
          expected.filter((name) => !(environment[name] ?? "").includes(name)),
          [],
          `${step.id} misses settings`,
        );
      }
    }
  });

  test("deploys the pull request's head commit, whose image the pruning recognises", () => {
    const steps = jobs.deploy?.steps ?? [];

    assert.equal(steps.find((step) => step.uses?.startsWith("actions/checkout@"))?.with?.["ref"], "${{ github.event.pull_request.head.sha }}");
    assert.match(steps.find((step) => step.id === "preview")?.run ?? "", /deploy-preview .*--commit "\$HEAD_SHA"/u);
    assert.equal(jobs.deploy?.env?.["HEAD_SHA"], "${{ github.event.pull_request.head.sha }}");
  });

  test("removes the preview of the closed pull request", () => {
    assert.match(jobs.remove?.steps.find((step) => step.id === "preview")?.run ?? "", /remove-preview --pull-request "\$PULL_REQUEST"/u);
    assert.equal(jobs.remove?.env?.["PULL_REQUEST"], "${{ github.event.pull_request.number }}");
    assert.equal(
      jobs.remove?.steps.find((step) => step.uses?.startsWith("actions/checkout@"))?.with?.["ref"],
      "${{ github.event.pull_request.base.ref }}",
    );
  });
});
