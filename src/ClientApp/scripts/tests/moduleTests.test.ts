import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test } from "vitest";
import { findModuleProblems } from "../moduleTests.ts";

async function problemsIn(files: readonly string[]): Promise<string[]> {
  const root = await mkdtemp(path.join(tmpdir(), "amber-row-module-tests-"));
  for (const file of files) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), "export {};\n");
  }
  return findModuleProblems(root);
}

const everyModuleTested = [
  "src/app/main.tsx",
  "src/routes/index.tsx",
  "src/testing/setup.ts",
  "src/features/status/statusQueries.ts",
  "src/features/status/tests/statusQueries.test.ts",
  "src/state/createReducerStore.ts",
  "src/state/tests/createReducerStore.test.tsx",
  "src/apiClient/apiClient.ts",
  "src/apiClient/tests/apiClient.test.ts",
  "lint-rules/noReactStateHooks.ts",
  "lint-rules/tests/noReactStateHooks.test.ts",
  "scripts/moduleTests.ts",
  "scripts/tests/moduleTests.test.ts",
];

test("no problem when every module has a test in its tests folder", async () => {
  expect(await problemsIn(everyModuleTested)).toEqual([]);
});

test("a feature or shared module without a test in its tests folder is a problem", async () => {
  const problems = await problemsIn([
    ...everyModuleTested,
    "src/features/bottles/bottlesQueries.ts",
    "src/features/cabinets/cabinetsQueries.ts",
    "src/features/cabinets/tests/aCabinet.ts",
    "src/i18n/i18n.ts",
    "src/i18n/i18n.test.ts",
  ]);

  expect(problems).toEqual([
    expect.stringMatching(/^src\/features\/bottles has no test.*tests\/.*\.test\.ts/su),
    expect.stringMatching(/^src\/features\/cabinets has no test/u),
    expect.stringMatching(/^src\/i18n has no test/u),
  ]);
});

test("a folder in src that is no tier or shared module is a problem", async () => {
  const problems = await problemsIn([...everyModuleTested, "src/utils/format.ts", "src/utils/tests/format.test.ts"]);

  expect(problems).toEqual([expect.stringMatching(/^src\/utils is not a module of ADR-0009.*features/su)]);
});
