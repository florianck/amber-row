import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { chmodSync, copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { postgresImage } from "../src/postgresTools.ts";

const cli = join(import.meta.dirname, "../src/cli.ts");
const workDirectory = mkdtempSync(join(tmpdir(), "backup-"));
const container = `amber-row-backup-test-${randomUUID().slice(0, 8)}`;
const password = "rehearsal-secret";
let port = "";

const migrationBundle = (): string => {
  const bundle = process.env["MIGRATION_BUNDLE"];
  if (bundle === undefined || bundle === "") {
    throw new Error("Set MIGRATION_BUNDLE to the EF Core migration bundle (dotnet ef migrations bundle) to run these tests.");
  }
  return bundle;
};

const connectionTo = (database: string): string =>
  `Host=localhost;Port=${port};Database=${database};Username=amberrow;Password=${password};GSS Encryption Mode=Disable`;

const sql = (database: string, statement: string): string =>
  execFileSync(
    "docker",
    ["exec", container, "psql", "-X", "-v", "ON_ERROR_STOP=1", "-At", "-U", "amberrow", "-d", database, "-c", statement],
    {
      encoding: "utf8",
    },
  );

const runCli = (args: string[], env: Record<string, string>) =>
  new Promise<{ status: number | null; output: string }>((resolve) => {
    const child = spawn(process.execPath, [cli, ...args], { env: { PATH: process.env["PATH"] ?? "", ...env } });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("close", (status) => resolve({ status, output }));
  });

const rowCounts = async (database: string): Promise<string> => {
  const { status, output } = await runCli(["row-counts"], { DATABASE_CONNECTION_STRING: connectionTo(database) });
  assert.equal(status, 0, output);
  return output;
};

const freshDatabase = (): string => {
  const name = `restored_${randomUUID().slice(0, 8)}`;
  sql("postgres", `CREATE DATABASE ${name}`);
  return name;
};

const keyFile = join(workDirectory, "operator.key");
let recipient = "";
let dump = "";

const aGhThatDownloadsTheDump = () => {
  const fakes = mkdtempSync(join(tmpdir(), "backup-fakes-"));
  const calls = join(fakes, "calls");
  writeFileSync(
    join(fakes, "gh"),
    `#!/bin/sh\necho "$@" >> "${calls}"\nwhile [ "$1" != "--dir" ]; do shift; done\ncp "${dump}" "$2/amber-row-2026-11-30T02-00-00Z.dump.age"\n`,
  );
  chmodSync(join(fakes, "gh"), 0o755);
  return { fakes, calls };
};

before(async () => {
  execFileSync("docker", [
    "run",
    "--detach",
    "--rm",
    "--name",
    container,
    "--env",
    "POSTGRES_USER=amberrow",
    "--env",
    `POSTGRES_PASSWORD=${password}`,
    "--env",
    "POSTGRES_DB=amberrow",
    "--publish",
    "127.0.0.1::5432",
    postgresImage(),
  ]);
  port = execFileSync("docker", ["port", container, "5432/tcp"], { encoding: "utf8" }).trim().split(":").at(-1) ?? "";
  for (let attempt = 0; ; attempt++) {
    try {
      sql("amberrow", "SELECT 1");
      break;
    } catch (error) {
      if (attempt === 60) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  execFileSync(migrationBundle(), ["--connection", connectionTo("amberrow")], { stdio: "ignore" });
  sql(
    "amberrow",
    `CREATE TABLE rehearsal_cabinets (id serial PRIMARY KEY, name text NOT NULL);
     CREATE TABLE rehearsal_bottles (id bigserial PRIMARY KEY, cabinet int NOT NULL REFERENCES rehearsal_cabinets, label jsonb, photo bytea);
     INSERT INTO rehearsal_cabinets (name) SELECT 'Readable cabinet ' || n FROM generate_series(1, 7) n;
     INSERT INTO rehearsal_bottles (cabinet, label, photo)
       SELECT 1 + n % 7, jsonb_build_object('n', n), decode(md5(n::text), 'hex') FROM generate_series(1, 250) n;`,
  );
  execFileSync("age-keygen", ["-o", keyFile], { stdio: "ignore" });
  recipient = execFileSync("age-keygen", ["-y", keyFile], { encoding: "utf8" }).trim();

  dump = join(workDirectory, "amber-row.dump.age");
  const { status, output } = await runCli(["dump", "--output", dump], {
    DATABASE_CONNECTION_STRING: connectionTo("amberrow"),
    BACKUP_AGE_RECIPIENT: recipient,
  });
  assert.equal(status, 0, output);
});

after(() => {
  execFileSync("docker", ["rm", "--force", container], { stdio: "ignore" });
});

describe("the nightly backup", () => {
  test("is encrypted to the Operator's public key", () => {
    const content = readFileSync(dump);

    assert.ok(content.subarray(0, 21).toString("latin1").startsWith("age-encryption.org/v1"));
    assert.equal(content.includes("Readable cabinet"), false);
  });

  test("restores into a fresh database with the same row count in every table", async () => {
    const restored = freshDatabase();

    const { status, output } = await runCli(["restore", "--input", dump, "--identity", keyFile], {
      DATABASE_CONNECTION_STRING: connectionTo(restored),
    });

    assert.equal(status, 0, output);
    const original = await rowCounts("amberrow");
    assert.match(original, /^public\.rehearsal_bottles\t250$/mu);
    assert.match(original, /^public\."__EFMigrationsHistory"\t[1-9]\d*$/mu);
    assert.equal(await rowCounts(restored), original);
  });

  test("restores the backup of a workflow run, which it downloads", async () => {
    const restored = freshDatabase();
    const { fakes, calls } = aGhThatDownloadsTheDump();

    const { status, output } = await runCli(["restore", "--run", "4711", "--identity", keyFile], {
      DATABASE_CONNECTION_STRING: connectionTo(restored),
      GITHUB_REPOSITORY: "someone/amber-row-fork",
      PATH: `${fakes}:${process.env["PATH"] ?? ""}`,
    });

    assert.equal(status, 0, output);
    assert.match(readFileSync(calls, "utf8"), /^run download 4711 --repo someone\/amber-row-fork --name database-backup --dir /mu);
    assert.equal(await rowCounts(restored), await rowCounts("amberrow"));
  });

  test("outside GitHub Actions it downloads from the repository of the clone it runs in", async () => {
    const restored = freshDatabase();
    const { fakes, calls } = aGhThatDownloadsTheDump();

    const { status, output } = await runCli(["restore", "--run", "4711", "--identity", keyFile], {
      DATABASE_CONNECTION_STRING: connectionTo(restored),
      PATH: `${fakes}:${process.env["PATH"] ?? ""}`,
    });

    assert.equal(status, 0, output);
    assert.match(readFileSync(calls, "utf8"), /^run download 4711 --name database-backup --dir /mu);
    assert.equal(await rowCounts(restored), await rowCounts("amberrow"));
  });

  test("never restores into a database that already has tables", async () => {
    const copy = join(workDirectory, "copy.dump.age");
    copyFileSync(dump, copy);

    const { status, output } = await runCli(["restore", "--input", copy, "--identity", keyFile], {
      DATABASE_CONNECTION_STRING: connectionTo("amberrow"),
    });

    assert.equal(status, 1);
    assert.match(output, /not empty/u);
  });
});
