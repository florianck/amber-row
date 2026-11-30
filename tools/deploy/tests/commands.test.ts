import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

const cli = join(import.meta.dirname, "../src/cli.ts");

const runCli = (args: string[], env: Record<string, string> = {}) =>
  new Promise<{ status: number | null; output: string }>((resolve) => {
    const child = spawn(process.execPath, [cli, ...args], { env: { PATH: process.env["PATH"] ?? "", ...env } });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (status) => resolve({ status, output }));
  });

const checkConfiguration = async (env: Record<string, string>, workflow = "deploy") => {
  const outputFile = join(mkdtempSync(join(tmpdir(), "check-configuration-")), "output");
  writeFileSync(outputFile, "");
  const result = await runCli(["check-configuration", workflow], { ...env, GITHUB_OUTPUT: outputFile });
  return { ...result, stepOutput: readFileSync(outputFile, "utf8") };
};

const allGitHubSettings = {
  VERCEL_TOKEN: "token",
  VERCEL_ORG_ID: "team_1",
  VERCEL_PROJECT_ID: "prj_1",
  NEON_DIRECT_CONNECTION_STRING: "Host=ep-x.neon.tech",
  PUBLIC_BASE_URL: "https://amber-row.vercel.app",
};

describe("check-configuration command", () => {
  test("skips the deploy with a notice while production is not configured", async () => {
    const { status, output, stepOutput } = await checkConfiguration({});

    assert.equal(status, 0);
    assert.equal(stepOutput, "configured=false\n");
    assert.match(output, /::notice title=Production deploy skipped::/);
  });

  test("fails and names what is missing while production is configured only in part", async () => {
    const { status, output, stepOutput } = await checkConfiguration({ ...allGitHubSettings, VERCEL_TOKEN: "" });

    assert.equal(status, 1);
    assert.equal(stepOutput, "configured=false\n");
    assert.match(output, /::error title=Production configuration incomplete::.*VERCEL_TOKEN/);
  });

  test("lets the deploy run once production is configured", async () => {
    const { status, stepOutput } = await checkConfiguration(allGitHubSettings);

    assert.equal(status, 0);
    assert.equal(stepOutput, "configured=true\n");
  });

  test("skips the nightly backup with a notice naming its settings while the age recipient is not set", async () => {
    const { status, output, stepOutput } = await checkConfiguration(allGitHubSettings, "backup");

    assert.equal(status, 0);
    assert.equal(stepOutput, "configured=false\n");
    assert.match(output, /::notice title=Backup skipped::.*BACKUP_AGE_RECIPIENT/);
  });

  test("lets the photo sweep run once its photo store settings are set", async () => {
    const { status, stepOutput } = await checkConfiguration(
      {
        NEON_DIRECT_CONNECTION_STRING: "Host=ep-x.neon.tech",
        PHOTO_STORE_SERVICE_URL: "https://storage.neon.tech",
        PHOTO_STORE_BUCKET: "photos",
        PHOTO_STORE_ACCESS_KEY: "access",
        PHOTO_STORE_SECRET_KEY: "secret",
      },
      "photo-sweep",
    );

    assert.equal(status, 0);
    assert.equal(stepOutput, "configured=true\n");
  });

  test("refuses a workflow it does not know", async () => {
    const { status, output } = await checkConfiguration({}, "nightly");

    assert.equal(status, 1);
    assert.match(output, /check-configuration deploy\|backup\|photo-sweep/);
  });
});

const serve = async (listener: RequestListener) => {
  const server = createServer(listener);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
};

const production = (version: string): RequestListener => (request, response) => {
  if (request.url === "/api/status") {
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ version, schema: "x" }));
  } else if (request.url?.startsWith("/menu/")) {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end("<!doctype html>");
  } else {
    response.writeHead(404).end();
  }
};

const smokeCheck = async (listener: RequestListener, expectedVersion: string) => {
  const { server, baseUrl } = await serve(listener);
  try {
    return await runCli(["smoke-check", "--base-url", baseUrl, "--expected-version", expectedVersion, "--attempts", "1"]);
  } finally {
    server.close();
  }
};

describe("smoke-check command", () => {
  test("passes when production runs the expected version and serves the Menu route", async () => {
    assert.equal((await smokeCheck(production("abc123"), "abc123")).status, 0);
  });

  test("fails when production runs another version", async () => {
    const { status, output } = await smokeCheck(production("old"), "abc123");

    assert.equal(status, 1);
    assert.match(output, /expected version abc123, got old/);
  });

  test("fails when the Menu route is not served", async () => {
    const withoutMenu: RequestListener = (request, response) =>
      request.url?.startsWith("/menu/") ? response.writeHead(404).end() : production("abc123")(request, response);

    const { status, output } = await smokeCheck(withoutMenu, "abc123");

    assert.equal(status, 1);
    assert.match(output, /\/menu\/.* answered 404/);
  });
});

const checkPreviewConfiguration = async (env: Record<string, string>) => {
  const outputFile = join(mkdtempSync(join(tmpdir(), "check-preview-configuration-")), "output");
  writeFileSync(outputFile, "");
  const result = await runCli(["check-configuration", "preview"], { ...env, GITHUB_OUTPUT: outputFile });
  return { ...result, stepOutput: readFileSync(outputFile, "utf8") };
};

const allPreviewSettings = {
  VERCEL_TOKEN: "token",
  VERCEL_ORG_ID: "team_1",
  VERCEL_PROJECT_ID: "prj_1",
  NEON_API_KEY: "neon-key",
  NEON_PROJECT_ID: "shiny-wind-028834",
  NEON_DATABASE_NAME: "amberrow",
  NEON_ROLE_NAME: "amberrow_owner",
  PHOTO_STORE_BUCKET: "photos",
  PREVIEW_ALIAS_PREFIX: "amber-row",
};

describe("check-configuration preview command", () => {
  test("skips the preview with a notice while the preview environment is not configured", async () => {
    const { status, output, stepOutput } = await checkPreviewConfiguration({});

    assert.equal(status, 0);
    assert.equal(stepOutput, "configured=false\n");
    assert.match(output, /::notice title=Preview skipped::.*preview-settings\.json/u);
  });

  test("fails and names what is missing while the preview environment is configured only in part", async () => {
    const { status, output, stepOutput } = await checkPreviewConfiguration({ ...allPreviewSettings, NEON_API_KEY: "" });

    assert.equal(status, 1);
    assert.equal(stepOutput, "configured=false\n");
    assert.match(output, /::error title=Preview configuration incomplete::.*NEON_API_KEY/u);
  });

  test("lets the preview run once the preview environment is configured", async () => {
    const { status, stepOutput } = await checkPreviewConfiguration(allPreviewSettings);

    assert.equal(status, 0);
    assert.equal(stepOutput, "configured=true\n");
  });
});
