export type Image = { id: string; tags: readonly string[]; createdAt: number };

export type Deployment = { id: string; commitSha?: string | undefined };

export type PullRequest = { number: number; commitShas: readonly string[] };

export type PruningInput = {
  images: readonly Image[];
  production: { current: Deployment; previous?: Deployment | undefined };
  openPullRequests: readonly PullRequest[];
};

export type PruningPlan = { keep: Image[]; remove: Image[]; overLimit: boolean };

export const maxRemainingImages = 40;

const commitTag = (commitSha: string): string => commitSha.slice(0, 12);

const deploymentTags = ({ id, commitSha }: Deployment): string[] =>
  commitSha === undefined ? [id] : [id, commitTag(commitSha)];

const isTaggedWithAny = (image: Image, tags: readonly string[]): boolean => image.tags.some((tag) => tags.includes(tag));

const newest = (images: readonly Image[]): Image[] =>
  images.length === 0 ? [] : [images.reduce((latest, image) => (image.createdAt > latest.createdAt ? image : latest))];

export const planImagePruning = ({ images, production, openPullRequests }: PruningInput): PruningPlan => {
  const productionTags = [production.current, production.previous]
    .filter((deployment) => deployment !== undefined)
    .flatMap(deploymentTags);
  const productionImages = images.filter((image) => isTaggedWithAny(image, productionTags));
  if (!images.some((image) => isTaggedWithAny(image, deploymentTags(production.current)))) {
    throw new Error(
      `Found no image of the current production deployment ${production.current.id}, so its images are not tagged ` +
        "with its commit or deployment id. Nothing was deleted.",
    );
  }
  const pullRequestImages = openPullRequests.flatMap(({ commitShas }) =>
    newest(images.filter((image) => isTaggedWithAny(image, commitShas.map(commitTag)))),
  );
  const keep = images.filter((image) => productionImages.includes(image) || pullRequestImages.includes(image));
  return { keep, remove: images.filter((image) => !keep.includes(image)), overLimit: keep.length > maxRemainingImages };
};

export type PullRequestPruningInput = {
  images: readonly Image[];
  pullRequest: PullRequest;
  deployedCommit?: string | undefined;
};

export const planPullRequestImagePruning = ({ images, pullRequest, deployedCommit }: PullRequestPruningInput): Image[] => {
  const pullRequestImages = images.filter((image) => isTaggedWithAny(image, pullRequest.commitShas.map(commitTag)));
  if (deployedCommit === undefined) {
    return pullRequestImages;
  }
  const deployed = pullRequestImages.filter((image) => isTaggedWithAny(image, [commitTag(deployedCommit)]));
  return deployed.length === 0 ? [] : pullRequestImages.filter((image) => !deployed.includes(image));
};
