import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";

const cli = join(import.meta.dirname, "../src/cli.ts");
const bundle = join(import.meta.dirname, "fakes/efbundle");

const password = 'pa;ss"word';
const productionConnection = 'Host=ep-x.eu-central-1.aws.neon.tech;Database=amberrow;Username=neondb_owner;Password="pa;ss""word";SSL Mode=Require';

type BundleRun = { args: string[]; env: Record<string, string> };

const migrate = async ({ env = {}, exitCode = 0 }: { env?: Record<string, string>; exitCode?: number } = {}) => {
  const home = mkdtempSync(join(tmpdir(), "migrate-"));
  writeFileSync(join(home, "efbundle-exit-code"), String(exitCode));
  const { status, output } = await new Promise<{ status: number | null; output: string }>((resolve) => {
    const child = spawn(process.execPath, [cli, "migrate", "--migration-bundle", bundle], {
      env: {
        PATH: process.env["PATH"] ?? "",
        HOME: home,
        NEON_DIRECT_CONNECTION_STRING: productionConnection,
        VERCEL_TOKEN: "vercel-token",
        ...env,
      },
    });
    let combined = "";
    child.stdout.on("data", (chunk) => (combined += chunk));
    child.stderr.on("data", (chunk) => (combined += chunk));
    child.on("close", (code) => resolve({ status: code, output: combined }));
  });
  let runs: BundleRun[] = [];
  try {
    runs = readFileSync(join(home, "efbundle.jsonl"), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as BundleRun);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }
  return { status, output, runs };
};

describe("migrate command", { concurrency: true }, () => {
  test("hands the migration bundle the connection string without its password", async () => {
    const { status, output, runs } = await migrate();

    assert.equal(status, 0, output);
    assert.deepEqual(
      runs.map(({ args }) => args),
      [["--connection", "Host=ep-x.eu-central-1.aws.neon.tech;Database=amberrow;Username=neondb_owner;SSL Mode=Require"]],
    );
    assert.match(output, /Done\./u);
  });

  test("gives the bundle the password in PGPASSWORD and nothing of the job's environment", async () => {
    const { runs } = await migrate({ env: { DOTNET_ROOT: "/usr/share/dotnet" } });

    assert.deepEqual(Object.keys(runs[0]?.env ?? {}).sort(), ["DOTNET_ROOT", "HOME", "PATH", "PGPASSWORD"]);
    assert.equal(runs[0]?.env["PGPASSWORD"], password);
    assert.ok(!runs.some(({ args }) => args.join(" ").includes("pa;ss")));
  });

  for (const exitCode of [0, 1]) {
    test(`masks the password in the GitHub log and prints it nowhere else (migration exit code ${exitCode})`, async () => {
      const { status, output } = await migrate({ exitCode });

      assert.equal(status, exitCode);
      const lines = output.split("\n");
      assert.ok(lines.includes(`::add-mask::${password}`), output);
      assert.deepEqual(
        lines.filter((line) => line.includes("pa;ss") && line !== `::add-mask::${password}`),
        [],
      );
    });
  }

  test("refuses to run without the production connection string", async () => {
    const { status, output, runs } = await migrate({ env: { NEON_DIRECT_CONNECTION_STRING: "" } });

    assert.equal(status, 1);
    assert.match(output, /NEON_DIRECT_CONNECTION_STRING/u);
    assert.deepEqual(runs, []);
  });
});
