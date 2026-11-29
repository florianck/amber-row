import { findModuleProblems } from "./moduleTests.ts";

const problems = await findModuleProblems(process.cwd());
for (const problem of problems) {
  process.stderr.write(`${problem}\n`);
}
process.exitCode = problems.length === 0 ? 0 : 1;
