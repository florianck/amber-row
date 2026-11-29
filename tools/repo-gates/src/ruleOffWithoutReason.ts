import { hasFileName } from "./paths.ts";
import type { Rule } from "./repoFile.ts";

const turnsRuleOff = /^\s*(?:dotnet|csharp)_[\w.-]+\s*=\s*(?:[^:#;\s]+:)?(?:none|silent|suggestion)\s*$/;
const isComment = (line: string | undefined): boolean => /^\s*[#;]/.test(line ?? "");

export const ruleOffWithoutReason: Rule = ({ path, content }) => {
  if (!hasFileName(path, ".editorconfig")) {
    return [];
  }
  const lines = content.toString("utf8").split("\n");
  return lines.flatMap((line, index) =>
    turnsRuleOff.test(line) && !isComment(lines[index - 1])
      ? [
          {
            path: `${path}:${index + 1}`,
            rule: "rule-off-without-reason",
            message: "turns a rule off without a reason. Put the reason in a comment on the line directly above.",
          },
        ]
      : [],
  );
};
