import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { planImagePruning } from "../src/imagePruning.ts";

const image = (id: string, tags: string[], createdAt = 0) => ({ id, tags, createdAt });

const currentSha = "c0ffee1234567890c0ffee1234567890c0ffee12";
const previousSha = "beefbeef5678beefbeef5678beefbeef5678beef";

const kept = (plan: { keep: { id: string }[] }) => plan.keep.map((image) => image.id).sort();
const removed = (plan: { remove: { id: string }[] }) => plan.remove.map((image) => image.id).sort();

describe("image pruning", () => {
  test("keeps the current production image and deletes an unrelated one", () => {
    const plan = planImagePruning({
      images: [image("img_current", ["c0ffee123456"]), image("img_old", ["01d01d01d0d0"])],
      production: { current: { id: "dpl_current", commitSha: currentSha } },
      openPullRequests: [],
    });

    assert.deepEqual(
      { keep: plan.keep.map((kept) => kept.id), remove: plan.remove.map((removed) => removed.id) },
      { keep: ["img_current"], remove: ["img_old"] },
    );
  });

  test("keeps the previous production image for a rollback", () => {
    const plan = planImagePruning({
      images: [image("img_current", ["c0ffee123456"]), image("img_previous", ["beefbeef5678"]), image("img_older", ["0123456789ab"])],
      production: { current: { id: "dpl_current", commitSha: currentSha }, previous: { id: "dpl_previous", commitSha: previousSha } },
      openPullRequests: [],
    });

    assert.deepEqual(kept(plan), ["img_current", "img_previous"]);
    assert.deepEqual(removed(plan), ["img_older"]);
  });

  test("keeps only the newest image of each open pull request", () => {
    const plan = planImagePruning({
      images: [
        image("img_current", ["c0ffee123456"]),
        image("img_pr7_first", ["777000000001"], 1),
        image("img_pr7_second", ["777000000002"], 2),
        image("img_pr8", ["888000000001"], 1),
      ],
      production: { current: { id: "dpl_current", commitSha: currentSha } },
      openPullRequests: [
        { number: 7, commitShas: ["7770000000010000000000000000000000000000", "7770000000020000000000000000000000000000"] },
        { number: 8, commitShas: ["8880000000010000000000000000000000000000"] },
      ],
    });

    assert.deepEqual(kept(plan), ["img_current", "img_pr7_second", "img_pr8"]);
    assert.deepEqual(removed(plan), ["img_pr7_first"]);
  });

  test("refuses to delete anything when no image belongs to the current production deployment", () => {
    assert.throws(
      () =>
        planImagePruning({
          images: [image("img_unknown", ["0123456789ab"])],
          production: { current: { id: "dpl_current", commitSha: currentSha } },
          openPullRequests: [],
        }),
      /no image of the current production deployment dpl_current/,
    );
  });

  test("recognises an image tagged with its deployment id when the build had no commit", () => {
    const plan = planImagePruning({
      images: [image("img_current", ["dpl_current"]), image("img_previous", ["dpl_previous"]), image("img_older", ["dpl_older"])],
      production: { current: { id: "dpl_current" }, previous: { id: "dpl_previous" } },
      openPullRequests: [],
    });

    assert.deepEqual(kept(plan), ["img_current", "img_previous"]);
  });

  test("reports more than 40 remaining images as over the limit", () => {
    const pullRequests = Array.from({ length: 40 }, (_, index) => ({ number: index, commitShas: [`${index}`.padEnd(40, "a")] }));
    const input = (openPullRequests: typeof pullRequests) => ({
      images: [image("img_current", ["c0ffee123456"]), ...pullRequests.map(({ commitShas: [sha = ""] }) => image(sha, [sha.slice(0, 12)]))],
      production: { current: { id: "dpl_current", commitSha: currentSha } },
      openPullRequests,
    });

    assert.equal(planImagePruning(input(pullRequests.slice(0, 39))).overLimit, false);
    assert.equal(planImagePruning(input(pullRequests)).overLimit, true);
  });
});
