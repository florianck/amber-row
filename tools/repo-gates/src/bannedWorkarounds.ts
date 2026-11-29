import { findBanned, type Ban } from "./lineMatches.ts";
import { isCSharp, isGenerated, isMsBuild, isScript } from "./paths.ts";
import type { Rule } from "./repoFile.ts";

const rule = "banned-workaround";

const suppression =
  "suppresses a diagnostic. Fix the cause instead. A rule that is wrong for the whole repo is turned off " +
  "in .editorconfig (backend, with its reason) or in the lint config (frontend), never inline.";
const skippedTest =
  "skips, focuses or postpones a test. Every test runs on every PR: fix a flaky test, never skip or quarantine it.";
const internalsVisibleTo = "uses InternalsVisibleTo. Test through the module's public interface instead.";

const handWritten =
  (isKind: (path: string) => boolean) =>
  (path: string): boolean =>
    isKind(path) && !isGenerated(path);

const anyFile = (): boolean => true;

const bans: readonly Ban[] = [
  { rule, message: suppression, appliesTo: handWritten(isCSharp), pattern: /#pragma\s+warning\s+disable/ },
  { rule, message: suppression, appliesTo: handWritten(isCSharp), pattern: /#nullable\s+disable/ },
  { rule, message: suppression, appliesTo: isCSharp, pattern: /\b(?:Unconditional)?SuppressMessage\b/ },
  { rule, message: suppression, appliesTo: isCSharp, pattern: /ReSharper\s+disable/ },
  { rule, message: suppression, appliesTo: isCSharp, pattern: /csharpier-ignore/ },
  { rule, message: suppression, appliesTo: isMsBuild, pattern: /\b(?:NoWarn|WarningsNotAsErrors|CodeAnalysisRuleSet)\b/ },
  {
    rule,
    message: suppression,
    appliesTo: isMsBuild,
    pattern: /<(?:TreatWarningsAsErrors|RunAnalyzers|RunAnalyzersDuringBuild|EnableNETAnalyzers|EnforceCodeStyleInBuild)>\s*false/,
  },
  { rule, message: internalsVisibleTo, appliesTo: (path) => isCSharp(path) || isMsBuild(path), pattern: /\bInternalsVisibleTo\b/ },
  { rule, message: skippedTest, appliesTo: isCSharp, pattern: /\b(?:Fact|Theory)\w*\s*\([^\]]*\bSkip(?:Unless|When)?\s*=/ },
  { rule, message: skippedTest, appliesTo: isCSharp, pattern: /\bAssert\.Skip(?:Unless|When)?\s*\(/ },
  { rule, message: suppression, appliesTo: handWritten(anyFile), pattern: /\b(?:oxlint|eslint)-disable|tslint:disable/ },
  { rule, message: suppression, appliesTo: handWritten(anyFile), pattern: /@ts-(?:ignore|expect-error|nocheck)\b/ },
  { rule, message: suppression, appliesTo: anyFile, pattern: /\b(?:biome|prettier)-ignore\b/ },
  {
    rule,
    message: skippedTest,
    appliesTo: isScript,
    pattern: /\b(?:describe|suite|it|test|bench)(?:\.\w+)*\.(?:only|skip|skipIf|runIf|todo|fixme|fails?)\b/,
  },
  { rule, message: skippedTest, appliesTo: isScript, pattern: /\b[xf](?:it|test|describe)\s*\(/ },
];

const ruleConfigurationFile = /(?:^|\/)(?:[^/]*\.)?globalconfig$|\.ruleset$/;

export const bannedWorkarounds: Rule = (file) => [
  ...(ruleConfigurationFile.test(file.path)
    ? [
        {
          path: file.path,
          rule,
          message: "configures analyzer rules outside .editorconfig. Turn rules off only in .editorconfig, each with its reason.",
        },
      ]
    : []),
  ...findBanned(file, bans),
];
