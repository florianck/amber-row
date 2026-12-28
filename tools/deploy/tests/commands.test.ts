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

type Answer = { status?: number; headers?: Record<string, string>; body?: string };

const html = (version: string): Answer => ({
  headers: { "content-type": "text/html", "cache-control": "no-cache", "x-robots-tag": "noindex" },
  body: `<script type="module" crossorigin src="/assets/index-Ab12.js"></script><meta name="build-version" content="${version}">`,
});

// Vercel's CDN names scripts application/javascript, Kestrel text/javascript.
const answersOf = (version: string, javascript = "text/javascript"): Record<string, Answer> => ({
  "/api/status": {
    headers: { "content-type": "application/json", "x-vercel-id": "iad1::fra1::abc-1" },
    body: JSON.stringify({ version, schema: "x" }),
  },
  "/api/smoke-check-unknown": { status: 404 },
  "/": html(version),
  "/menu/00000000-0000-4000-8000-000000000000": html(version),
  "/assets/index-Ab12.js": {
    headers: { "content-type": javascript, "cache-control": "public, max-age=31536000, immutable" },
    body: "shipped();",
  },
  "/assets/smoke-check-missing.js": { status: 404, headers: { "cache-control": "no-cache" } },
  "/sw.js": { headers: { "content-type": javascript, "cache-control": "no-cache" } },
  "/robots.txt": { headers: { "content-type": "text/plain" }, body: "User-agent: *\nDisallow: /\n" },
});

const production =
  (version: string, broken: Record<string, Answer> = {}): RequestListener =>
  (request, response) => {
    const answer = { ...answersOf(version), ...broken }[request.url ?? ""] ?? { status: 500 };
    response.writeHead(answer.status ?? 200, answer.headers).end(answer.body);
  };

const againstProduction = async (listener: RequestListener, args: (baseUrl: string) => string[]) => {
  const { server, baseUrl } = await serve(listener);
  try {
    return await runCli(args(baseUrl));
  } finally {
    server.close();
  }
};

const smokeCheck = (listener: RequestListener, expectedVersion: string) =>
  againstProduction(listener, (baseUrl) => [
    "smoke-check",
    "--base-url",
    baseUrl,
    "--expected-version",
    expectedVersion,
    "--attempts",
    "1",
  ]);

describe("smoke-check command", () => {
  test("passes when the frontend and the API run the expected version and every route answers as it should", async () => {
    const { status, output } = await smokeCheck(production("abc123"), "abc123");

    assert.equal(status, 0, output);
  });

  test("passes with the content type Vercel's CDN gives scripts", async () => {
    const vercel = answersOf("abc123", "application/javascript; charset=utf-8");

    const { status, output } = await smokeCheck(production("abc123", vercel), "abc123");

    assert.equal(status, 0, output);
  });

  test("fails when the API runs another version", async () => {
    const { status, output } = await smokeCheck(production("old"), "abc123");

    assert.equal(status, 1);
    assert.match(output, /expected version abc123, got old/);
  });

  const appShell: Answer = html("abc123");
  const broken: [string, string, Answer, RegExp][] = [
    ["the frontend is another version", "/", html("old"), /\/ is not the app shell of abc123/],
    ["the Menu route is not served", "/menu/00000000-0000-4000-8000-000000000000", { status: 404 }, /\/menu\/.* answered 404/],
    ["the app shell may be indexed", "/", { ...appShell, headers: { ...appShell.headers, "x-robots-tag": "all" } }, /x-robots-tag/],
    ["an unknown API path is not refused", "/api/smoke-check-unknown", appShell, /smoke-check-unknown answered 200/],
    ["a fingerprinted asset is not cacheable", "/assets/index-Ab12.js", { headers: { "content-type": "text/javascript", "cache-control": "no-cache" } }, /index-Ab12\.js.*cache-control/],
    ["a missing asset gets the app shell", "/assets/smoke-check-missing.js", appShell, /smoke-check-missing\.js answered 200/],
    [
      "a missing asset is cacheable for good",
      "/assets/smoke-check-missing.js",
      { status: 404, headers: { "cache-control": "public, max-age=31536000, immutable" } },
      /smoke-check-missing\.js.*cache-control/,
    ],
    ["the service worker is cacheable", "/sw.js", { headers: { "content-type": "text/javascript" } }, /\/sw\.js.*cache-control/],
    ["robots.txt is the app shell", "/robots.txt", appShell, /\/robots\.txt/],
    [
      "the API runs outside Frankfurt",
      "/api/status",
      { headers: { "x-vercel-id": "fra1::iad1::abc-1" }, body: JSON.stringify({ version: "abc123" }) },
      /ran in iad1/,
    ],
  ];

  for (const [failing, path, answer, message] of broken) {
    test(`fails when ${failing}`, async () => {
      const { status, output } = await smokeCheck(production("abc123", { [path]: answer }), "abc123");

      assert.equal(status, 1);
      assert.match(output, message);
    });
  }
});

describe("check-shipped-bundle command", () => {
  const checkAgainst = (built: string) => {
    const directory = mkdtempSync(join(tmpdir(), "source-maps-"));
    writeFileSync(join(directory, "index-Ab12.js"), built);
    return againstProduction(production("abc123"), (baseUrl) => ["check-shipped-bundle", "--base-url", baseUrl, "--build", directory]);
  };

  test("passes when production serves the very script the source maps were built with", async () => {
    const { status, output } = await checkAgainst("shipped();");

    assert.equal(status, 0, output);
  });

  test("fails when the script differs, so its source maps would not match", async () => {
    const { status, output } = await checkAgainst("other();");

    assert.equal(status, 1);
    assert.match(output, /index-Ab12\.js.*differs/);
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
