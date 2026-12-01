import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { withServer } from "./server.ts";
import { commandLine, newHome, runWizard } from "./wizard.ts";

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

  test("names a preview's address and Neon branch the way the preview workflow does", async () => {
    const run = await runWizard("preview_name host amber-row 7; preview_name branch amber-row 7; preview_name origins amber-row 7");

    assert.equal(run.stdout, "amber-row-pr-7.vercel.app\npreview/pr-7\nhttps://amber-row-pr-*.vercel.app\n");
  });
});

describe("Vercel Deployment Protection", () => {
  test("turns Vercel Authentication off for the project, so a phone opens previews without a Vercel login", async () => {
    const run = await runWizard("load_sections; turn_off_vercel_authentication amber-row");

    assert.deepEqual(run.calls.map(commandLine), ["vercel project protection disable amber-row --sso"]);
  });

  test("a preview answers without a Vercel login only with 200 from its status endpoint", async () => {
    await withServer(
      (request, response) => {
        response.statusCode = request.url === "/open/api/status" ? 200 : 401;
        response.end("{}");
      },
      async (baseUrl) => {
        const open = await runWizard(`answers_without_login "${baseUrl}/open"`);
        const protectedPreview = await runWizard(`answers_without_login "${baseUrl}/protected"`);

        assert.equal(open.status, 0);
        assert.notEqual(protectedPreview.status, 0);
      },
    );
  });
});
