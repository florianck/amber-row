import type { Deployment, Image } from "./imagePruning.ts";
import { run } from "./run.ts";

type Page<Key extends string, Item> = Record<Key, Item[]> & { pagination?: { next?: string | null } };

type ListedImage = { id: string; tags?: string[]; createdAt: number | string };

const vercelJson = <Result>(args: readonly string[]): Result => JSON.parse(run("vercel", args)) as Result;

const allPages = <Key extends string, Item>(key: Key, args: readonly string[]): Item[] => {
  const items: Item[] = [];
  let next: string | null | undefined;
  do {
    const page = vercelJson<Page<Key, Item>>([...args, "--json", "--limit", "100", ...(next ? ["--next", next] : [])]);
    items.push(...page[key]);
    next = page.pagination?.next;
  } while (next);
  return items;
};

export const listRepositories = (): string[] =>
  allPages<"repositories", { name: string }>("repositories", ["vcr", "ls"]).map(({ name }) => name);

export const listImages = (repository: string): Image[] =>
  allPages<"images", ListedImage>("images", ["vcr", "image", "ls", repository]).map(({ id, tags, createdAt }) => ({
    id,
    tags: tags ?? [],
    createdAt: typeof createdAt === "number" ? createdAt : Date.parse(createdAt),
  }));

export const deleteImage = (repository: string, imageId: string): void => {
  run("vercel", ["vcr", "image", "delete", repository, imageId, "--yes"]);
};

export const commitShaMeta = "commitSha";

export const findDeployment = (urlOrId: string): Deployment => {
  const { id, meta } = vercelJson<{ id: string; meta?: Record<string, string> }>([
    "api",
    `/v13/deployments/${urlOrId.replace(/^https:\/\//, "")}`,
  ]);
  return { id, commitSha: meta?.[commitShaMeta] };
};

export const deployPreview = ({
  source,
  env,
  buildEnv,
  meta,
}: {
  source: string;
  env: Readonly<Record<string, string>>;
  buildEnv: Readonly<Record<string, string>>;
  meta: Readonly<Record<string, string>>;
}): string => {
  const pairs = (flag: string, values: Readonly<Record<string, string>>) =>
    Object.entries(values).flatMap(([name, value]) => [flag, `${name}=${value}`]);
  const namesReadFromTheEnvironment = Object.keys(env).flatMap((name) => ["--env", name]);
  return run(
    "vercel",
    ["deploy", source, "--yes", ...namesReadFromTheEnvironment, ...pairs("--build-env", buildEnv), ...pairs("--meta", meta)],
    { env: { ...process.env, ...env } },
  ).trim();
};

export const setAlias = (deploymentUrl: string, alias: string): void => {
  run("vercel", ["alias", "set", deploymentUrl, alias]);
};

export const removeAlias = (alias: string): void => {
  run("vercel", ["alias", "rm", alias, "--confirm-name", alias]);
};
