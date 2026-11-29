import { catalogueDefinition, isBinary, isMarkdownPath, isUnder } from "./paths.ts";
import type { RepoFile, Violation } from "./repoFile.ts";

export interface Ban {
  readonly rule: string;
  readonly pattern: RegExp;
  readonly message: string;
  readonly appliesTo: (path: string) => boolean;
}

const isCode = ({ path, content }: RepoFile): boolean =>
  !isMarkdownPath(path) && !isUnder(path, catalogueDefinition) && !isBinary(content);

export const findBanned = (file: RepoFile, bans: readonly Ban[]): Violation[] => {
  if (!isCode(file)) {
    return [];
  }
  const applicable = bans.filter((ban) => ban.appliesTo(file.path));
  return file.content
    .toString("utf8")
    .split("\n")
    .flatMap((line, index) =>
      applicable
        .filter((ban) => ban.pattern.test(line))
        .map((ban) => ({ path: `${file.path}:${index + 1}`, rule: ban.rule, message: ban.message })),
    );
};
