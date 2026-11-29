import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { findRemovedTests, isTestFile } from "../src/removedTests.ts";

const file = (path: string, content: string) => ({ path, content: Buffer.from(content) });

const backendTests = (count: number) =>
  file("tests/AmberRow.Domain.Tests/BottleTests.cs", "[Fact]\npublic void A() {}\n".repeat(count));

const frontendTests = (path: string, count: number) => file(path, 'test("a", () => {});\n'.repeat(count));

describe("removed tests", () => {
  test("passes when the PR keeps every test", () => {
    assert.deepEqual(findRemovedTests([backendTests(2)], [backendTests(2)]), []);
  });

  test("passes when the PR adds tests", () => {
    assert.deepEqual(findRemovedTests([backendTests(1)], [backendTests(3)]), []);
  });

  test("fails when the PR deletes a test file", () => {
    const base = [backendTests(1), frontendTests("src/ClientApp/e2e/status.spec.ts", 1)];
    const [violation, ...rest] = findRemovedTests(base, [backendTests(1)]);
    assert.equal(violation?.rule, "removed-tests");
    assert.match(violation?.message ?? "", /status\.spec\.ts: 1 → 0/);
    assert.deepEqual(rest, []);
  });

  test("fails when the PR removes a test from a file", () => {
    assert.equal(findRemovedTests([backendTests(3)], [backendTests(2)]).length, 1);
  });

  test("passes when tests move to another file", () => {
    const base = [frontendTests("src/ClientApp/src/a.test.ts", 2)];
    const head = [frontendTests("src/ClientApp/src/a.test.ts", 1), frontendTests("src/ClientApp/src/b.test.tsx", 1)];
    assert.deepEqual(findRemovedTests(base, head), []);
  });

  test("counts theories and the test forms of Vitest and Playwright", () => {
    const base = [
      file("tests/AmberRow.Api.Tests/StatusTests.cs", "[Fact]\n[Fact(Timeout = 10)]\n[Theory, InlineData(1)]\n"),
      file("src/ClientApp/src/a.test.ts", 'it("a", f);\ntest.each([1])("b", f);\ntest.for([1])("c", f);\n'),
    ];
    const head = [
      file("tests/AmberRow.Api.Tests/StatusTests.cs", "[Fact]\n[Fact(Timeout = 10)]\n[Theory, InlineData(1)]\n"),
      file("src/ClientApp/src/a.test.ts", 'it("a", f);\ntest.each([1])("b", f);\n'),
    ];
    assert.equal(findRemovedTests(base, head).length, 1);
  });

  test("does not count describe blocks, steps or hooks", () => {
    const base = [file("src/ClientApp/e2e/a.spec.ts", 'test.describe("a", f);\ntest.step("b", f);\ntest.beforeEach(f);\n')];
    assert.deepEqual(findRemovedTests(base, []), []);
  });

  test("the message says that deleting or disabling tests needs the owner", () => {
    const [violation] = findRemovedTests([backendTests(1)], []);
    assert.match(violation?.message ?? "", /owner/);
  });
});

describe("test files", () => {
  for (const path of [
    "tests/AmberRow.Domain.Tests/BottleTests.cs",
    "analyzers/AmberRow.Analyzers.Tests/ResultAnalyzerTests.cs",
    "src/ClientApp/src/features/status/tests/BuildStatus.test.tsx",
    "src/ClientApp/e2e/status.spec.ts",
  ]) {
    test(`${path} is a test file`, () => {
      assert.equal(isTestFile(path), true);
    });
  }

  for (const path of ["src/AmberRow.Domain/Bottle.cs", "src/ClientApp/e2e/test.ts", "src/ClientApp/src/testing/server.ts"]) {
    test(`${path} is not a test file`, () => {
      assert.equal(isTestFile(path), false);
    });
  }
});
