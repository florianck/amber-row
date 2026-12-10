import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { affectedTests, allTests } from "./affectedTests.ts";

describe("affectedTests", () => {
  test("a pure source file selects the tests that reach it, not every test", () => {
    const tests = affectedTests(["tools/deploy/src/imagePruning.ts"]);
    assert.ok(tests.includes("tools/deploy/tests/imagePruning.test.ts"));
    assert.ok(!tests.includes("tools/deploy/tests/previewWorkflow.test.ts"));
  });

  test("a source file behind the CLI selects the tests that spawn the CLI", () => {
    assert.ok(affectedTests(["tools/deploy/src/neon.ts"]).includes("tools/deploy/tests/previewCommands.test.ts"));
  });

  test("a workflow file selects the tests that read it, including templated paths", () => {
    assert.ok(affectedTests([".github/workflows/backup.yml"]).includes("tools/deploy/tests/scheduledWorkflows.test.ts"));
  });

  test("a staged test selects itself", () => {
    assert.deepEqual(affectedTests(["tools/deploy/tests/workflowSettings.test.ts"]), ["tools/deploy/tests/workflowSettings.test.ts"]);
  });

  test("a file no test reaches selects the whole suite", () => {
    assert.deepEqual(affectedTests(["tools/deploy/tsconfig.json"]), allTests());
  });
});
