import { efMigrations, generatedApiClient, hasFileName, isBinary, isUnder } from "./paths.ts";
import type { RepoFile, Rule } from "./repoFile.ts";

const maxTokens = 5_000;
const bytesPerToken = 4;
const generatedRouteTree = "src/ClientApp/src/app/routeTree.gen.ts";

const isExcluded = ({ path, content }: RepoFile): boolean =>
  isUnder(path, generatedApiClient) ||
  path === generatedRouteTree ||
  isUnder(path, efMigrations) ||
  isUnder(path, ".github/workflows/") ||
  hasFileName(path, "openapi.json", "package-lock.json", "packages.lock.json") ||
  path.includes(".verified.") ||
  isBinary(content);

export const tokenLimit: Rule = (file) => {
  const tokens = Math.ceil(file.content.length / bytesPerToken);
  if (tokens <= maxTokens || isExcluded(file)) {
    return [];
  }
  return [
    {
      path: file.path,
      rule: "token-limit",
      message:
        `has about ${tokens.toLocaleString("en")} tokens (bytes / 4); the limit is 5,000. ` +
        "Split it into smaller files along its responsibilities (code: modules with their own tests; documents: one topic per file). " +
        "Do not squash lines, shorten names or strip whitespace to fit.",
    },
  ];
};
