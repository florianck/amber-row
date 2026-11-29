import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ruleViolations } from "./ruleViolations.ts";

const workflow = (job: string): string => `name: CI\non: push\njobs:\n  build:\n    runs-on: ubuntu-24.04\n${job}    steps:\n      - run: true\n`;

describe("workflow job timeouts", () => {
  test("accepts a job with a timeout of at most 15 minutes", () => {
    assert.deepEqual(ruleViolations(".github/workflows/ci.yml", workflow("    timeout-minutes: 15\n")), []);
  });

  test("rejects a job without a timeout", () => {
    assert.deepEqual(ruleViolations(".github/workflows/ci.yml", workflow("")), ["job-timeout"]);
  });

  test("rejects a job with a timeout above 15 minutes", () => {
    assert.deepEqual(ruleViolations(".github/workflows/codeql.yaml", workflow("    timeout-minutes: 16\n")), ["job-timeout"]);
  });

  test("rejects a timeout that is an expression", () => {
    const job = "    timeout-minutes: ${{ inputs.minutes }}\n";
    assert.deepEqual(ruleViolations(".github/workflows/ci.yml", workflow(job)), ["job-timeout"]);
  });

  test("accepts a job that calls a reusable workflow, which cannot set a timeout", () => {
    const content = "on: push\njobs:\n  deploy:\n    uses: ./.github/workflows/deploy.yml\n";
    assert.deepEqual(ruleViolations(".github/workflows/main.yml", content), []);
  });

  test("ignores YAML outside the workflows folder", () => {
    assert.deepEqual(ruleViolations("compose.yaml", workflow("")), []);
  });
});
