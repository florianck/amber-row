import { setTimeout as delay } from "node:timers/promises";

export type NeonProject = { apiUrl: string; apiKey: string; projectId: string; pollDelayMs: number };

export type Branch = { id: string; name: string; default: boolean };

export type StorageCredential = { accessKey: string; secretKey: string };

type CredentialMeta = { token_id: string; name?: string; branch_id?: string; revoked_at?: string; expires_at?: string };

type Operation = { id: string; status: string };

export const neonApiUrl = "https://console.neon.tech/api/v2";

const pollAttempts = 240;

const request = async <Result>(project: NeonProject, method: string, path: string, body?: unknown): Promise<Result> => {
  const response = await fetch(`${project.apiUrl}/projects/${project.projectId}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${project.apiKey}`,
      accept: "application/json",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    throw new Error(`Neon answered ${method} ${path} with ${response.status}: ${await response.text()}`);
  }
  return (await response.json()) as Result;
};

export const findBranch = async (project: NeonProject, name: string): Promise<Branch | undefined> => {
  const branches: Branch[] = [];
  let cursor: string | undefined;
  do {
    const page = await request<{ branches: Branch[]; pagination?: { next?: string } }>(
      project,
      "GET",
      `/branches?search=${encodeURIComponent(name)}&limit=100${cursor === undefined ? "" : `&cursor=${encodeURIComponent(cursor)}`}`,
    );
    branches.push(...page.branches);
    cursor = page.pagination?.next;
  } while (cursor !== undefined && cursor !== "");
  return branches.find((branch) => branch.name === name);
};

const waitFor = async (project: NeonProject, operations: readonly Operation[]): Promise<void> => {
  for (const { id } of operations) {
    for (let attempt = 1; ; attempt++) {
      const { operation } = await request<{ operation: Operation }>(project, "GET", `/operations/${id}`);
      if (operation.status === "finished" || operation.status === "skipped") {
        break;
      }
      if (!["scheduling", "running"].includes(operation.status) || attempt === pollAttempts) {
        throw new Error(`Neon operation ${id} ended as ${operation.status}.`);
      }
      await delay(project.pollDelayMs);
    }
  }
};

export const createBranchFromDefault = async (project: NeonProject, name: string): Promise<Branch> => {
  const { branch, operations } = await request<{ branch: Branch; operations: Operation[] }>(project, "POST", "/branches", {
    branch: { name },
    endpoints: [{ type: "read_write" }],
  });
  await waitFor(project, operations);
  return branch;
};

export const deleteBranch = async (project: NeonProject, branch: Branch): Promise<void> => {
  const { operations } = await request<{ operations?: Operation[] }>(project, "DELETE", `/branches/${branch.id}`);
  await waitFor(project, operations ?? []);
};

export const resetRolePassword = async (project: NeonProject, branch: Branch, role: string): Promise<string> => {
  const { role: reset, operations } = await request<{ role: { password: string }; operations: Operation[] }>(
    project,
    "POST",
    `/branches/${branch.id}/roles/${encodeURIComponent(role)}/reset_password`,
  );
  await waitFor(project, operations);
  return reset.password;
};

export const connectionUri = async (
  project: NeonProject,
  branch: Branch,
  { database, role, pooled }: { database: string; role: string; pooled: boolean },
): Promise<string> => {
  const query = new URLSearchParams({ branch_id: branch.id, database_name: database, role_name: role, pooled: String(pooled) });
  return (await request<{ uri: string }>(project, "GET", `/connection_uri?${query}`)).uri;
};

export const objectStorageEndpoint = async (project: NeonProject, branch: Branch): Promise<string> =>
  (await request<{ s3_endpoint: string }>(project, "GET", `/branches/${branch.id}/storage`)).s3_endpoint;

export const storageCredential = async (project: NeonProject, branch: Branch, name: string): Promise<StorageCredential> => {
  const { credentials } = await request<{ credentials: CredentialMeta[] }>(project, "GET", `/branches/${branch.id}/credentials`);
  const existing = credentials.find(
    (credential) =>
      credential.name === name &&
      credential.branch_id === branch.id &&
      credential.revoked_at === undefined &&
      credential.expires_at === undefined,
  );
  if (existing !== undefined) {
    const { s3_secret_access_key } = await request<{ s3_secret_access_key: string }>(
      project,
      "POST",
      `/branches/${branch.id}/credentials/${existing.token_id}/reveal`,
    );
    return { accessKey: existing.token_id, secretKey: s3_secret_access_key };
  }
  const issued = await request<{ token_id: string; branch_id: string; s3_secret_access_key: string }>(
    project,
    "POST",
    `/branches/${branch.id}/credentials`,
    { name, scopes: ["storage:read", "storage:write"], principal_type: "user" },
  );
  if (issued.branch_id !== branch.id) {
    throw new Error(`Neon issued the photo credential on branch ${issued.branch_id}, not on ${branch.id}.`);
  }
  return { accessKey: issued.token_id, secretKey: issued.s3_secret_access_key };
};
