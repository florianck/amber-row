import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export type FakeBranch = { id: string; name: string; default: boolean };

export type FakeCredential = { token_id: string; name?: string; branch_id: string; secret: string; revoked_at?: string };

export type FakeNeonState = {
  branches: FakeBranch[];
  credentials: FakeCredential[];
  passwords: Record<string, string>;
  runningOperationPolls: number;
  requests: string[];
};

export const projectId = "shiny-wind-028834";
export const apiKey = "neon-api-key";
export const productionPassword = "pa;ss";

const productionBranch: FakeBranch = { id: "br-production", name: "production", default: true };

const readBody = async (request: IncomingMessage): Promise<Record<string, unknown>> => {
  let body = "";
  for await (const chunk of request) {
    body += String(chunk);
  }
  return body === "" ? {} : (JSON.parse(body) as Record<string, unknown>);
};

const host = (branchId: string, pooled: boolean) => `ep-${branchId}${pooled ? "-pooler" : ""}.eu-central-1.aws.neon.tech`;

export const startFakeNeon = async (initial: Partial<FakeNeonState> = {}) => {
  const state: FakeNeonState = {
    branches: [productionBranch],
    credentials: [],
    passwords: {},
    runningOperationPolls: 0,
    requests: [],
    ...initial,
  };
  const passwordOf = (branchId: string): string => state.passwords[branchId] ?? productionPassword;
  const answer = (response: ServerResponse, status: number, body: unknown) =>
    response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));

  const handle = async (request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? "/", "http://neon");
    const route = `${request.method} ${url.pathname}`;
    state.requests.push(url.pathname.endsWith("/connection_uri") ? `${route}?branch_id=${url.searchParams.get("branch_id")}` : route);
    if (request.headers.authorization !== `Bearer ${apiKey}`) {
      return answer(response, 401, { code: "", message: "authorization failed" });
    }
    const base = `/projects/${projectId}`;
    const branchPath = new RegExp(`^${base}/branches/([^/]+)(/.*)?$`, "u").exec(url.pathname);
    const branch = state.branches.find(({ id }) => id === branchPath?.[1]);

    if (route === `GET ${base}/branches`) {
      return answer(response, 200, { branches: state.branches, pagination: {} });
    }
    if (route === `POST ${base}/branches`) {
      const { branch: options, endpoints } = (await readBody(request)) as {
        branch?: { name?: string; parent_id?: string };
        endpoints?: { type: string }[];
      };
      if (options?.parent_id !== undefined || endpoints?.[0]?.type !== "read_write") {
        return answer(response, 400, { code: "", message: "expected a read_write endpoint on a branch of the default branch" });
      }
      const created = { id: `br-${state.branches.length}`, name: options?.name ?? "", default: false };
      state.branches.push(created);
      return answer(response, 201, { branch: created, endpoints: [], operations: [{ id: "op-create", status: "running" }] });
    }
    if (route === `GET ${base}/operations/op-create`) {
      const status = state.runningOperationPolls > 0 ? "running" : "finished";
      state.runningOperationPolls -= 1;
      return answer(response, 200, { operation: { id: "op-create", status } });
    }
    if (route === `GET ${base}/operations/op-reset`) {
      return answer(response, 200, { operation: { id: "op-reset", status: "finished" } });
    }
    if (route === `GET ${base}/connection_uri`) {
      const branchId = url.searchParams.get("branch_id") ?? "";
      const pooled = url.searchParams.get("pooled") === "true";
      const [database, role] = [url.searchParams.get("database_name"), url.searchParams.get("role_name")];
      return answer(response, 200, {
        uri: `postgresql://${role}:${encodeURIComponent(passwordOf(branchId))}@${host(branchId, pooled)}/${database}?sslmode=require&channel_binding=require`,
      });
    }
    if (branch === undefined) {
      return answer(response, 404, { code: "", message: "branch not found" });
    }
    const rest = branchPath?.[2] ?? "";
    if (request.method === "DELETE" && rest === "") {
      state.branches = state.branches.filter(({ id }) => id !== branch.id);
      state.credentials = state.credentials.filter(({ branch_id }) => branch_id !== branch.id);
      return answer(response, 200, { branch, operations: [] });
    }
    const reset = /^\/roles\/([^/]+)\/reset_password$/u.exec(rest);
    if (request.method === "POST" && reset !== null) {
      const password = `np;${branch.id}-${state.requests.length}`;
      state.passwords[branch.id] = password;
      return answer(response, 200, {
        role: { branch_id: branch.id, name: decodeURIComponent(reset[1] ?? ""), password },
        operations: [{ id: "op-reset", status: "running" }],
      });
    }
    if (request.method === "GET" && rest === "/storage") {
      return answer(response, 200, {
        enabled: true,
        s3_endpoint: `https://${branch.id}.storage.neon.test`,
        region: "eu-central-1",
        force_path_style: true,
      });
    }
    if (request.method === "GET" && rest === "/credentials") {
      return answer(response, 200, {
        credentials: state.credentials.map(({ secret: _secret, ...meta }) => meta),
      });
    }
    if (request.method === "POST" && rest === "/credentials") {
      const { name, scopes } = (await readBody(request)) as { name?: string; scopes?: string[] };
      const credential = {
        token_id: `nak_${state.credentials.length + 1}`,
        branch_id: branch.id,
        secret: `nsk_${state.credentials.length + 1}`,
        ...(name === undefined ? {} : { name }),
      };
      state.credentials.push(credential);
      return answer(response, 201, { ...credential, scopes, api_token: "token", s3_secret_access_key: credential.secret });
    }
    const reveal = /^\/credentials\/([^/]+)\/reveal$/u.exec(rest);
    const revealed = state.credentials.find(({ token_id }) => token_id === reveal?.[1]);
    if (request.method === "POST" && revealed !== undefined) {
      return answer(response, 200, { token_id: revealed.token_id, api_token: "token", s3_secret_access_key: revealed.secret });
    }
    return answer(response, 404, { code: "", message: `no fake for ${route}` });
  };

  const server = createServer((request, response) => {
    handle(request, response).catch((error: unknown) => answer(response, 500, { message: String(error) }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    state,
    apiUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
};
