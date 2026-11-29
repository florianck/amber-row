import { checkFiles } from "../src/checkFiles.ts";

export const ruleViolations = (path: string, content: string): string[] =>
  checkFiles([{ path, content: Buffer.from(content) }]).map((violation) => violation.rule);
