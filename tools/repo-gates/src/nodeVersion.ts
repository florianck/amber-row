import { readFileSync } from "node:fs";
import type { Rule } from "./repoFile.ts";

const nvmrc = new URL("../../../src/ClientApp/.nvmrc", import.meta.url);
const nodeImage = /\bnode:(\d+\.\d+\.\d+)/g;
const hasImages = (path: string): boolean => /(?:^|\/)(?:Dockerfile|compose\.ya?ml)$/.test(path);

export const nodeVersion: Rule = ({ path, content }) => {
  if (!hasImages(path)) {
    return [];
  }
  const expected = readFileSync(nvmrc, "utf8").trim();
  return [...content.toString("utf8").matchAll(nodeImage)]
    .filter((match) => match[1] !== expected)
    .map((match) => ({
      path,
      rule: "node-version",
      message: `uses node:${match[1] ?? ""}, but src/ClientApp/.nvmrc names ${expected}. Node.js moves as one: change .nvmrc and every node image together.`,
    }));
};
