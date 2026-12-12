import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { breakThresholdFrom, mergeMutationReports, mutationScore, parseMutationReport } from "./mutationScore.ts";

const [outFile = "reports/mutation/mutation.json", ...reportFiles] = process.argv.slice(2);

const merged = mergeMutationReports(reportFiles.map((file) => parseMutationReport(readFileSync(file, "utf8"))));
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(merged));

const threshold = breakThresholdFrom(readFileSync("stryker.config.json", "utf8"));
const score = mutationScore(merged);
const belowBreak = score < threshold;
const outputs = `score=${score}\nbelow_break=${belowBreak}\n`;
process.stdout.write(
  `Merged ${reportFiles.length} reports: score ${score} %, break threshold ${threshold} %.\n${outputs}`,
);
const githubOutput = process.env["GITHUB_OUTPUT"];
if (githubOutput !== undefined) {
  appendFileSync(githubOutput, outputs);
}
