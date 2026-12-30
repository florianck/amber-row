import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { apiKey, type FakeNeonState, projectId, startFakeNeon } from "./fakeNeon.ts";

const cli = join(import.meta.dirname, "../src/cli.ts");
const fakes = join(import.meta.dirname, "fakes");

export const headSha = "7770000000020000000000000000000000000000";

export type Deployment = {
  uid: string;
  url: string;
  projectId: string;
  ownerId: string;
  target?: string | null;
  meta: Record<string, string>;
  created: number;
};

export type HostState = {
  deployments?: Deployment[];
  openPullRequests?: number[];
  comments?: { id: number; issue: number; body: string }[];
  deploys?: { url: string; source?: string; prod: boolean; env: string[]; buildEnv: string[]; meta: string[] }[];
  aliases?: Record<string, string>;
};

export const vercelProject = { VERCEL_PROJECT_ID: "prj_amber", VERCEL_ORG_ID: "team_amber" };

const previewSettings = {
  ...vercelProject,
  NEON_API_KEY: apiKey,
  NEON_PROJECT_ID: projectId,
  NEON_DATABASE_NAME: "amberrow",
  NEON_ROLE_NAME: "amberrow_owner",
  PHOTO_STORE_BUCKET: "photos",
  PREVIEW_ALIAS_PREFIX: "amber-row",
  GITHUB_REPOSITORY: "florianck/amber-row",
};

export const migrationBundle = "/runner/temp/migration-bundle/efbundle";
export const migrationRuntime = "preview-migration-runtime";

type CommandRun = { args: string[]; env: Record<string, string> };

export const runPreviewCommand = async (
  args: string[],
  {
    hostState = {},
    neon = {},
    env = {},
    migrationExitCode = 0,
  }: { hostState?: HostState; neon?: Partial<FakeNeonState>; env?: Record<string, string>; migrationExitCode?: number } = {},
) => {
  const directory = mkdtempSync(join(tmpdir(), "preview-"));
  writeFileSync(join(directory, "docker-exit-code"), String(migrationExitCode));
  const calls = join(directory, "calls.log");
  const stateFile = join(directory, "state.json");
  writeFileSync(calls, "");
  writeFileSync(stateFile, JSON.stringify(hostState));
  const fakeNeon = await startFakeNeon(neon);
  try {
    const { status, output } = await new Promise<{ status: number | null; output: string }>((resolve) => {
      const child = spawn(process.execPath, [cli, ...args], {
        env: {
          PATH: `${fakes}${delimiter}${process.env["PATH"] ?? ""}`,
          HOME: directory,
          FAKE_CALLS: calls,
          FAKE_STATE: stateFile,
          NEON_API_URL: fakeNeon.apiUrl,
          ...previewSettings,
          ...env,
        },
      });
      let combined = "";
      child.stdout.on("data", (chunk) => (combined += chunk));
      child.stderr.on("data", (chunk) => (combined += chunk));
      child.on("close", (code) => resolve({ status: code, output: combined }));
    });
    return {
      status,
      output,
      calls: readFileSync(calls, "utf8").split("\n").filter(Boolean),
      dockerRuns: linesOf(join(directory, "docker.jsonl")).map((line) => JSON.parse(line) as CommandRun),
      psqlRuns: linesOf(join(directory, "psql.jsonl")).map((line) => JSON.parse(line) as CommandRun),
      hosts: JSON.parse(readFileSync(stateFile, "utf8")) as HostState,
      neon: fakeNeon.state,
    };
  } finally {
    await fakeNeon.close();
  }
};

const linesOf = (file: string): string[] => {
  try {
    return readFileSync(file, "utf8").split("\n").filter(Boolean);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
};

// Each deploy gets its own checkout: tests run concurrently and the command rewrites build-version in it.
export const deployPreview = async (options?: Parameters<typeof runPreviewCommand>[1]) => {
  const pullRequestSource = mkdtempSync(join(tmpdir(), "pull-request-"));
  const result = await runPreviewCommand(
    [
      "deploy-preview",
      "--pull-request",
      "7",
      "--commit",
      headSha,
      "--source",
      pullRequestSource,
      "--migration-bundle",
      migrationBundle,
      "--migration-runtime",
      migrationRuntime,
    ],
    options,
  );
  return { ...result, pullRequestSource };
};
