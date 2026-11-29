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
