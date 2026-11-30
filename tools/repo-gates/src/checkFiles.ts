import { bannedMarkers } from "./bannedMarkers.ts";
import { bannedWorkarounds } from "./bannedWorkarounds.ts";
import { jobTimeouts } from "./jobTimeouts.ts";
import { markdownAllowlist } from "./markdownAllowlist.ts";
import { nodeVersion } from "./nodeVersion.ts";
import { ruleOffWithoutReason } from "./ruleOffWithoutReason.ts";
import type { RepoFile, Rule, Violation } from "./repoFile.ts";
import { tokenLimit } from "./tokenLimit.ts";

const rules: readonly Rule[] = [tokenLimit, markdownAllowlist, bannedMarkers, bannedWorkarounds, ruleOffWithoutReason, jobTimeouts, nodeVersion];

export const checkFiles = (files: readonly RepoFile[]): Violation[] =>
  files.flatMap((file) => rules.flatMap((rule) => rule(file)));
