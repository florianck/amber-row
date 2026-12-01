import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { findRemovedTests, isTestFile } from "../src/removedTests.ts";

const file = (path: string, content: string) => ({ path, content: Buffer.from(content) });

const backendTests = (count: number) =>
  file(
    "tests/AmberRow.Domain.Tests/BottleTests.cs",
    Array.from({ length: count }, (_, index) => `[Fact]\npublic void Test${String(index)}() {}\n`).join(""),
  );

const frontendTests = (path: string, count: number, prefix = "a") =>
  file(path, Array.from({ length: count }, (_, index) => `test("${prefix} ${String(index)}", () => {});\n`).join(""));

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
    assert.match(violation?.message ?? "", /"a 0" \(src\/ClientApp\/e2e\/status\.spec\.ts\)/);
    assert.deepEqual(rest, []);
  });

  test("fails when the PR removes a test from a file", () => {
    assert.equal(findRemovedTests([backendTests(3)], [backendTests(2)]).length, 1);
  });

  test("passes when tests move to another file", () => {
    const base = [file("src/ClientApp/src/a.test.ts", 'test("a", f);\ntest("b", f);\n')];
    const head = [file("src/ClientApp/src/a.test.ts", 'test("a", f);\n'), file("src/ClientApp/src/b.test.tsx", 'test("b", f);\n')];
    assert.deepEqual(findRemovedTests(base, head), []);
  });

  test("fails when a test is replaced by another, even though the count stays", () => {
    const base = [file("src/ClientApp/src/a.test.ts", 'test("the Owner signs in", f);\n')];
    const head = [file("src/ClientApp/src/a.test.ts", 'test("renders", f);\n')];
    const [violation] = findRemovedTests(base, head);
    assert.match(violation?.message ?? "", /"the Owner signs in" \(src\/ClientApp\/src\/a\.test\.ts\)/);
  });

  test("fails when a backend test method is replaced by another", () => {
    const base = [file("tests/AmberRow.Api.Tests/StatusTests.cs", "[Fact]\npublic async Task Reports_the_version() {}\n")];
    const head = [file("tests/AmberRow.Api.Tests/StatusTests.cs", "[Fact]\npublic async Task Works() {}\n")];
    assert.match(findRemovedTests(base, head)[0]?.message ?? "", /"Reports_the_version"/);
  });

  test("names a test by the title of each test form, whatever its quotes", () => {
    const tests = [
      "test.each([1])(\"a $value\", f);",
      "it(`b ${path}`, f);",
      "test.for([1])('c', f);",
      "test.each`\n  value\n  ${1}\n`(\"d\", f);",
      "test(\n  \"e\",\n  f,\n);",
    ];
    for (const [index, test] of tests.entries()) {
      const base = [file("src/ClientApp/src/a.test.ts", `${test}\n`)];
      const renamed = [file("src/ClientApp/src/a.test.ts", 'test("other", f);\n')];
      assert.deepEqual(findRemovedTests(base, base), [], `kept ${String(index)}`);
      assert.equal(findRemovedTests(base, renamed).length, 1, `renamed ${String(index)}`);
    }
  });

  test("counts theories and the test forms of Vitest and Playwright", () => {
    const backendMethods =
      "[Fact]\npublic void A() {}\n[Fact(Timeout = 10)]\npublic async Task B() {}\n[Theory, InlineData(1)]\npublic void C(int value) {}\n";
    const base = [
      file("tests/AmberRow.Api.Tests/StatusTests.cs", backendMethods),
      file("src/ClientApp/src/a.test.ts", 'it("a", f);\ntest.each([1])("b", f);\ntest.for([1])("c", f);\n'),
    ];
    const head = [
      file("tests/AmberRow.Api.Tests/StatusTests.cs", backendMethods),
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
