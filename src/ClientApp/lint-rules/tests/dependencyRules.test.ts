import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { type DependencyViolation, findDependencyViolations } from "../dependencyRules.ts";

async function violationsIn(files: Readonly<Record<string, string>>): Promise<DependencyViolation[]> {
  const root = await mkdtemp(path.join(tmpdir(), "amber-row-dependency-rules-"));
  for (const [file, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), content);
  }
  return findDependencyViolations(root);
}

const exportsNothing = "export const value = 1;\n";

describe("tiers", () => {
  test("app imports routes, routes import features and features import the shared modules", async () => {
    const violations = await violationsIn({
      "src/app/router.ts": 'import { Route } from "../routes/index";\nexport const router = Route;\n',
      "src/routes/index.tsx":
        'import { BuildStatus } from "../features/status/BuildStatus";\nexport const Route = BuildStatus;\n',
      "src/features/status/BuildStatus.tsx":
        'import { statusApi } from "../../apiClient/apiClient";\nexport const BuildStatus = statusApi;\n',
      "src/apiClient/apiClient.ts": exportsNothing.replace("value", "statusApi"),
    });

    expect(violations).toEqual([]);
  });

  test.each([
    ["src/routes/index.tsx", "../app/router", "routes-below-app"],
    ["src/features/status/statusQueries.ts", "../../routes/index", "features-below-routes"],
    ["src/features/status/statusQueries.ts", "../../app/router", "features-below-routes"],
    ["src/state/createReducerStore.ts", "../features/status/statusQueries", "shared-modules-below-features"],
    ["src/apiClient/apiClient.ts", "../routes/index", "shared-modules-below-features"],
  ])("%s importing %s breaks %s", async (from, specifier, rule) => {
    const violations = await violationsIn({
      "src/app/router.ts": exportsNothing,
      "src/routes/index.tsx": exportsNothing,
      "src/features/status/statusQueries.ts": exportsNothing,
      [from]: `import { value } from "${specifier}";\nexport const other = value;\n`,
    });

    expect(violations.map((violation) => violation.rule)).toContain(rule);
  });
});

describe("features", () => {
  test("a feature imports another feature only through its Queries entry", async () => {
    const violations = await violationsIn({
      "src/features/bottles/bottlesQueries.ts":
        'import { cabinetsQueries } from "../cabinets/cabinetsQueries";\nexport const bottlesQueries = cabinetsQueries;\n',
      "src/features/bottles/BottlePage.tsx":
        'import { CabinetSwitcher } from "../cabinets/CabinetSwitcher";\nexport const BottlePage = CabinetSwitcher;\n',
      "src/features/cabinets/cabinetsQueries.ts": exportsNothing.replace("value", "cabinetsQueries"),
      "src/features/cabinets/CabinetSwitcher.tsx": exportsNothing.replace("value", "CabinetSwitcher"),
    });

    expect(violations.map(({ rule, from, to }) => [rule, from, to])).toEqual([
      [
        "feature-imports-another-only-through-queries",
        "src/features/bottles/BottlePage.tsx",
        "src/features/cabinets/CabinetSwitcher.tsx",
      ],
    ]);
    expect(violations[0]?.message).toMatch(/\*Queries\.ts.*combine.*route/su);
  });

  test("a module's subfolders are private to it", async () => {
    const violations = await violationsIn({
      "src/features/bottles/BottlePage.tsx":
        'import { label } from "./form/label";\nimport { field } from "../cabinets/form/field";\nexport const BottlePage = [label, field];\n',
      "src/features/bottles/form/label.ts": exportsNothing.replace("value", "label"),
      "src/features/cabinets/form/field.ts": exportsNothing.replace("value", "field"),
    });

    expect(violations.map(({ rule, to }) => [rule, to])).toEqual([
      ["feature-imports-another-only-through-queries", "src/features/cabinets/form/field.ts"],
      ["module-subfolders-are-private", "src/features/cabinets/form/field.ts"],
    ]);
  });
});

