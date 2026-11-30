import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, test } from "node:test";
import { readSetPerPreviewDeployment } from "../src/productionConfiguration.ts";
import { apiKey, type FakeNeonState, projectId, startFakeNeon } from "./fakeNeon.ts";

const cli = join(import.meta.dirname, "../src/cli.ts");
const fakes = join(import.meta.dirname, "fakes");

const headSha = "7770000000020000000000000000000000000000";
const firstSha = "7770000000010000000000000000000000000000";

type HostState = {
  repositories: Record<string, { id: string; tags: string[]; createdAt: number }[]>;
  pullRequests: Record<string, string[]>;
  comments?: { id: number; issue: number; body: string }[];
  deploys?: { url: string; prod: boolean; env: string[]; buildEnv: string[]; meta: string[] }[];
  aliases?: Record<string, string>;
};

const hosts = (overrides: Partial<HostState> = {}): HostState => ({
  repositories: {
    dockerfile: [
      { id: "img_production", tags: ["c0ffee123456"], createdAt: 1 },
      { id: "img_pr7_first", tags: ["777000000001"], createdAt: 2 },
      { id: "img_pr7_head", tags: ["777000000002"], createdAt: 3 },
    ],
  },
  pullRequests: { "7": [firstSha, headSha] },
  ...overrides,
});

const previewSettings = {
  NEON_API_KEY: apiKey,
  NEON_PROJECT_ID: projectId,
  NEON_DATABASE_NAME: "amberrow",
  NEON_ROLE_NAME: "amberrow_owner",
  PHOTO_STORE_BUCKET: "photos",
  PREVIEW_ALIAS_PREFIX: "amber-row",
  GITHUB_REPOSITORY: "florianck/amber-row",
};

const runPreviewCommand = async (
  args: string[],
  { hostState = hosts(), neon = {}, env = {} }: { hostState?: HostState; neon?: Partial<FakeNeonState>; env?: Record<string, string> } = {},
) => {
  const directory = mkdtempSync(join(tmpdir(), "preview-"));
  const calls = join(directory, "calls.log");
  const stateFile = join(directory, "state.json");
  writeFileSync(calls, "");
  writeFileSync(stateFile, JSON.stringify(hostState));
  const fakeNeon = await startFakeNeon(neon);
  try {
    const { status, output } = await new Promise<{ status: number | null; output: string }>((resolve) => {
      const child = spawn(process.execPath, [cli, ...args], {
        env: {
          PATH: `${fakes}${delimiter}${process.env["PATH"] ?? ""}`,
          FAKE_CALLS: calls,
          FAKE_STATE: stateFile,
          NEON_API_URL: fakeNeon.apiUrl,
          ...previewSettings,
          ...env,
        },
      });
      let combined = "";
      child.stdout.on("data", (chunk) => (combined += chunk));
      child.stderr.on("data", (chunk) => (combined += chunk));
      child.on("close", (code) => resolve({ status: code, output: combined }));
    });
    return {
      status,
      output,
      calls: readFileSync(calls, "utf8").split("\n").filter(Boolean),
      hosts: JSON.parse(readFileSync(stateFile, "utf8")) as HostState,
      neon: fakeNeon.state,
    };
  } finally {
    await fakeNeon.close();
  }
};

const deployPreview = (options?: Parameters<typeof runPreviewCommand>[1]) =>
  runPreviewCommand(
    ["deploy-preview", "--pull-request", "7", "--commit", headSha, "--migration-bundle", join(fakes, "efbundle")],
    options,
  );

const envOf = (deploy: { env: string[] } | undefined) =>
  Object.fromEntries((deploy?.env ?? []).map((pair) => [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)]));

