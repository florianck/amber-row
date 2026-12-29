import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, test } from "node:test";
import { readSetPerPreviewDeployment } from "../src/workflowSettings.ts";
import { apiKey, type FakeNeonState, productionPassword, projectId, startFakeNeon } from "./fakeNeon.ts";

const cli = join(import.meta.dirname, "../src/cli.ts");
const fakes = join(import.meta.dirname, "fakes");

const headSha = "7770000000020000000000000000000000000000";

type HostState = {
  comments?: { id: number; issue: number; body: string }[];
  deploys?: { url: string; source?: string; prod: boolean; env: string[]; buildEnv: string[]; meta: string[] }[];
  aliases?: Record<string, string>;
};

const previewSettings = {
  NEON_API_KEY: apiKey,
  NEON_PROJECT_ID: projectId,
  NEON_DATABASE_NAME: "amberrow",
  NEON_ROLE_NAME: "amberrow_owner",
  PHOTO_STORE_BUCKET: "photos",
  PREVIEW_ALIAS_PREFIX: "amber-row",
  GITHUB_REPOSITORY: "florianck/amber-row",
};

const migrationBundle = "/runner/temp/migration-bundle/efbundle";
const migrationRuntime = "preview-migration-runtime";

type CommandRun = { args: string[]; env: Record<string, string> };

const runPreviewCommand = async (
  args: string[],
  {
    hostState = {},
    neon = {},
    env = {},
    migrationExitCode = 0,
  }: { hostState?: HostState; neon?: Partial<FakeNeonState>; env?: Record<string, string>; migrationExitCode?: number } = {},
) => {
  const directory = mkdtempSync(join(tmpdir(), "preview-"));
  writeFileSync(join(directory, "docker-exit-code"), String(migrationExitCode));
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
          HOME: directory,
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
      dockerRuns: linesOf(join(directory, "docker.jsonl")).map((line) => JSON.parse(line) as CommandRun),
      psqlRuns: linesOf(join(directory, "psql.jsonl")).map((line) => JSON.parse(line) as CommandRun),
      hosts: JSON.parse(readFileSync(stateFile, "utf8")) as HostState,
      neon: fakeNeon.state,
    };
  } finally {
    await fakeNeon.close();
  }
};

const linesOf = (file: string): string[] => {
  try {
    return readFileSync(file, "utf8").split("\n").filter(Boolean);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
};

// Each deploy gets its own checkout: tests run concurrently and the command rewrites build-version in it.
const deployPreview = async (options?: Parameters<typeof runPreviewCommand>[1]) => {
  const pullRequestSource = mkdtempSync(join(tmpdir(), "pull-request-"));
  const result = await runPreviewCommand(
    [
      "deploy-preview",
      "--pull-request",
      "7",
      "--commit",
      headSha,
      "--source",
      pullRequestSource,
      "--migration-bundle",
      migrationBundle,
      "--migration-runtime",
      migrationRuntime,
    ],
    options,
  );
  return { ...result, pullRequestSource };
};

const previewPassword = (neon: FakeNeonState): string => neon.passwords["br-1"] ?? "";

const envOf = (deploy: { env: string[] } | undefined) =>
  Object.fromEntries((deploy?.env ?? []).map((pair) => [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)]));

