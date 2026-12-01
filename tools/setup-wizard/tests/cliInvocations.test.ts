import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, test } from "node:test";
import { pinnedVersions, problemsOf } from "../../deploy/tests/cliHelp.ts";

const repositoryRoot = join(import.meta.dirname, "../../..");
const wizard = join(repositoryRoot, "tools/setup-wizard");
const workflows = join(repositoryRoot, ".github/workflows");

const filesUnder = (directory: string, extension: string): string[] =>
  readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(extension))
    .map((path) => join(directory, path));

type Found = { file: string; cli: string; args: string[] };

const tokens = (text: string): string[] =>
  text
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
    .map((token) => token.replace(/^["']|["']$/gu, ""));

const callPattern = /(?<![\w@/.$-])(vercel|neonctl|gh)\s+([^|;&)<>`\n]*)/gu;
const sentryPattern = /@sentry\/cli@\S*?["']?\s+([^|;&)<>`\n]*)/gu;

const invocationsIn = (file: string): Found[] =>
  readFileSync(file, "utf8")
    .replaceAll(/\\\n\s*/gu, " ")
    .split("\n")
    .filter((line) => !/^\s*(?:#|register_section\b)/u.test(line))
    .flatMap((line) => [
      ...[...line.matchAll(callPattern)].map((match) => ({ file, cli: match[1] ?? "", args: tokens(match[2] ?? "") })),
      ...[...line.matchAll(sentryPattern)].map((match) => ({ file, cli: "sentry-cli", args: tokens(match[1] ?? "") })),
    ])
    .map((found) => ({ ...found, args: found.args.filter((arg) => !arg.includes("$")) }));

const scanned = [...filesUnder(wizard, ".sh"), ...filesUnder(workflows, ".yml")];
const invocations = scanned.flatMap(invocationsIn);

describe("CLI invocations", () => {
  test("the wizard and the workflows call vercel, neonctl, gh and sentry-cli", () => {
    assert.deepEqual([...new Set(invocations.map(({ cli }) => cli))].sort(), ["gh", "neonctl", "sentry-cli", "vercel"]);
  });

  test("use only commands and options the --help of the pinned CLI version shows", () => {
    const problems = invocations.flatMap((invocation) =>
      problemsOf(invocation).map((problem) => `${relative(repositoryRoot, invocation.file)}: ${problem}`),
    );

    assert.deepEqual(problems, []);
  });

  test("production deploys with the Vercel CLI version previews and the wizard use", () => {
    const ci = readFileSync(join(workflows, "ci.yml"), "utf8");

    assert.match(ci, new RegExp(`VERCEL_CLI_VERSION: ${pinnedVersions()["vercel"]}\\n`, "u"));
  });

  test("finds an option the recorded --help does not show, and a command it does not name", () => {
    assert.deepEqual(problemsOf({ cli: "vercel", args: ["alias", "rm", "a.vercel.app", "--confirm-name", "a.vercel.app"] }), []);
    assert.deepEqual(problemsOf({ cli: "vercel", args: ["env", "add", "PORT", "--environment", "production", "--no-sensitive", "--yes"] }), []);
    assert.equal(problemsOf({ cli: "vercel", args: ["env", "add", "PORT", "--target", "production"] }).length, 1);
    assert.equal(problemsOf({ cli: "vercel", args: ["project", "add", "amber-row"] }).length, 1);
    assert.deepEqual(problemsOf({ cli: "neonctl", args: ["projects", "create", "--name", "x", "--no-secrets", "--output", "json"] }), []);
  });
});
