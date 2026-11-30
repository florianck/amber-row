import type { PullRequest } from "./imagePruning.ts";
import { lines, run } from "./run.ts";

type Comment = { id: number; body: string };

const ghLines = (path: string, field: string): string[] => lines(run("gh", ["api", "--paginate", path, "--jq", `.[].${field}`]));

export const pullRequestCommits = (repository: string, number: number): string[] =>
  ghLines(`repos/${repository}/pulls/${number}/commits?per_page=100`, "sha");

export const listOpenPullRequests = (repository: string): PullRequest[] =>
  ghLines(`repos/${repository}/pulls?state=open&per_page=100`, "number").map((number) => ({
    number: Number(number),
    commitShas: pullRequestCommits(repository, Number(number)),
  }));

const findComment = (repository: string, number: number, marker: string): Comment | undefined =>
  (JSON.parse(run("gh", ["api", "--paginate", "--slurp", `repos/${repository}/issues/${number}/comments?per_page=100`])) as Comment[][])
    .flat()
    .find(({ body }) => body.includes(marker));

export const writeComment = (
  repository: string,
  number: number,
  { marker, body, onlyIfPresent }: { marker: string; body: string; onlyIfPresent: boolean },
): void => {
  const existing = findComment(repository, number, marker);
  const text = `${marker}\n${body}`;
  if (existing !== undefined) {
    run("gh", ["api", "--method", "PATCH", `repos/${repository}/issues/comments/${existing.id}`, "-f", `body=${text}`]);
  } else if (!onlyIfPresent) {
    run("gh", ["api", "--method", "POST", `repos/${repository}/issues/${number}/comments`, "-f", `body=${text}`]);
  }
};
