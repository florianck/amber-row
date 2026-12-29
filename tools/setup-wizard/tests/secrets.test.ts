import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { commandLine, runWizard } from "./wizard.ts";

const secret = "s3cr3t-value-never-shown";
const listing = (...names: string[]) => ({
  command: "vercel env ls --environment production --json",
  stdout: { envs: names.map((key) => ({ key })) },
});

describe("secrets", () => {
  test("a GitHub environment secret reaches gh on stdin only", async () => {
    const run = await runWizard(`printf '%s' '${secret}' | put_github_secret production VERCEL_TOKEN`);

    assert.equal(run.status, 0);
    assert.deepEqual(
      run.calls.map((call) => [commandLine(call), call.stdin]),
      [["gh secret set VERCEL_TOKEN --env production --repo florianck/amber-row", secret]],
    );
    assert.doesNotMatch(run.stdout + run.stderr, new RegExp(secret));
    assert.match(run.stdout, /VERCEL_TOKEN/);
  });
});

describe("Vercel environment variables", () => {
  test("a Vercel secret reaches vercel on stdin only, stored as sensitive", async () => {
    const run = await runWizard(`printf '%s' '${secret}' | put_vercel_secret production Auth__BootstrapCode`, {
      replies: [listing("Auth__BootstrapCode")],
    });

    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(
      run.calls.map((call) => [commandLine(call), call.stdin]),
      [
        ["vercel env add Auth__BootstrapCode --environment production --force --yes --sensitive", secret],
        ["vercel env ls --environment production --json", ""],
      ],
    );
    assert.doesNotMatch(run.stdout + run.stderr, new RegExp(secret));
  });

  test("a plain Vercel value stays readable in the dashboard", async () => {
    const run = await runWizard("put_vercel_value production PORT 8080", { replies: [listing("PORT")] });

    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(run.calls.map((call) => [commandLine(call), call.stdin])[0], [
      "vercel env add PORT --environment production --force --yes --no-sensitive",
      "8080",
    ]);
  });

  test("stops when Vercel does not list the variable afterwards, and shows what the CLI answered", async () => {
    const run = await runWizard(`printf '%s' '${secret}' | put_vercel_secret production ConnectionStrings__AmberRow`, {
      replies: [
        { command: "vercel env add", stdout: { status: "action_required", message: "Provide all required inputs" } },
        listing("PORT"),
      ],
    });

    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /ConnectionStrings__AmberRow failed:[\s\S]*action_required/u);
    assert.doesNotMatch(run.stdout, /✓ set/u);
    assert.doesNotMatch(run.stdout + run.stderr, new RegExp(secret));
  });

  test("waits for a value that is still being made and hands it over whole", async () => {
    const run = await runWizard(`{ sleep 1; printf '%s' '${secret}'; } | put_vercel_secret production ConnectionStrings__AmberRow`, {
      replies: [listing("ConnectionStrings__AmberRow")],
    });

    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.calls[0]?.stdin, secret);
  });

  test("stops without calling Vercel when there is no value", async () => {
    const run = await runWizard("printf '' | put_vercel_secret production ConnectionStrings__AmberRow");

    assert.notEqual(run.status, 0);
    assert.deepEqual(run.calls, []);
    assert.match(run.stderr, /ConnectionStrings__AmberRow failed: there is no value/u);
  });

  test("stops when the CLI fails", async () => {
    const run = await runWizard("put_vercel_value production PORT 8080", {
      replies: [{ command: "vercel env add", stderr: "Error: forbidden", status: 1 }, listing("PORT")],
    });

    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /PORT failed:[\s\S]*forbidden/u);
  });

  test("lists the names set in a Vercel environment without showing values", async () => {
    const run = await runWizard("vercel_names production", {
      replies: [
        {
          command: "vercel env ls --environment production --json",
          stdout: { envs: [{ key: "PORT", value: "8080" }, { key: "Auth__BootstrapCode", value: secret }] },
        },
      ],
    });

    assert.equal(run.stdout, "PORT\nAuth__BootstrapCode\n");
  });
});

describe("GitHub names", () => {
  test("lists the secret and variable names of an environment and of the repository", async () => {
    const run = await runWizard("github_names production; github_names repository", {
      replies: [
        { command: "gh api repos/florianck/amber-row/environments/production/secrets", stdout: { secrets: [{ name: "VERCEL_TOKEN" }] } },
        { command: "gh api repos/florianck/amber-row/environments/production/variables", stdout: { variables: [{ name: "PUBLIC_BASE_URL" }] } },
        { command: "gh api repos/florianck/amber-row/actions/secrets", stdout: { secrets: [{ name: "AUTOFILL_EVAL_ANTHROPIC_API_KEY" }] } },
        { command: "gh api repos/florianck/amber-row/actions/variables", stdout: { variables: [{ name: "BACKUP_AGE_RECIPIENT" }] } },
      ],
    });

    assert.equal(run.stdout, "VERCEL_TOKEN\nPUBLIC_BASE_URL\nAUTOFILL_EVAL_ANTHROPIC_API_KEY\nBACKUP_AGE_RECIPIENT\n");
  });

  test("an environment that does not exist yet has no names", async () => {
    const run = await runWizard("github_names production", {
      replies: [{ command: "gh api repos/florianck/amber-row/environments/production", status: 1, stderr: "HTTP 404" }],
    });

    assert.equal(run.status, 0);
    assert.equal(run.stdout, "");
  });
});

describe("looking up a setting", () => {
  const environment = "gh api repos/florianck/amber-row/environments/production";
  const replies = [
    { command: `${environment}/secrets`, stdout: { secrets: [{ name: "VERCEL_TOKEN" }] } },
    { command: `${environment}/variables`, stdout: { variables: [{ name: "PUBLIC_BASE_URL" }] } },
    listing("PORT", "Auth__BootstrapCode"),
  ];
  const lookUp = (command: string) => runWizard(`set -euo pipefail; if ${command}; then echo set; else echo missing; fi`, { replies });

  for (const [command, answer] of [
    ["github_has production VERCEL_TOKEN", "set"],
    ["github_has production PUBLIC_BASE_URL", "set"],
    ["github_has production VERCEL", "missing"],
    ["vercel_has production PORT", "set"],
    ["vercel_has production Auth__Bootstrap", "missing"],
  ] as const) {
    test(`${command}: ${answer}`, async () => {
      const run = await lookUp(command);

      assert.equal(run.stdout, `${answer}\n`, run.stderr);
    });
  }
});

describe("asking for a secret", () => {
  test("hands the pasted secret to every destination and keeps it off the screen", async () => {
    const run = await runWizard("ask_secret_into 'Paste the token:' 'put_github_secret production VERCEL_TOKEN' 'put_github_secret preview VERCEL_TOKEN'", {
      input: `${secret}\n`,
    });

    assert.equal(run.status, 0);
    assert.deepEqual(
      run.calls.map((call) => [commandLine(call), call.stdin]),
      [
        ["gh secret set VERCEL_TOKEN --env production --repo florianck/amber-row", secret],
        ["gh secret set VERCEL_TOKEN --env preview --repo florianck/amber-row", secret],
      ],
    );
    assert.doesNotMatch(run.stdout + run.stderr, new RegExp(secret));
  });

  test("asks again when nothing was pasted", async () => {
    const run = await runWizard("ask_secret_into 'Paste the token:' 'put_github_secret production VERCEL_TOKEN'", { input: `\n${secret}\n` });

    assert.deepEqual(run.calls.map((call) => call.stdin), [secret]);
  });
});
