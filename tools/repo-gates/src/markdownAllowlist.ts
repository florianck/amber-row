import { isMarkdownPath } from "./paths.ts";
import type { Rule } from "./repoFile.ts";

const allowedFiles = ["AGENTS.md", "CODING_STANDARDS.md", "GLOSSARY.md", "README.md", "docs/requirements.md"];
const allowedFolders = [
  "docs/adr/",
  "docs/research/",
  "docs/agents/",
  "docs/runbooks/",
  "docs/wiki/",
  "learn/",
  ".claude/skills/",
];

const isAllowed = (path: string): boolean =>
  allowedFiles.includes(path) || allowedFolders.some((folder) => path.startsWith(folder));

export const markdownAllowlist: Rule = ({ path }) =>
  isMarkdownPath(path) && !isAllowed(path)
    ? [
        {
          path,
          rule: "markdown-allowlist",
          message:
            "is a Markdown file outside the allowlist. The code documents itself: put decisions in docs/adr/, " +
            "terms in GLOSSARY.md, references in docs/research/ and the Operator's runbooks in docs/runbooks/, the owner's notes on how work is run in docs/wiki/, explanations the owner asked for in learn/; delete documents that explain the code.",
        },
      ]
    : [];
