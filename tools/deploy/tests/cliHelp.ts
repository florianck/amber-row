import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const helpDirectory = join(import.meta.dirname, "cli-help");

const rootFile = "index";

export const snapshotFileOf = (path: readonly string[]): string => `${path.length === 0 ? rootFile : path.join(".")}.txt`;

const workflowVersion = (workflow: string, name: string): string => {
  const source = readFileSync(join(import.meta.dirname, "../../../.github/workflows", workflow), "utf8");
  const version = new RegExp(`^\\s+${name}: (\\S+)$`, "mu").exec(source)?.[1];
  if (version === undefined) {
    throw new Error(`${workflow} pins no ${name}`);
  }
  return version;
};

const wizardVersion = (name: string): string => {
  const source = readFileSync(join(import.meta.dirname, "../../setup-wizard/lib/clis.sh"), "utf8");
  const version = new RegExp(`^${name}=(\\S+)$`, "mu").exec(source)?.[1];
  if (version === undefined) {
    throw new Error(`clis.sh pins no ${name}`);
  }
  return version;
};

const recordedVersions = (cli: string): string[] =>
  readdirSync(helpDirectory)
    .filter((entry) => entry.startsWith(`${cli}@`))
    .map((entry) => entry.slice(cli.length + 1));

export const pinnedVersions = (): Record<string, string> => ({
  vercel: workflowVersion("preview.yml", "VERCEL_CLI_VERSION"),
  "sentry-cli": workflowVersion("ci.yml", "SENTRY_CLI_VERSION"),
  neonctl: wizardVersion("NEONCTL_VERSION"),
  gh: recordedVersions("gh")[0] ?? "none",
});

type Help = { commands: Map<string, string>; versionDirectory: string };

const helpOf = (cli: string, version: string): Help => {
  const versionDirectory = join(helpDirectory, `${cli}@${version}`);
  const commands = new Map<string, string>();
  for (const file of readdirSync(versionDirectory)) {
    const path = file.slice(0, -".txt".length);
    commands.set(path === rootFile ? "" : path.replaceAll(".", " "), readFileSync(join(versionDirectory, file), "utf8"));
  }
  return { commands, versionDirectory };
};

const documents = (help: string, option: string): boolean => {
  const escaped = option.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(`(?:^|[\\s,\\[])${escaped}(?=[\\s,=\\]<]|$)`, "mu").test(help);
};

const isDocumented = (help: string, option: string): boolean =>
  documents(help, option) || (option.startsWith("--no-") && documents(help, `--${option.slice("--no-".length)}`));

export type Invocation = { cli: string; version?: string; args: readonly string[] };

export const problemsOf = ({ cli, version = pinnedVersions()[cli] ?? "", args }: Invocation): string[] => {
  let help: Help;
  try {
    help = helpOf(cli, version);
  } catch {
    return [`no --help of ${cli}@${version} is recorded in ${helpDirectory}`];
  }
  const firstOption = args.findIndex((arg) => arg.startsWith("-"));
  const leading = firstOption === -1 ? args : args.slice(0, firstOption);
  let command: string | undefined;
  for (let length = leading.length; length > 0 && command === undefined; length--) {
    const candidate = leading.slice(0, length).join(" ");
    command = help.commands.has(candidate) ? candidate : undefined;
  }
  if (command === undefined && leading.length > 0) {
    return [`${cli} ${leading.join(" ")}: no recorded --help names this command (record it: npm run cli-help:record -- ${cli} ${version} "<command>")`];
  }
  const ownHelp = help.commands.get(command ?? "") ?? "";
  const globalHelp = help.commands.get("") ?? "";
  return args
    .filter((arg) => /^--?[a-zA-Z]/u.test(arg))
    .map((arg) => arg.split("=")[0] ?? arg)
    .filter((option) => !isDocumented(ownHelp, option) && !isDocumented(globalHelp, option))
    .map((option) => `${cli}@${version} ${command ?? ""}: ${option} is not an option of this command`);
};
