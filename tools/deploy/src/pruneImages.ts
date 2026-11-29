import { listOpenPullRequests } from "./github.ts";
import { maxRemainingImages, planImagePruning } from "./imagePruning.ts";
import { deleteImage, findDeployment, listImages, listRepositories } from "./vercel.ts";

export type PruneImagesOptions = { current: string; previous?: string | undefined; dryRun: boolean; repository: string };

export const pruneImages = ({ current, previous, dryRun, repository }: PruneImagesOptions): boolean => {
  const production = {
    current: findDeployment(current),
    previous: previous === undefined ? undefined : findDeployment(previous),
  };
  const openPullRequests = listOpenPullRequests(repository);
  let withinLimit = true;
  for (const vcrRepository of listRepositories()) {
    const plan = planImagePruning({ images: listImages(vcrRepository), production, openPullRequests });
    for (const image of plan.remove) {
      console.log(`${dryRun ? "Would delete" : "Deleting"} ${vcrRepository} ${image.id} (${image.tags.join(", ") || "untagged"})`);
      if (!dryRun) {
        deleteImage(vcrRepository, image.id);
      }
    }
    console.log(`${plan.keep.length} images remain in ${vcrRepository}.`);
    if (plan.overLimit) {
      console.error(
        `${plan.keep.length} images remain in ${vcrRepository}, more than ${maxRemainingImages}. ` +
          "Vercel refuses a deploy at 50: close stale pull requests.",
      );
      withinLimit = false;
    }
  }
  return withinLimit;
};
