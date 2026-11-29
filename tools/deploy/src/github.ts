import type { PullRequest } from "./imagePruning.ts";
import { lines, run } from "./run.ts";

const ghLines = (path: string, field: string): string[] => lines(run("gh", ["api", "--paginate", path, "--jq", `.[].${field}`]));

export const listOpenPullRequests = (repository: string): PullRequest[] =>
  ghLines(`repos/${repository}/pulls?state=open&per_page=100`, "number").map((number) => ({
    number: Number(number),
    commitShas: ghLines(`repos/${repository}/pulls/${number}/commits?per_page=100`, "sha"),
  }));
