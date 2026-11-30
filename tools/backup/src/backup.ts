import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { finished, postgresTool, query, type Database } from "./postgresTools.ts";

export const backupArtifact = "database-backup";

export const dump = async (database: Database, recipient: string, output: string): Promise<void> => {
  const pgDump = postgresTool(database, "pg_dump", ["--format=custom"], "ignore");
  const age = spawn("age", ["--encrypt", "--recipient", recipient, "--output", output], { stdio: ["pipe", "inherit", "inherit"] });
  pgDump.stdout?.pipe(age.stdin);
  try {
    await Promise.all([finished(pgDump, "pg_dump"), finished(age, "age")]);
  } catch (error) {
    rmSync(output, { force: true });
    throw error;
  }
};

const userTables = "FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')";

export const rowCounts = (database: Database): Promise<string> =>
  query(
    database,
    `SELECT format('%I.%I', schemaname, tablename),
       (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', schemaname, tablename), false, true, '')))[1]
     ${userTables} ORDER BY 1`,
  );

export const restore = async (database: Database, input: string, identity: string): Promise<void> => {
  if ((await query(database, `SELECT count(*) ${userTables}`)).trim() !== "0") {
    throw new Error(`The database ${database.name} is not empty. Restore only into a fresh database.`);
  }
  const age = spawn("age", ["--decrypt", "--identity", identity, input], { stdio: ["ignore", "pipe", "inherit"] });
  const pgRestore = postgresTool(
    database,
    "pg_restore",
    ["--no-owner", "--no-privileges", "--exit-on-error", "--single-transaction", `--dbname=${database.name}`],
    "pipe",
  );
  if (pgRestore.stdin !== null) {
    age.stdout.pipe(pgRestore.stdin);
  }
  await Promise.all([finished(age, "age"), finished(pgRestore, "pg_restore")]);
};

export const downloadBackup = async (repository: string | undefined, run: string): Promise<string> => {
  const directory = mkdtempSync(join(tmpdir(), "amber-row-backup-"));
  const repositoryOfTheClone = repository === undefined || repository === "" ? [] : ["--repo", repository];
  await finished(
    spawn("gh", ["run", "download", run, ...repositoryOfTheClone, "--name", backupArtifact, "--dir", directory], { stdio: "inherit" }),
    "gh run download",
  );
  const [file, ...others] = readdirSync(directory).filter((name) => name.endsWith(".dump.age"));
  if (file === undefined || others.length > 0) {
    throw new Error(`Expected one .dump.age file in the ${backupArtifact} artifact of run ${run}.`);
  }
  return join(directory, file);
};
