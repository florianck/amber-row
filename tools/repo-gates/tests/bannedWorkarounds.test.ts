import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ruleViolations } from "./ruleViolations.ts";

const expectBanned = (path: string, lines: readonly string[]): void => {
  for (const line of lines) {
    test(`rejects ${line} in ${path}`, () => {
      assert.deepEqual(ruleViolations(path, `${line}\n`), ["banned-workaround"]);
    });
  }
};

describe("backend suppressions", () => {
  expectBanned("src/AmberRow.Domain/Bottle.cs", [
    "#pragma warning disable CA1000",
    '[SuppressMessage("Design", "CA1000")]',
    '[assembly: System.Diagnostics.CodeAnalysis.SuppressMessage("x", "y")]',
    '[UnconditionalSuppressMessage("Trimming", "IL2026")]',
    "#nullable disable",
    "// ReSharper disable once UnusedMember.Global",
    "// csharpier-ignore",
    '[assembly: InternalsVisibleTo("AmberRow.Domain.Tests")]',
  ]);
  expectBanned("Directory.Build.props", [
    "<NoWarn>$(NoWarn);CS1591</NoWarn>",
    '<PackageReference Include="X" NoWarn="NU1603" />',
    "<WarningsNotAsErrors>CA1000</WarningsNotAsErrors>",
    "<TreatWarningsAsErrors>false</TreatWarningsAsErrors>",
    "<RunAnalyzers>false</RunAnalyzers>",
    "<CodeAnalysisRuleSet>rules.ruleset</CodeAnalysisRuleSet>",
    '<InternalsVisibleTo Include="AmberRow.Domain.Tests" />',
  ]);
});

describe("backend skipped tests", () => {
  expectBanned("tests/AmberRow.Domain.Tests/BottleTests.cs", [
    '[Fact(Skip = "flaky")]',
    '[Theory(Skip="later")]',
    "[Fact(SkipUnless = nameof(IsLinux))]",
    'Assert.Skip("not now");',
    "Assert.SkipWhen(true, \"x\");",
    "Assert.SkipUnless(false, \"x\");",
  ]);
});

describe("frontend suppressions", () => {
  expectBanned("src/ClientApp/src/main.tsx", [
    "// oxlint-disable-next-line no-console",
    "/* eslint-disable */",
    "// biome-ignore format: aligned",
    "// @ts-ignore",
    "// @ts-expect-error",
    "// @ts-nocheck",
    "// prettier-ignore",
  ]);
  expectBanned("src/ClientApp/src/styles.css", ["/* biome-ignore lint: x */"]);
});

describe("frontend skipped and focused tests", () => {
  expectBanned("src/ClientApp/src/features/status/tests/BuildStatus.test.tsx", [
    'test.only("x", () => {});',
    'it.only("x", () => {});',
    'describe.only("x", () => {});',
    'test.skip("x", () => {});',
    'describe.skip("x", () => {});',
    'it.todo("x");',
    'test.fails("x", () => {});',
    'it.skipIf(isCi)("x", () => {});',
    'it.runIf(isCi)("x", () => {});',
    'test.concurrent.only("x", () => {});',
    'xit("x", () => {});',
    'fdescribe("x", () => {});',
  ]);
  expectBanned("src/ClientApp/e2e/status.spec.ts", [
    'test.describe.only("x", () => {});',
    'test.describe.skip("x", () => {});',
    'test.fixme("x", async () => {});',
    "test.skip();",
    "test.fail();",
  ]);
});

describe("allowed lookalikes", () => {
  const allowed: ReadonlyArray<readonly [string, string]> = [
    ["src/AmberRow.Domain/Bottle.cs", "#pragma warning restore CA1000"],
    ["src/AmberRow.Domain/Bottle.cs", "#nullable enable"],
    ["src/AmberRow.Domain/Bottle.cs", "public int Skip { get; }"],
    ["src/AmberRow.Domain/Bottle.cs", "var page = bottles.Skip(10);"],
    ["src/ClientApp/src/main.tsx", "const skipped = list.skip;"],
    ["src/ClientApp/src/main.tsx", 'test("only once", () => {});'],
    ["src/ClientApp/src/main.tsx", "queryFn: skipToken,"],
    ["Directory.Build.props", "<TreatWarningsAsErrors>true</TreatWarningsAsErrors>"],
    ["docs/adr/0007-x.md", "rejects `eslint-disable` and `@ts-*` comments"],
  ];
  for (const [path, line] of allowed) {
    test(`accepts ${line} in ${path}`, () => {
      assert.deepEqual(ruleViolations(path, `${line}\n`), []);
    });
  }
});

describe("generated code", () => {
  test("may carry the generator's suppressions in the generated API client", () => {
    const header = "/* eslint-disable */\n/* tslint:disable */\n// @ts-nocheck\n";
    assert.deepEqual(ruleViolations("src/ClientApp/src/apiClient/generated/Status.ts", header), []);
  });

  test("may carry EF Core's suppressions in migrations", () => {
    const migration = "#nullable disable\n#pragma warning disable 612, 618\n";
    assert.deepEqual(
      ruleViolations("src/AmberRow.Infrastructure/Persistence/Migrations/AmberRowDbContextModelSnapshot.cs", migration),
      [],
    );
  });
});

describe("rule configuration files outside .editorconfig", () => {
  for (const path of ["src/AmberRow.Domain/.globalconfig", "analyzers/rules.globalconfig", "AmberRow.ruleset"]) {
    test(`rejects ${path}`, () => {
      assert.deepEqual(ruleViolations(path, "is_global = true\n"), ["banned-workaround"]);
    });
  }
});
