import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { compareMutationScore, mutationScore, parseMutationReport } from "./mutationScore.ts";

const [reportFile = "reports/mutation/mutation.json", scoreFile = "reports/nightly-mutation-score.txt"] =
  process.argv.slice(2);

const report = parseMutationReport(readFileSync(reportFile, "utf8"));
function readPreviousScore(): number | undefined {
  try {
    return Number(readFileSync(scoreFile, "utf8"));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
}

const previous = readPreviousScore();
const comparison = compareMutationScore(previous, mutationScore(report));

writeFileSync(scoreFile, `${comparison.current}\n`);
const outputs = `current=${comparison.current}\nprevious=${comparison.previous ?? "none"}\ndropped=${comparison.dropped}\n`;
process.stdout.write(outputs);
const githubOutput = process.env["GITHUB_OUTPUT"];
if (githubOutput !== undefined) {
  appendFileSync(githubOutput, outputs);
}
