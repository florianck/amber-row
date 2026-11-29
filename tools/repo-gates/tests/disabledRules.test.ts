import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { ruleViolations } from "./ruleViolations.ts";

describe("rules turned off in .editorconfig", () => {
  for (const line of [
    "dotnet_diagnostic.CA1707.severity = none",
    "dotnet_diagnostic.S1135.severity = silent",
    "dotnet_diagnostic.MA0048.severity=suggestion",
    "dotnet_analyzer_diagnostic.category-Style.severity = none",
    "csharp_style_var_for_built_in_types = true:none",
  ]) {
    test(`reject ${line} without a reason`, () => {
      assert.deepEqual(ruleViolations(".editorconfig", `[*.cs]\n${line}\n`), ["rule-off-without-reason"]);
    });

    test(`accept ${line} with a reason on the line above`, () => {
      assert.deepEqual(ruleViolations(".editorconfig", `[*.cs]\n# xUnit test names use underscores.\n${line}\n`), []);
    });
  }

  test("one reason covers only the rule below it", () => {
    const config = "# Reason.\ndotnet_diagnostic.CA1707.severity = none\ndotnet_diagnostic.CA1000.severity = none\n";
    assert.deepEqual(ruleViolations("tests/.editorconfig", config), ["rule-off-without-reason"]);
  });

  test("accepts rules kept at warning or error", () => {
    const config =
      "dotnet_diagnostic.CA1000.severity = warning\ncsharp_using_directive_placement = inside_namespace:error\nmax_line_length = none\n";
    assert.deepEqual(ruleViolations(".editorconfig", config), []);
  });
});
