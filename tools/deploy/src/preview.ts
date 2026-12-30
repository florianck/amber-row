import { writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { writeComment } from "./github.ts";
import {
  type Branch,
  connectionUri,
  createBranchFromDefault,
  deleteBranch,
  findBranch,
  type NeonProject,
  objectStorageEndpoint,
  resetRolePassword,
  storageCredential,
} from "./neon.ts";
import { npgsqlConnectionString } from "./postgresConnection.ts";
import { maskInGitHubLog, run } from "./run.ts";
import { deployPreview as deployToVercel, removeAlias, setAlias } from "./vercel.ts";

export type PreviewSettings = {
  neon: NeonProject;
  database: string;
  role: string;
  photoBucket: string;
  aliasPrefix: string;
  repository: string;
};

export type PreviewSource = { pullRequest: number; commit: string; checkout: string; migrationBundle: string; migrationRuntime: string };

export const previewAutofillBudget = 10;
export const previewTastingBudget = 10;

const commentMarker = "<!-- amber-row-preview -->";

const photoCredentialName = "amber-row-preview";

export const previewBranchName = (pullRequest: number): string => `preview/pr-${pullRequest}`;

const previewLabel = (aliasPrefix: string, pullRequest: number | "*"): string => `${aliasPrefix}-pr-${pullRequest}`;

export const previewOrigins = (aliasPrefix: string): string => `https://${previewLabel(aliasPrefix, "*")}.vercel.app`;

export const previewHost = (aliasPrefix: string, pullRequest: number): string => {
  const label = previewLabel(aliasPrefix, pullRequest);
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(label)) {
    throw new Error(`${label} is not a valid vercel.app subdomain; choose another PREVIEW_ALIAS_PREFIX.`);
  }
  return `${label}.vercel.app`;
};

const refuseProduction = (branch: Branch): Branch => {
  if (branch.default) {
    throw new Error(`The Neon branch ${branch.name} (${branch.id}) is the project's default branch, which serves production.`);
  }
  return branch;
};

const withPassword = (uri: string, password: string): string => {
  const url = new URL(uri);
  url.password = encodeURIComponent(password);
  return url.href;
};

// Npgsql takes the password from PGPASSWORD when the connection string has none.
const migrate = ({ migrationBundle, migrationRuntime }: PreviewSource, connectionStringWithoutPassword: string, password: string): void => {
  const output = run(
    "docker",
    [
      "run",
      "--rm",
      "--env",
      "PGPASSWORD",
      "--volume",
      `${dirname(migrationBundle)}:/migration:ro`,
      migrationRuntime,
      `/migration/${basename(migrationBundle)}`,
      "--connection",
      connectionStringWithoutPassword,
    ],
    { env: { PATH: process.env["PATH"], HOME: process.env["HOME"], PGPASSWORD: password } },
  );
  console.log(output);
};

// The branch copies production's counters, which can already exceed a preview's Budgets.
// It is copied before its migration, so production may not have the tasting tables yet.
const resetUsage = (uriWithoutPassword: string, password: string): void => {
  run(
    "psql",
    [
      "--no-psqlrc",
      "--quiet",
      "--set=ON_ERROR_STOP=1",
      `--dbname=${uriWithoutPassword}`,
      "--command=TRUNCATE autofill_budgets, autofill_allowances",
      "--command=DO $$ BEGIN IF to_regclass('tasting_budgets') IS NOT NULL THEN TRUNCATE tasting_budgets, tasting_allowances; END IF; END $$",
    ],
    { env: { PATH: process.env["PATH"], HOME: process.env["HOME"], PGPASSWORD: password } },
  );
};

export const deployPreview = async (settings: PreviewSettings, source: PreviewSource): Promise<void> => {
  const { neon, database, role } = settings;
  const { pullRequest, commit } = source;
  const host = previewHost(settings.aliasPrefix, pullRequest);
  const name = previewBranchName(pullRequest);
  const existing = await findBranch(neon, name);
  const branch = refuseProduction(existing ?? (await createBranchFromDefault(neon, name)));
  const password = await resetRolePassword(neon, branch, role);
  maskInGitHubLog(password);
  const connectionUriOf = async (pooled: boolean) => withPassword(await connectionUri(neon, branch, { database, role, pooled }), password);
  const direct = await connectionUriOf(false);
  const pooled = npgsqlConnectionString(await connectionUriOf(true));
  const storage = await objectStorageEndpoint(neon, branch);
  const photos = await storageCredential(neon, branch, photoCredentialName);
  maskInGitHubLog(photos.secretKey);
  if (existing === undefined) {
    resetUsage(withPassword(direct, ""), password);
  }
  console.log(`Migrating the Neon branch ${name} (${branch.id}).`);
  migrate(source, npgsqlConnectionString(withPassword(direct, "")), password);
  // Vercel builds the image without build args, so the Dockerfile reads the version from this file.
  writeFileSync(join(source.checkout, "build-version"), `${commit}\n`);
  const deploymentUrl = deployToVercel({
    source: source.checkout,
    env: {
      ConnectionStrings__AmberRow: pooled,
      PublicBaseUrl: `https://${host}`,
      Autofill__Budget: String(previewAutofillBudget),
      Tastings__Budget: String(previewTastingBudget),
      PhotoStore__ServiceUrl: storage,
      PhotoStore__Bucket: settings.photoBucket,
      PhotoStore__AccessKey: photos.accessKey,
      PhotoStore__SecretKey: photos.secretKey,
      PhotoStore__PublicBaseUrl: `${storage.replace(/\/+$/u, "")}/${settings.photoBucket}`,
      Sentry__Environment: "preview",
    },
    meta: { commitSha: commit, pullRequest: String(pullRequest) },
  });
  setAlias(deploymentUrl, host);
  console.log(`Pull request #${pullRequest} is previewed at https://${host} (${deploymentUrl}).`);
  writeComment(settings.repository, pullRequest, {
    marker: commentMarker,
    onlyIfPresent: false,
    body:
      `**Preview:** https://${host}\n\n` +
      `Commit ${commit.slice(0, 7)} on the Neon branch \`${name}\` with its own photo bucket branch, ` +
      `an Autofill Budget of ${previewAutofillBudget} and a Tasting Budget of ${previewTastingBudget}. Closing the pull request removes it.`,
  });
};

export const removePreview = async (settings: PreviewSettings, { pullRequest }: { pullRequest: number }): Promise<void> => {
  const name = previewBranchName(pullRequest);
  const branch = await findBranch(settings.neon, name);
  if (branch === undefined) {
    console.log(`Pull request #${pullRequest} has no Neon branch ${name}.`);
  } else {
    await deleteBranch(settings.neon, refuseProduction(branch));
    console.log(`Deleted the Neon branch ${name} (${branch.id}) with its photo bucket branch.`);
  }
  const host = previewHost(settings.aliasPrefix, pullRequest);
  try {
    removeAlias(host);
  } catch {
    console.log(`::notice title=No preview alias::${host} was not assigned.`);
  }
  writeComment(settings.repository, pullRequest, {
    marker: commentMarker,
    onlyIfPresent: true,
    body: `**Preview removed:** the Neon branch \`${name}\` and its photo bucket branch are deleted.`,
  });
};