describe("test files", () => {
  test("a test imports only entry points, even of its own module", async () => {
    const violations = await violationsIn({
      "src/features/bottles/tests/BottlePage.test.tsx":
        'import { BottlePage } from "../BottlePage";\nimport { label } from "../form/label";\nexport const subject = [BottlePage, label];\n',
      "src/features/bottles/BottlePage.tsx": exportsNothing.replace("value", "BottlePage"),
      "src/features/bottles/form/label.ts": exportsNothing.replace("value", "label"),
    });

    expect(violations.map(({ rule, to }) => [rule, to])).toEqual([
      ["tests-import-only-entry-points", "src/features/bottles/form/label.ts"],
    ]);
  });

  test("tests folders, handlers and the testing module are reachable only from tests", async () => {
    const violations = await violationsIn({
      "src/features/bottles/BottlePage.tsx": [
        'import { aBottle } from "./tests/aBottle";',
        'import { bottlesHandlers } from "./bottlesHandlers";',
        'import { server } from "../../testing/server";',
        "export const BottlePage = [aBottle, bottlesHandlers, server];",
        "",
      ].join("\n"),
      "src/features/bottles/tests/aBottle.ts": exportsNothing.replace("value", "aBottle"),
      "src/features/bottles/bottlesHandlers.ts": exportsNothing.replace("value", "bottlesHandlers"),
      "src/testing/server.ts": exportsNothing.replace("value", "server"),
    });

    expect(violations.map(({ rule }) => rule).toSorted()).toEqual([
      "only-tests-import-handlers",
      "only-tests-import-testing",
      "only-tests-import-tests",
    ]);
  });
});

describe("generated API client", () => {
  test("only the hand-written instance imports the generated client at runtime; data contracts are type-only everywhere", async () => {
    const violations = await violationsIn({
      "src/apiClient/apiClient.ts":
        'import { HttpClient } from "./generated/http-client";\nexport const statusApi = new HttpClient();\n',
      "src/apiClient/generated/http-client.ts": "export class HttpClient {}\n",
      "src/apiClient/generated/data-contracts.ts":
        "export interface StatusReport { version: string }\nexport const marker = 1;\n",
      "src/features/status/statusHandlers.ts":
        'import type { StatusReport } from "../../apiClient/generated/data-contracts";\nexport const aStatusReport = (report: StatusReport) => report;\n',
      "src/features/status/statusQueries.ts":
        'import { HttpClient } from "../../apiClient/generated/http-client";\nimport { marker } from "../../apiClient/generated/data-contracts";\nexport const statusQueries = [HttpClient, marker];\n',
    });

    expect(violations.map(({ rule, from, to }) => [rule, from, to])).toEqual([
      [
        "generated-client-only-through-its-instance",
        "src/features/status/statusQueries.ts",
        "src/apiClient/generated/data-contracts.ts",
      ],
      [
        "generated-client-only-through-its-instance",
        "src/features/status/statusQueries.ts",
        "src/apiClient/generated/http-client.ts",
      ],
      [
        "module-subfolders-are-private",
        "src/features/status/statusQueries.ts",
        "src/apiClient/generated/http-client.ts",
      ],
    ]);
  });
});

test("a runtime import cycle is a violation; a type-only one is not", async () => {
  const violations = await violationsIn({
    "src/features/bottles/a.ts": 'import { b } from "./b";\nexport const a = b;\n',
    "src/features/bottles/b.ts": 'import { a } from "./a";\nexport const b = a;\n',
    "src/features/cabinets/c.ts": 'import type { D } from "./d";\nexport interface C { d: D }\n',
    "src/features/cabinets/d.ts": 'import type { C } from "./c";\nexport interface D { c: C }\n',
  });

  expect(violations.map(({ rule, from }) => [rule, from])).toEqual([
    ["no-runtime-cycles", "src/features/bottles/a.ts"],
  ]);
});
