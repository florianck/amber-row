import { spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { postgresEnvironment, type PostgresEnvironment } from "./postgresConnection.ts";

export const postgresImage = (): string => {
  const compose = parse(readFileSync(new URL("../../../compose.yaml", import.meta.url), "utf8")) as {
    services: { postgres: { image: string } };
  };
  return compose.services.postgres.image;
};

export type Database = { environment: PostgresEnvironment; name: string };

export const databaseFromEnvironment = (): Database => {
  const connectionString = process.env["DATABASE_CONNECTION_STRING"] ?? "";
  if (connectionString === "") {
    throw new Error("Set DATABASE_CONNECTION_STRING to the database's Npgsql connection string or postgresql:// URL.");
  }
  const environment = postgresEnvironment(connectionString);
  const name = environment["PGDATABASE"];
  if (name === undefined) {
    throw new Error("The connection string names no database.");
  }
  return { environment, name };
};

export const postgresTool = (database: Database, tool: string, args: readonly string[], stdin: "pipe" | "ignore"): ChildProcess =>
  spawn(
    "docker",
    [
      "run",
      "--rm",
      ...(stdin === "pipe" ? ["--interactive"] : []),
      "--network",
      "host",
      ...Object.keys(database.environment).flatMap((name) => ["--env", name]),
      postgresImage(),
      tool,
      ...args,
    ],
    { env: { ...process.env, ...database.environment }, stdio: [stdin, "pipe", "inherit"] },
  );

export const finished = (child: ChildProcess, what: string): Promise<void> =>
  new Promise((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (status) => (status === 0 ? resolve() : reject(new Error(`${what} failed with exit code ${status}.`))));
  });

export const query = async (database: Database, sql: string): Promise<string> => {
  const psql = postgresTool(
    database,
    "psql",
    ["--no-psqlrc", "--quiet", "--tuples-only", "--no-align", "--field-separator=\t", "--set=ON_ERROR_STOP=1", `--command=${sql}`],
    "ignore",
  );
  let output = "";
  psql.stdout?.on("data", (chunk) => (output += chunk));
  await finished(psql, "psql");
  return output;
};
