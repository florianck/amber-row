import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { parse } from "yaml";

type Step = { run?: string; uses?: string; env?: Record<string, string>; with?: Record<string, unknown> };
type Job = {
  name?: string;
  if?: string;
  needs?: string | string[];
  strategy?: { "fail-fast"?: boolean; matrix: Record<string, unknown[]> };
  steps: Step[];
};

const workflow = parse(readFileSync(new URL("../../../.github/workflows/ci.yml", import.meta.url), "utf8")) as {
  jobs: Record<string, Job>;
};
const aggregates = Object.entries(workflow.jobs).filter(([, job]) => job.steps.some((step) => step.run === 'test "$RESULT" = success'));

describe("the aggregate checks over a matrix", () => {
  test("exist for the end-to-end shards and both kinds of mutation run", () => {
    assert.deepEqual(aggregates.map(([, job]) => job.name).sort(), ["Backend mutation testing", "End-to-end", "Frontend mutation testing"]);
  });

  // GitHub starts a job whose `if` is false in a cancelled run as cancelled, not skipped, so the check still blocks a merge.
  test("end as cancelled when a newer push cancels the run, unless an input job already failed", () => {
    for (const [, job] of aggregates) {
      const failed = [job.needs].flat().map((input) => `needs.${input}.result == 'failure'`);
      assert.equal(job.if, `\${{ ${["!cancelled()", ...failed].join(" || ")} }}`, job.name);
    }
  });

  test("pass only when every input job succeeded", () => {
    for (const [, job] of aggregates) {
      const input = [job.needs].flat().at(-1);
      assert.equal(job.steps[0]?.env?.["RESULT"], `\${{ needs.${input}.result }}`, job.name);
    }
  });

  test("require the end-to-end image build as an input", () => {
    assert.deepEqual(workflow.jobs["e2e-result"]?.needs, ["e2e-image", "e2e"]);
    assert.deepEqual(workflow.jobs["e2e"]?.needs, "e2e-image");
  });
});

describe("the pull request's frontend mutation shards", () => {
  const job = workflow.jobs["frontend-mutation"];

  test("number as many as the matrix has jobs, so that no part of the change is left out", () => {
    assert.deepEqual(job?.strategy?.matrix, { shard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
    const mutate = job?.steps.find((step) => step.run === "npm run mutate");
    assert.equal(mutate?.env?.["MUTATION_SHARD"], "${{ matrix.shard }}/${{ strategy.job-total }}");
  });

  test("all run to the end and keep a report each", () => {
    assert.equal(job?.strategy?.["fail-fast"], false);
    const upload = job?.steps.find((step) => step.uses?.startsWith("actions/upload-artifact@"));
    assert.equal(upload?.with?.["name"], "stryker-report-frontend-${{ matrix.shard }}");
  });
});
