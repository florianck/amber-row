import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { describe, test } from "node:test";

const cli = join(import.meta.dirname, "../src/cli.ts");
const fakes = join(import.meta.dirname, "fakes");

const currentSha = "c0ffee1234567890c0ffee1234567890c0ffee12";
const previousSha = "beefbeef5678beefbeef5678beefbeef5678beef";
const pullRequestSha = "7770000000020000000000000000000000000000";

const extraTag = (index: number) => `${index}`.padStart(12, "e");

const image = (id: string, tag: string, createdAt: number) => ({ id, tags: [tag], createdAt });

const registry = (extraImages: number) => ({
  repositories: {
    dockerfile: [
      image("img_current", "c0ffee123456", 5),
      image("img_previous", "beefbeef5678", 4),
      image("img_pr7", "777000000002", 3),
      image("img_stale", "0123456789ab", 2),
      ...Array.from({ length: extraImages }, (_, index) => image(`img_extra${index}`, extraTag(index), 1)),
    ],
  },
  deployments: {
    "amber-row-abc.vercel.app": { id: "dpl_current", meta: { commitSha: currentSha } },
    dpl_previous: { id: "dpl_previous", meta: { commitSha: previousSha } },
  },
  pullRequests: { "7": [pullRequestSha], ...extraPullRequests(extraImages) },
});

const extraPullRequests = (count: number) =>
  Object.fromEntries(Array.from({ length: count }, (_, index) => [`${100 + index}`, [extraTag(index).padEnd(40, "0")]]));

const pruneImages = (state: object, ...flags: string[]) => {
  const directory = mkdtempSync(join(tmpdir(), "prune-images-"));
  const calls = join(directory, "calls.log");
  const stateFile = join(directory, "state.json");
  writeFileSync(calls, "");
  writeFileSync(stateFile, JSON.stringify(state));
  const result = spawnSync(
    process.execPath,
    [cli, "prune-images", "--current", "https://amber-row-abc.vercel.app", "--previous", "dpl_previous", ...flags],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${fakes}${delimiter}${process.env["PATH"] ?? ""}`,
        FAKE_CALLS: calls,
        FAKE_STATE: stateFile,
        GITHUB_REPOSITORY: "florianck/amber-row",
      },
    },
  );
  const deleted = readFileSync(calls, "utf8")
    .split("\n")
    .filter((call) => call.startsWith("vercel vcr image delete"));
  return { status: result.status, output: result.stdout + result.stderr, deleted };
};

describe("prune-images command", () => {
  test("deletes every image except current and previous production and the newest of each open pull request", () => {
    const { status, deleted } = pruneImages(registry(0));

    assert.equal(status, 0);
    assert.deepEqual(deleted, ["vercel vcr image delete dockerfile img_stale --yes"]);
  });

  test("deletes nothing on a dry run and lists what it would delete", () => {
    const { status, output, deleted } = pruneImages(registry(0), "--dry-run");

    assert.equal(status, 0);
    assert.deepEqual(deleted, []);
    assert.match(output, /img_stale/);
  });

  test("fails after pruning when more than 40 images remain in a repository", () => {
    const { status, output, deleted } = pruneImages(registry(38));

    assert.equal(status, 1);
    assert.deepEqual(deleted, ["vercel vcr image delete dockerfile img_stale --yes"]);
    assert.match(output, /41 images remain in dockerfile/);
  });
});
