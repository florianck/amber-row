import { execFileSync } from "node:child_process";
import { withoutPassword } from "./postgresConnection.ts";
import { maskInGitHubLog } from "./run.ts";

const passedThrough = ["PATH", "HOME", "DOTNET_ROOT"] as const;

// Npgsql takes the password from PGPASSWORD when the connection string has none.
export const migrate = (migrationBundle: string, connectionStringWithPassword: string): number => {
  const { connectionString, password } = withoutPassword(connectionStringWithPassword);
  if (password !== undefined) {
    maskInGitHubLog(password);
  }
  const env: NodeJS.ProcessEnv = Object.fromEntries(
    passedThrough.flatMap((name) => (process.env[name] === undefined ? [] : [[name, process.env[name]]])),
  );
  if (password !== undefined) {
    env["PGPASSWORD"] = password;
  }
  try {
    execFileSync(migrationBundle, ["--connection", connectionString], { stdio: "inherit", env });
    return 0;
  } catch (error: unknown) {
    const status = (error as { status?: number | null }).status;
    console.log(`::error title=Migration failed::The migration bundle ended with exit code ${status ?? "unknown"}.`);
    return status ?? 1;
  }
};
