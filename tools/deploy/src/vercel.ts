import { run } from "./run.ts";

export const deployPreview = ({
  source,
  env,
  meta,
}: {
  source: string;
  env: Readonly<Record<string, string>>;
  meta: Readonly<Record<string, string>>;
}): string => {
  const pairs = (flag: string, values: Readonly<Record<string, string>>) =>
    Object.entries(values).flatMap(([name, value]) => [flag, `${name}=${value}`]);
  const namesReadFromTheEnvironment = Object.keys(env).flatMap((name) => ["--env", name]);
  return run(
    "vercel",
    ["deploy", source, "--yes", ...namesReadFromTheEnvironment, ...pairs("--meta", meta)],
    { env: { ...process.env, ...env } },
  ).trim();
};

export const setAlias = (deploymentUrl: string, alias: string): void => {
  run("vercel", ["alias", "set", deploymentUrl, alias]);
};

export const removeAlias = (alias: string): void => {
  run("vercel", ["alias", "rm", alias, "--confirm-name", alias]);
};
