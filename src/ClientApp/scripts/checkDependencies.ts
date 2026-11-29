import { findDependencyViolations } from "../lint-rules/dependencyRules.ts";

const violations = await findDependencyViolations(process.cwd(), ["src", "lint-rules", "scripts", "e2e"]);
for (const { rule, from, to, message } of violations) {
  process.stderr.write(`${rule}: ${from} → ${to}\n  ${message}\n`);
}
process.exitCode = violations.length === 0 ? 0 : 1;
