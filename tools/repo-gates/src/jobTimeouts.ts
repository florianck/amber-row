import { parse } from "yaml";
import type { Rule } from "./repoFile.ts";

const hardTimeoutMinutes = 15;

const isWorkflow = (path: string): boolean => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(path);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

const hasHardTimeout = (job: unknown): boolean => {
  if (!isRecord(job) || "uses" in job) {
    return true;
  }
  const minutes = job["timeout-minutes"];
  return typeof minutes === "number" && minutes <= hardTimeoutMinutes;
};

export const jobTimeouts: Rule = ({ path, content }) => {
  if (!isWorkflow(path)) {
    return [];
  }
  const workflow: unknown = parse(content.toString("utf8"));
  const jobs = isRecord(workflow) && isRecord(workflow["jobs"]) ? workflow["jobs"] : {};
  return Object.entries(jobs)
    .filter(([, job]) => !hasHardTimeout(job))
    .map(([name]) => ({
      path,
      rule: "job-timeout",
      message: `job "${name}" needs a literal timeout-minutes of at most ${hardTimeoutMinutes}. A job that needs longer is split or made faster.`,
    }));
};
