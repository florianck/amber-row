import { run } from "./run.ts";

type Comment = { id: number; body: string };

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

export const openPullRequests = (repository: string): number[] =>
  (JSON.parse(run("gh", ["api", "--paginate", "--slurp", `repos/${repository}/pulls?state=open&per_page=100`])) as { number: number }[][])
    .flat()
    .map(({ number }) => number);
