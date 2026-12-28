import { cpSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

// renovate: datasource=npm depName=@sentry/cli
const sentryCliVersion = "3.8.2";

export type ReleaseBuild = {
  client: string;
  env: Readonly<Record<string, string | undefined>>;
  run: (command: string, args: readonly string[], buildVersion: string) => void;
};

// Vercel builds without build args, so a deploy writes the commit into build-version instead.
const versionOf = ({ client, env }: ReleaseBuild): string => {
  const given = env["BUILD_VERSION"];
  return given === undefined || given === "" || given === "local"
    ? readFileSync(join(client, "../../build-version"), "utf8").trim()
    : given;
};

export const releaseBuild = (options: ReleaseBuild): void => {
  const { client, env, run } = options;
  const version = versionOf(options);
  const dist = join(client, "dist");
  run("npx", ["vite", "build", "--sourcemap", "hidden"], version);
  run("npx", ["--yes", `@sentry/cli@${sentryCliVersion}`, "sourcemaps", "inject", "dist/assets"], version);
  const sourceMaps = env["SOURCE_MAPS_DIR"];
  if (sourceMaps !== undefined) {
    cpSync(dist, sourceMaps, { recursive: true });
  }
  for (const file of readdirSync(dist, { recursive: true, encoding: "utf8" })) {
    if (file.endsWith(".map")) {
      rmSync(join(dist, file));
    }
  }
};
