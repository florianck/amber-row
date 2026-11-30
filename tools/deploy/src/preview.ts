import { pullRequestCommits, writeComment } from "./github.ts";
import { planPullRequestImagePruning } from "./imagePruning.ts";
import {
  type Branch,
  connectionUri,
  createBranchFromDefault,
  deleteBranch,
  findBranch,
  type NeonProject,
  objectStorageEndpoint,
  storageCredential,
} from "./neon.ts";
import { npgsqlConnectionString } from "./postgresConnection.ts";
import { run } from "./run.ts";
import { deleteImage, deployPreview as deployToVercel, listImages, listRepositories, removeAlias, setAlias } from "./vercel.ts";

export type PreviewSettings = {
  neon: NeonProject;
  database: string;
  role: string;
  photoBucket: string;
  aliasPrefix: string;
  repository: string;
};

export const previewAutofillBudget = 10;

const commentMarker = "<!-- amber-row-preview -->";

const photoCredentialName = "amber-row-preview";

const branchName = (pullRequest: number): string => `preview/pr-${pullRequest}`;

export const previewHost = (aliasPrefix: string, pullRequest: number): string => {
  const label = `${aliasPrefix}-pr-${pullRequest}`;
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u.test(label)) {
    throw new Error(`${label} is not a valid vercel.app subdomain; choose another PREVIEW_ALIAS_PREFIX.`);
  }
  return `${label}.vercel.app`;
};

const mask = (secret: string): void => {
  console.log(`::add-mask::${secret}`);
};

const refuseProduction = (branch: Branch): Branch => {
  if (branch.default) {
    throw new Error(`The Neon branch ${branch.name} (${branch.id}) is the project's default branch, which serves production.`);
  }
  return branch;
};

const pruneImagesOf = (settings: PreviewSettings, pullRequest: number, deployedCommit?: string): void => {
  const pull = { number: pullRequest, commitShas: pullRequestCommits(settings.repository, pullRequest) };
  for (const vcrRepository of listRepositories()) {
    for (const image of planPullRequestImagePruning({ images: listImages(vcrRepository), pullRequest: pull, deployedCommit })) {
      console.log(`Deleting ${vcrRepository} ${image.id} (${image.tags.join(", ")})`);
      deleteImage(vcrRepository, image.id);
    }
  }
};

const migrate = (migrationBundle: string, connectionString: string): void => {
  console.log(run(migrationBundle, ["--connection", connectionString]));
};

export const deployPreview = async (
  settings: PreviewSettings,
  { pullRequest, commit, migrationBundle }: { pullRequest: number; commit: string; migrationBundle: string },
): Promise<void> => {
  const { neon, database, role } = settings;
  const host = previewHost(settings.aliasPrefix, pullRequest);
  const name = branchName(pullRequest);
  const branch = refuseProduction((await findBranch(neon, name)) ?? (await createBranchFromDefault(neon, name)));
  const connectionString = async (pooled: boolean) =>
    npgsqlConnectionString(await connectionUri(neon, branch, { database, role, pooled }));
  const direct = await connectionString(false);
  const pooled = await connectionString(true);
  const storage = await objectStorageEndpoint(neon, branch);
  const photos = await storageCredential(neon, branch, photoCredentialName);
  for (const secret of [direct, pooled, photos.secretKey]) {
    mask(secret);
  }
  console.log(`Migrating the Neon branch ${name} (${branch.id}).`);
  migrate(migrationBundle, direct);
  const deploymentUrl = deployToVercel({
    env: {
      ConnectionStrings__AmberRow: pooled,
      PublicBaseUrl: `https://${host}`,
      Autofill__Budget: String(previewAutofillBudget),
      PhotoStore__ServiceUrl: storage,
      PhotoStore__Bucket: settings.photoBucket,
      PhotoStore__AccessKey: photos.accessKey,
      PhotoStore__SecretKey: photos.secretKey,
      PhotoStore__PublicBaseUrl: `${storage.replace(/\/+$/u, "")}/${settings.photoBucket}`,
      Sentry__Environment: "preview",
    },
    buildEnv: { BUILD_VERSION: commit },
    meta: { commitSha: commit, pullRequest: String(pullRequest) },
  });
  setAlias(deploymentUrl, host);
  console.log(`Pull request #${pullRequest} is previewed at https://${host} (${deploymentUrl}).`);
  pruneImagesOf(settings, pullRequest, commit);
  writeComment(settings.repository, pullRequest, {
    marker: commentMarker,
    onlyIfPresent: false,
    body:
      `**Preview:** https://${host}\n\n` +
      `Commit ${commit.slice(0, 7)} on the Neon branch \`${name}\` with its own photo bucket branch ` +
      `and an Autofill Budget of ${previewAutofillBudget}. Closing the pull request removes it.`,
  });
};

export const removePreview = async (settings: PreviewSettings, { pullRequest }: { pullRequest: number }): Promise<void> => {
  const name = branchName(pullRequest);
  const branch = await findBranch(settings.neon, name);
  if (branch === undefined) {
    console.log(`Pull request #${pullRequest} has no Neon branch ${name}.`);
  } else {
    await deleteBranch(settings.neon, refuseProduction(branch));
    console.log(`Deleted the Neon branch ${name} (${branch.id}) with its photo bucket branch.`);
  }
  pruneImagesOf(settings, pullRequest);
  const host = previewHost(settings.aliasPrefix, pullRequest);
  try {
    removeAlias(host);
  } catch {
    console.log(`::notice title=No preview alias::${host} was not assigned.`);
  }
  writeComment(settings.repository, pullRequest, {
    marker: commentMarker,
    onlyIfPresent: true,
    body: `**Preview removed:** the Neon branch \`${name}\`, its photo bucket branch and the pull request's images are deleted.`,
  });
};