describe("deploy-preview command", { concurrency: true }, () => {
  test("creates the pull request's Neon branch from production and migrates it through the direct endpoint", async () => {
    const { status, output, dockerRuns, neon } = await deployPreview();

    assert.equal(status, 0, output);
    assert.deepEqual(
      neon.branches.map(({ name }) => name),
      ["production", "preview/pr-7"],
    );
    assert.deepEqual(
      dockerRuns.map(({ args }) => args),
      [
        [
          "run",
          "--rm",
          "--env",
          "PGPASSWORD",
          "--volume",
          "/runner/temp/migration-bundle:/migration:ro",
          migrationRuntime,
          "/migration/efbundle",
          "--connection",
          "Host=ep-br-1.eu-central-1.aws.neon.tech;Database=amberrow;Username=amberrow_owner;SSL Mode=Require;Channel Binding=Require",
        ],
      ],
    );
  });

  test("resets the role's password on the preview branch before it builds any connection string", async () => {
    const { status, output, neon, hosts: after } = await deployPreview();

    assert.equal(status, 0, output);
    const reset = neon.requests.indexOf(`POST /projects/${projectId}/branches/br-1/roles/amberrow_owner/reset_password`);
    const firstConnectionUri = neon.requests.findIndex((request) => request.includes("/connection_uri"));
    assert.ok(reset >= 0 && reset < firstConnectionUri, neon.requests.join("\n"));
    assert.notEqual(previewPassword(neon), productionPassword);
    assert.match(envOf(after.deploys?.[0])["ConnectionStrings__AmberRow"] ?? "", new RegExp(`Password="${previewPassword(neon)}"`, "u"));
    assert.doesNotMatch(JSON.stringify(after.deploys), new RegExp(productionPassword, "u"));
  });

  test("runs the pull request's migration bundle in a container that gets nothing but the preview's database password", async () => {
    const { dockerRuns, neon } = await deployPreview({ env: { VERCEL_TOKEN: "vercel-token", GH_TOKEN: "gh-token" } });

    const [migration] = dockerRuns;
    assert.deepEqual(Object.keys(migration?.env ?? {}).sort(), ["HOME", "PATH", "PGPASSWORD"]);
    assert.equal(migration?.env["PGPASSWORD"], previewPassword(neon));
    assert.deepEqual(
      migration?.args.filter((arg, index) => migration.args[index - 1] === "--env"),
      ["PGPASSWORD"],
    );
  });

  test("starts a new preview with unused Autofills, on the preview's own branch", async () => {
    const { status, output, psqlRuns, neon } = await deployPreview({ env: { VERCEL_TOKEN: "vercel-token" } });

    assert.equal(status, 0, output);
    const [reset] = psqlRuns;
    assert.equal(psqlRuns.length, 1);
    assert.ok(reset?.args.includes("--command=TRUNCATE autofill_budgets, autofill_allowances"));
    assert.ok(
      reset?.args.includes(
        "--dbname=postgresql://amberrow_owner@ep-br-1.eu-central-1.aws.neon.tech/amberrow?sslmode=require&channel_binding=require",
      ),
    );
    assert.deepEqual(Object.keys(reset?.env ?? {}).sort(), ["HOME", "PATH", "PGPASSWORD"]);
    assert.equal(reset?.env["PGPASSWORD"], previewPassword(neon));
  });

  test("starts a new preview with unused tasting suggestions, also while production has no tasting tables yet", async () => {
    const { status, output, psqlRuns } = await deployPreview();

    assert.equal(status, 0, output);
    assert.ok(
      psqlRuns[0]?.args.includes(
        "--command=DO $$ BEGIN IF to_regclass('tasting_budgets') IS NOT NULL THEN " +
          "TRUNCATE tasting_budgets, tasting_allowances; END IF; END $$",
      ),
    );
  });

  test("keeps counting a preview's Autofills on the next push", async () => {
    const first = await deployPreview();
    const second = await deployPreview({ hostState: first.hosts, neon: { branches: first.neon.branches, credentials: first.neon.credentials } });

    assert.equal(second.status, 0, second.output);
    assert.deepEqual(second.psqlRuns, []);
  });

  test("never hands a secret to a command as an argument", async () => {
    const { calls, dockerRuns, psqlRuns, neon } = await deployPreview({ env: { VERCEL_TOKEN: "vercel-token", GH_TOKEN: "gh-token" } });

    const argumentLists = [...calls, ...[...dockerRuns, ...psqlRuns].map(({ args }) => args.join(" "))];
    for (const secret of [previewPassword(neon), productionPassword, "nsk_1", apiKey, "vercel-token", "gh-token"]) {
      assert.deepEqual(
        argumentLists.filter((call) => call.includes(secret)),
        [],
        `${secret} is an argument`,
      );
    }
  });

  test("uploads the pull request's checkout, not the deploy tooling's", async () => {
    const { hosts: after, pullRequestSource } = await deployPreview();

    assert.equal(after.deploys?.[0]?.source, pullRequestSource);
  });

  test("deploys a preview with its own address, database, photo bucket branch and Budgets of 10", async () => {
    const { status, output, hosts: after, neon, pullRequestSource } = await deployPreview();

    assert.equal(status, 0, output);
    const [deploy] = after.deploys ?? [];
    assert.equal(deploy?.prod, false);
    assert.deepEqual(envOf(deploy), {
      ConnectionStrings__AmberRow:
        "Host=ep-br-1-pooler.eu-central-1.aws.neon.tech;Database=amberrow;Username=amberrow_owner;" +
        `Password="${previewPassword(neon)}";SSL Mode=Require;Channel Binding=Require`,
      PublicBaseUrl: "https://amber-row-pr-7.vercel.app",
      Autofill__Budget: "10",
      Tastings__Budget: "10",
      PhotoStore__ServiceUrl: "https://br-1.storage.neon.test",
      PhotoStore__Bucket: "photos",
      PhotoStore__AccessKey: "nak_1",
      PhotoStore__SecretKey: "nsk_1",
      PhotoStore__PublicBaseUrl: "https://br-1.storage.neon.test/photos",
      Sentry__Environment: "preview",
    });
    assert.equal(readFileSync(join(pullRequestSource, "build-version"), "utf8"), `${headSha}\n`);
    assert.deepEqual(after.aliases, { "amber-row-pr-7.vercel.app": deploy?.url });
  });

  test("sets per deployment exactly the app settings the preview settings list keeps out of Vercel", async () => {
    const { hosts: after } = await deployPreview();

    assert.deepEqual(Object.keys(envOf(after.deploys?.[0])).sort(), readSetPerPreviewDeployment().sort());
  });

  const failures = { migration: { migrationExitCode: 1 }, deploy: { env: { FAKE_DEPLOY_EXIT_CODE: "1" } } };
  for (const [failing, options] of Object.entries(failures)) {
    test(`masks every secret it derives in the GitHub log and prints it nowhere else, even when the ${failing} fails`, async () => {
      const { status, output, neon } = await deployPreview(options);

      assert.equal(status, 1);
      const lines = output.split("\n");
      for (const secret of [previewPassword(neon), "nsk_1"].filter(Boolean)) {
        assert.ok(lines.includes(`::add-mask::${secret}`), `${secret} is not masked:\n${output}`);
        assert.deepEqual(
          lines.filter((line) => line.includes(secret) && line !== `::add-mask::${secret}`),
          [],
        );
      }
      assert.ok(!output.includes(productionPassword));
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
    const { status, hosts: after } = await deployPreview({ migrationExitCode: 1 });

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

  test("deletes the Neon branch with its photo bucket branch and the preview address", async () => {
    const { status, output, neon, hosts: after } = await removePreview(await deployed());

    assert.equal(status, 0, output);
    assert.deepEqual(
      neon.branches.map(({ name }) => name),
      ["production"],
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