describe("deploy-preview command", { concurrency: true }, () => {
  test("creates the pull request's Neon branch from production and migrates it through the direct endpoint", async () => {
    const { status, output, calls, neon } = await deployPreview();

    assert.equal(status, 0, output);
    assert.deepEqual(
      neon.branches.map(({ name }) => name),
      ["production", "preview/pr-7"],
    );
    assert.deepEqual(
      calls.filter((call) => call.startsWith("efbundle")),
      [
        "efbundle --connection Host=ep-br-1.eu-central-1.aws.neon.tech;Database=amberrow;Username=amberrow_owner;" +
          'Password="pa;ss";SSL Mode=Require;Channel Binding=Require',
      ],
    );
  });

  test("deploys a preview with its own address, database, photo bucket branch and an Autofill Budget of 10", async () => {
    const { status, output, hosts: after } = await deployPreview();

    assert.equal(status, 0, output);
    const [deploy] = after.deploys ?? [];
    assert.equal(deploy?.prod, false);
    assert.deepEqual(envOf(deploy), {
      ConnectionStrings__AmberRow:
        "Host=ep-br-1-pooler.eu-central-1.aws.neon.tech;Database=amberrow;Username=amberrow_owner;" +
        'Password="pa;ss";SSL Mode=Require;Channel Binding=Require',
      PublicBaseUrl: "https://amber-row-pr-7.vercel.app",
      Autofill__Budget: "10",
      PhotoStore__ServiceUrl: "https://br-1.storage.neon.test",
      PhotoStore__Bucket: "photos",
      PhotoStore__AccessKey: "nak_1",
      PhotoStore__SecretKey: "nsk_1",
      PhotoStore__PublicBaseUrl: "https://br-1.storage.neon.test/photos",
      Sentry__Environment: "preview",
    });
    assert.deepEqual(deploy?.buildEnv, [`BUILD_VERSION=${headSha}`]);
    assert.deepEqual(after.aliases, { "amber-row-pr-7.vercel.app": deploy?.url });
  });

  test("sets per deployment exactly the app settings the preview settings list keeps out of Vercel", async () => {
    const { hosts: after } = await deployPreview();

    assert.deepEqual(Object.keys(envOf(after.deploys?.[0])).sort(), readSetPerPreviewDeployment().sort());
  });

  for (const failing of ["FAKE_MIGRATION_EXIT_CODE", "FAKE_DEPLOY_EXIT_CODE"]) {
    test(`never prints a secret it derives, even when a command fails (${failing})`, async () => {
      const { status, output } = await deployPreview({ env: { [failing]: "1" } });

      assert.equal(status, 1);
      for (const secret of ["pa;ss", "nsk_1"]) {
        assert.ok(!output.includes(secret), `the output shows ${secret}:\n${output}`);
      }
    });
  }

  test("posts one comment with the preview address and updates it on the next push", async () => {
    const first = await deployPreview();
    const second = await deployPreview({ hostState: first.hosts, neon: { branches: first.neon.branches, credentials: first.neon.credentials } });

    const comments = second.hosts.comments ?? [];
    assert.equal(comments.length, 1);
    assert.equal(comments[0]?.issue, 7);
    assert.match(comments[0]?.body ?? "", /https:\/\/amber-row-pr-7\.vercel\.app/u);
    assert.match(comments[0]?.body ?? "", /7770000/u);
  });

  test("reuses the pull request's Neon branch and photo credential on the next push", async () => {
    const first = await deployPreview();
    const second = await deployPreview({ hostState: first.hosts, neon: { branches: first.neon.branches, credentials: first.neon.credentials } });

    assert.equal(second.status, 0, second.output);
    assert.equal(second.neon.branches.length, 2);
    assert.equal(second.neon.credentials.length, 1);
    assert.equal(envOf(second.hosts.deploys?.[1])["PhotoStore__SecretKey"], "nsk_1");
  });

  test("waits until Neon has finished creating the branch", async () => {
    const { status, output, neon } = await deployPreview({ neon: { runningOperationPolls: 2 } });

    assert.equal(status, 0, output);
    assert.equal(neon.requests.filter((request) => request.endsWith("/operations/op-create")).length, 3);
  });

  test("deletes the pull request's older images and keeps the one just deployed and production's", async () => {
    const { hosts: after } = await deployPreview();

    assert.deepEqual(
      after.repositories["dockerfile"]?.map(({ id }) => id),
      ["img_production", "img_pr7_head"],
    );
  });

  test("never uses a photo credential anchored to another branch", async () => {
    const { status, output, hosts: after } = await deployPreview({
      neon: {
        branches: [
          { id: "br-production", name: "production", default: true },
          { id: "br-1", name: "preview/pr-7", default: false },
        ],
        credentials: [{ token_id: "nak_production", name: "amber-row-preview", branch_id: "br-production", secret: "nsk_production" }],
      },
    });

    assert.equal(status, 0, output);
    assert.notEqual(envOf(after.deploys?.[0])["PhotoStore__AccessKey"], "nak_production");
  });

  test("refuses to deploy a preview onto the production branch", async () => {
    const { status, output, hosts: after } = await deployPreview({
      neon: { branches: [{ id: "br-production", name: "preview/pr-7", default: true }] },
    });

    assert.equal(status, 1);
    assert.match(output, /default branch/u);
    assert.equal(after.deploys, undefined);
  });

  test("stops before the deploy when the migration fails", async () => {
    const { status, hosts: after } = await deployPreview({ env: { FAKE_MIGRATION_EXIT_CODE: "1" } });

    assert.equal(status, 1);
    assert.equal(after.deploys, undefined);
  });
});

describe("remove-preview command", { concurrency: true }, () => {
  const removePreview = (options?: Parameters<typeof runPreviewCommand>[1]) =>
    runPreviewCommand(["remove-preview", "--pull-request", "7"], options);

  const deployed = async () => {
    const { hosts: hostState, neon } = await deployPreview();
    return { hostState, neon: { branches: neon.branches, credentials: neon.credentials } };
  };

  test("deletes the Neon branch with its photo bucket branch and every image of the pull request", async () => {
    const { status, output, neon, hosts: after } = await removePreview(await deployed());

    assert.equal(status, 0, output);
    assert.deepEqual(
      neon.branches.map(({ name }) => name),
      ["production"],
    );
    assert.deepEqual(
      after.repositories["dockerfile"]?.map(({ id }) => id),
      ["img_production"],
    );
    assert.deepEqual(after.aliases, {});
  });

  test("says in the pull request comment that the preview is gone", async () => {
    const { hosts: after } = await removePreview(await deployed());

    assert.equal(after.comments?.length, 1);
    assert.match(after.comments?.[0]?.body ?? "", /removed/u);
  });

  test("succeeds when the pull request never had a preview", async () => {
    const { status, output, neon } = await removePreview();

    assert.equal(status, 0, output);
    assert.deepEqual(
      neon.branches.map(({ name }) => name),
      ["production"],
    );
  });

  test("never deletes the production branch", async () => {
    const { status, neon } = await removePreview({
      neon: { branches: [{ id: "br-production", name: "preview/pr-7", default: true }] },
    });

    assert.equal(status, 1);
    assert.equal(neon.branches.length, 1);
  });
});
