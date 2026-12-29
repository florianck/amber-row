import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { parse } from "yaml";
import { isUsedBy, readPreviewSettings } from "../src/workflowSettings.ts";

type Step = {
  id?: string;
  name?: string;
  uses?: string;
  run?: string;
  if?: string;
  with?: Record<string, string | boolean>;
  env?: Record<string, string>;
  "working-directory"?: string;
};
type Job = {
  if?: string;
  needs?: string | string[];
  outputs?: Record<string, string>;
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
const jobs = {
  configuration: workflow.jobs["configuration"],
  build: workflow.jobs["build"],
  deploy: workflow.jobs["deploy"],
  remove: workflow.jobs["remove"],
};
const gatedJobs = { configuration: jobs.configuration, remove: jobs.remove };

const configured = "steps.configuration.outputs.configured == 'true'";
const configuredForThePreview = "needs.configuration.outputs.configured == 'true'";
const headSha = "${{ github.event.pull_request.head.sha }}";
const baseRef = "${{ github.event.pull_request.base.ref }}";

const checkouts = (job: Job | undefined): Step[] => (job?.steps ?? []).filter((step) => step.uses?.startsWith("actions/checkout@"));

describe("the preview workflow", () => {
  test("runs on the pull request's own events, which never hand secrets to a fork", () => {
    assert.deepEqual(Object.keys(workflow.on), ["pull_request"]);
    assert.deepEqual(workflow.on["pull_request"]?.types, ["opened", "synchronize", "reopened", "closed"]);
    assert.doesNotMatch(source, /pull_request_target/u);
  });

  test("previews only pull requests that collaborators opened from a branch of this repository", () => {
    for (const job of Object.values(gatedJobs)) {
      assert.match(job?.if ?? "", /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/u);
      assert.match(
        job?.if ?? "",
        /contains\(fromJSON\('\["OWNER", "MEMBER", "COLLABORATOR"\]'\), github\.event\.pull_request\.author_association\)/u,
      );
    }
  });

  test("deploys while the pull request is open and removes the preview when it closes", () => {
    assert.match(jobs.configuration?.if ?? "", /github\.event\.action != 'closed'/u);
    assert.match(jobs.remove?.if ?? "", /github\.event\.action == 'closed'/u);
  });

  test("runs one pull request's preview jobs one after another, never cancelling a half-done one", () => {
    assert.equal(workflow.concurrency.group, "preview-${{ github.event.pull_request.number }}");
    assert.equal(workflow.concurrency["cancel-in-progress"], false);
  });

  test("uses the preview environment and may only read the code and write the pull request comment", () => {
    assert.deepEqual(workflow.permissions, { contents: "read" });
    for (const job of [jobs.deploy, jobs.remove]) {
      assert.equal(job?.environment, "preview");
      assert.deepEqual(job?.permissions, { contents: "read", "pull-requests": "write" });
    }
    assert.equal(jobs.configuration?.environment, "preview");
    assert.deepEqual(jobs.configuration?.permissions, { contents: "read" });
  });

  test("builds the pull request's migration bundle in a job that has no environment and no secret", () => {
    assert.equal(jobs.build?.environment, undefined);
    assert.deepEqual(jobs.build?.permissions, { contents: "read" });
    assert.doesNotMatch(JSON.stringify(jobs.build), /secrets\./u);
    assert.deepEqual(
      checkouts(jobs.build).map((step) => step.with),
      [{ ref: headSha, "persist-credentials": false }],
    );
  });

  test("restores the packages before it builds the migration bundle, which fails in a fresh checkout otherwise", () => {
    const commands = (jobs.build?.steps ?? []).map((step) => step.run ?? "").join("\n");
    const restore = commands.indexOf("dotnet restore src/AmberRow.Infrastructure");

    assert.ok(restore >= 0);
    assert.ok(restore < commands.indexOf("dotnet ef migrations bundle"));
  });

  test("never runs code of the pull request where a secret is: the deploy tooling comes from the base branch", () => {
    for (const job of Object.values(jobs).filter((candidate) => JSON.stringify(candidate).includes("secrets."))) {
      const atTheRoot = checkouts(job).filter((step) => step.with?.["path"] === undefined);
      assert.deepEqual(
        atTheRoot.map((step) => step.with?.["ref"]),
        [baseRef],
      );
      for (const step of checkouts(job)) {
        assert.equal(step.with?.["persist-credentials"], false);
      }
      assert.deepEqual(
        (job?.steps ?? []).filter((step) => step["working-directory"] !== undefined),
        [],
      );
    }
    assert.deepEqual(
      checkouts(jobs.deploy).find((step) => step.with?.["path"] !== undefined)?.with,
      { ref: headSha, path: "pull-request", "persist-credentials": false },
    );
    assert.match(jobs.deploy?.steps.find((step) => step.id === "preview")?.run ?? "", /--source pull-request/u);
  });

  test("migrates on the Dockerfile's patched runtime stage, built from the base checkout", () => {
    const steps = jobs.deploy?.steps ?? [];
    const build = steps.find((step) => /docker build\b/u.test(step.run ?? ""));
    const tag = /--tag (\S+)/u.exec(build?.run ?? "")?.[1];

    assert.match(build?.run ?? "", /--target runtime\b/u);
    assert.doesNotMatch(build?.run ?? "", /pull-request/u);
    assert.ok(tag !== undefined);
    assert.ok(steps.indexOf(build as Step) < steps.findIndex((step) => step.id === "preview"));
    assert.ok((steps.find((step) => step.id === "preview")?.run ?? "").includes(`--migration-runtime "${tag}"`));
    assert.equal(jobs.deploy?.env?.["MIGRATION_RUNTIME_VERSION"], undefined);
  });

  test("builds and deploys only once the configuration check found the preview environment configured", () => {
    assert.equal(jobs.configuration?.outputs?.["configured"], "${{ steps.configuration.outputs.configured }}");
    assert.equal(jobs.build?.if, configuredForThePreview);
    assert.deepEqual(jobs.build?.needs, "configuration");
    assert.equal(jobs.deploy?.if, configuredForThePreview);
    assert.deepEqual(jobs.deploy?.needs, ["configuration", "build"]);
  });

  test("skips every step after the configuration check while the preview environment is not configured", () => {
    for (const job of [jobs.remove]) {
      const steps = job?.steps ?? [];
      const check = steps.findIndex((step) => step.id === "configuration");

      assert.equal(steps[check]?.run, "node tools/deploy/src/cli.ts check-configuration preview");
      assert.ok(check >= 0);
      for (const step of steps.slice(check + 1)) {
        assert.equal(step.if, configured, `${step.name ?? step.uses} runs without the configuration`);
      }
    }
  });

  test("hands every GitHub setting of the preview environment to the configuration check and the preview command", () => {
    const expected = readPreviewSettings()
      .filter(isUsedBy("preview"))
      .map(({ name }) => name);
    for (const job of [jobs.configuration, jobs.deploy, jobs.remove]) {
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

  test("deploys the pull request's head commit", () => {
    const steps = jobs.deploy?.steps ?? [];

    assert.equal(checkouts(jobs.deploy).find((step) => step.with?.["path"] === "pull-request")?.with?.["ref"], headSha);
    assert.match(steps.find((step) => step.id === "preview")?.run ?? "", /deploy-preview .*--commit "\$HEAD_SHA"/u);
    assert.equal(jobs.deploy?.env?.["HEAD_SHA"], "${{ github.event.pull_request.head.sha }}");
  });

  test("removes the preview of the closed pull request", () => {
    assert.match(jobs.remove?.steps.find((step) => step.id === "preview")?.run ?? "", /remove-preview --pull-request "\$PULL_REQUEST"/u);
    assert.equal(jobs.remove?.env?.["PULL_REQUEST"], "${{ github.event.pull_request.number }}");
    assert.equal(checkouts(jobs.remove)[0]?.with?.["ref"], baseRef);
  });
});
