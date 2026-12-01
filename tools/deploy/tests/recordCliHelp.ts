import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { helpDirectory, snapshotFileOf } from "./cliHelp.ts";

const packages: Record<string, string> = { vercel: "vercel", neonctl: "neonctl", "sentry-cli": "@sentry/cli" };

const [cli = "", version = "", ...commands] = process.argv.slice(2);
if (cli === "" || version === "") {
  throw new Error('usage: npm run cli-help:record -- vercel|neonctl|sentry-cli|gh <version> ["<command>"...]');
}

const recordedCommands = (): string[][] => {
  const known = new Set<string>();
  for (const entry of readdirSync(helpDirectory).filter((name) => name.startsWith(`${cli}@`))) {
    for (const file of readdirSync(join(helpDirectory, entry))) {
      known.add(file.slice(0, -".txt".length));
    }
  }
  return [...known].map((file) => (file === "index" ? [] : file.split(".")));
};

const helpOf = (command: readonly string[]): string => {
  const packageName = packages[cli];
  const [executable, args] =
    packageName === undefined ? [cli, [...command, "--help"]] : ["npx", ["--yes", `${packageName}@${version}`, ...command, "--help"]];
  if (packageName === undefined) {
    const installed = execFileSync(cli, ["--version"], { encoding: "utf8" });
    if (!installed.includes(version)) {
      throw new Error(`${cli} ${version} is not the installed ${cli}: ${installed}`);
    }
  }
  return execFileSync(executable, args, { encoding: "utf8", cwd: tmpdir(), env: { ...process.env, COLUMNS: "80", NO_COLOR: "1" } });
};

const target = join(helpDirectory, `${cli}@${version}`);
mkdirSync(target, { recursive: true });
const wanted = [[], ...recordedCommands(), ...commands.map((command) => command.split(" "))];
for (const command of new Map(wanted.map((path) => [path.join(" "), path])).values()) {
  writeFileSync(join(target, snapshotFileOf(command)), helpOf(command));
  console.log(`recorded ${cli}@${version} ${command.join(" ")}`);
}
