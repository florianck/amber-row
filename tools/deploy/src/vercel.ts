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

export type VercelProject = { orgId: string; projectId: string };

export type PreviewDeployment = { uid: string; url: string; created: number; pullRequest: number | undefined };

type ListedDeployment = {
  uid: string;
  url: string;
  created: number;
  projectId: string;
  ownerId: string;
  target?: string | null;
  meta?: Readonly<Record<string, string>>;
};

type DeploymentPage = { deployments: ListedDeployment[]; pagination: { next: number | null } };

const api = (endpoint: string, ...options: string[]): string =>
  run("vercel", ["api", endpoint, ...options, "--raw"], { stdio: ["ignore", "pipe", "pipe"] });

const listedDeployments = ({ orgId, projectId }: VercelProject): ListedDeployment[] => {
  const query = new URLSearchParams({ projectId, teamId: orgId, limit: "100" });
  const deployments: ListedDeployment[] = [];
  for (;;) {
    const page = JSON.parse(api(`/v6/deployments?${query}`)) as DeploymentPage;
    deployments.push(...page.deployments);
    if (page.pagination.next === null) {
      return deployments;
    }
    query.set("until", String(page.pagination.next));
  }
};

const pullRequestOf = ({ meta }: ListedDeployment): number | undefined => {
  const value = meta?.["pullRequest"] ?? "";
  return /^[1-9]\d*$/u.test(value) ? Number(value) : undefined;
};

// The API gives a preview no target; production and custom environments name theirs.
export const listPreviewDeployments = (project: VercelProject): PreviewDeployment[] =>
  listedDeployments(project)
    .filter(
      ({ projectId, ownerId, target }) =>
        projectId === project.projectId && ownerId === project.orgId && (target === null || target === undefined),
    )
    .map((listed) => ({ uid: listed.uid, url: listed.url, created: listed.created, pullRequest: pullRequestOf(listed) }));

export const deleteDeployment = ({ orgId }: VercelProject, { uid }: PreviewDeployment): void => {
  try {
    api(`/v13/deployments/${uid}?${new URLSearchParams({ teamId: orgId })}`, "-X", "DELETE", "--dangerously-skip-permissions");
  } catch (error) {
    const stderr = String((error as { stderr?: unknown }).stderr ?? "");
    if (!/\(404\)\s*$/u.test(stderr)) {
      throw new Error(stderr.trim() || String(error));
    }
  }
};
