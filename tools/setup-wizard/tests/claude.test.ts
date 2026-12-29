import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, test } from "node:test";
import { runWizard } from "./wizard.ts";

describe("Claude model", () => {
  test("the wizard suggests the model the Autofill adapter uses by default", async () => {
    const options = await readFile(new URL("../../../src/AmberRow.Infrastructure/Autofill/AnthropicOptions.cs", import.meta.url), "utf8");
    const adapterDefault = /string Model .* = "([^"]+)"/.exec(options)?.[1];

    const run = await runWizard('load_sections; echo "$DEFAULT_CLAUDE_MODEL"');

    assert.equal(adapterDefault, "claude-sonnet-5-6");
    assert.equal(run.stdout, `${adapterDefault}\n`);
  });
});

describe("Autofill Budget", () => {
  test("turns the cost of one Autofill into the number of Autofills about €10 buys", async () => {
    const run = await runWizard("load_sections; autofill_budget_for 1.5; autofill_budget_for 2");

    assert.equal(run.stdout, "666\n500\n");
  });
});

describe("Autofill eval photos", () => {
  test("counts the eval cases on main that have both a photo and expected fields", async () => {
    const run = await runWizard("load_sections; eval_cases", {
      replies: [
        {
          command: "gh api repos/florianck/amber-row/contents/eval/autofill?ref=main",
          stdout: [{ name: "metaxa.jpg" }, { name: "metaxa.json" }, { name: "laphroaig.webp" }, { name: "laphroaig.json" }, { name: "lonely.json" }, { name: ".gitkeep" }],
        },
      ],
    });

    assert.equal(run.stdout, "2\n");
  });

  test("an eval folder that is not on main has no cases", async () => {
    const run = await runWizard("load_sections; eval_cases", {
      replies: [{ command: "gh api repos/florianck/amber-row/contents/eval/autofill", status: 1, stderr: "HTTP 404" }],
    });

    assert.equal(run.stdout, "0\n");
  });
});
