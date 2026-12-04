import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { withServer } from "./server.ts";
import { runWizard } from "./wizard.ts";

describe("Vercel function region", () => {
  test("reads the region that ran the function from the x-vercel-id header", async () => {
    await withServer(
      (_request, response) => {
        response.setHeader("x-vercel-id", "fra1::iad1::7lzbr-1764500000000-0a1b2c3d4e5f");
        response.end("{}");
      },
      async (baseUrl, received) => {
        const run = await runWizard(`function_region "${baseUrl}"`);

        assert.equal(run.stdout, "iad1\n");
        assert.equal(received[0]?.url, "/api/status");
      },
    );
  });

  test("gives no region when something other than the app answers, and says what answered", async () => {
    await withServer(
      (_request, response) => {
        response.statusCode = 403;
        response.end("Approval required for amber-row.vercel.app:443.");
      },
      async (baseUrl) => {
        const run = await runWizard(`function_region "${baseUrl}"`);

        assert.notEqual(run.status, 0);
        assert.equal(run.stdout, "");
        assert.match(run.stderr, /api\/status answered 403: Approval required/u);
      },
    );
  });

  test("a header with one region names that region", async () => {
    const run = await runWizard("region_of_vercel_id 'fra1::7lzbr-1764500000000-0a1b2c3d4e5f'");

    assert.equal(run.stdout, "fra1\n");
  });
});

describe("cold start", () => {
  test("times a request to the status endpoint in seconds", async () => {
    await withServer(
      (_request, response) => setTimeout(() => response.end("{}"), 300),
      async (baseUrl) => {
        const run = await runWizard(`seconds_to_answer "${baseUrl}"`);

        assert.ok(Number(run.stdout) >= 0.3 && Number(run.stdout) < 5, run.stdout);
      },
    );
  });

  test("does not time an answer that did not come from the app", async () => {
    await withServer(
      (_request, response) => {
        response.statusCode = 403;
        response.end("Approval required");
      },
      async (baseUrl) => {
        const run = await runWizard(`seconds_to_answer "${baseUrl}"`);

        assert.notEqual(run.status, 0);
        assert.equal(run.stdout, "");
      },
    );
  });

  test("compares seconds with a limit", async () => {
    const run = await runWizard("within_seconds 2.5 5 && echo fast; within_seconds 7.25 5 || echo slow");

    assert.equal(run.stdout, "fast\nslow\n");
  });
});

describe("Vercel container registry", () => {
  test("counts the images of each repository", async () => {
    const run = await runWizard("vcr_images", {
      replies: [
        { command: "vercel vcr image ls dockerfile --json", stdout: { images: [{ id: "a" }, { id: "b" }], pagination: { next: null } } },
        { command: "vercel vcr ls --json", stdout: { repositories: [{ name: "dockerfile" }], pagination: { next: null } } },
      ],
    });

    assert.equal(run.stdout, "dockerfile\t2\n");
  });
});

describe("Sentry data region", () => {
  test("accepts only a DSN in Sentry's EU (Germany) region", async () => {
    const run = await runWizard(
      "sentry_dsn_in_eu https://abc@o1.ingest.de.sentry.io/2 && echo eu; sentry_dsn_in_eu https://abc@o1.ingest.us.sentry.io/2 || echo us",
    );

    assert.equal(run.stdout, "eu\nus\n");
  });
});

describe("prerequisites", () => {
  test("names the commands that are not installed", async () => {
    const run = await runWizard("missing_commands gh jq no-such-command-here");

    assert.equal(run.stdout, "no-such-command-here\n");
  });
});
