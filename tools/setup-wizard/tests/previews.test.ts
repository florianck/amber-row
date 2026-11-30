import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { newHome, runWizard } from "./wizard.ts";

describe("preview branches", () => {
  test("finds the Neon branch of a pull request's preview", async () => {
    const home = newHome();
    await runWizard("remember NEON_PROJECT_ID p-1", { home });

    const run = await runWizard("load_sections; preview_branch_id 7; preview_branch_id 8", {
      home,
      replies: [
        {
          command: "neonctl branches list --project-id p-1 --output json",
          stdout: [
            { id: "br-main", name: "main", default: true },
            { id: "br-7", name: "preview/pr-7", default: false },
          ],
        },
      ],
    });

    assert.equal(run.stdout, "br-7\n");
  });
});
