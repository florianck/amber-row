import { execFileSync, type StdioOptions } from "node:child_process";

export const run = (command: string, args: readonly string[], options: { env?: NodeJS.ProcessEnv; stdio?: StdioOptions } = {}): string =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], ...options });

export const maskInGitHubLog = (secret: string): void => {
  process.stdout.write(`::add-mask::${secret}\n`);
};

export const lines = (output: string): string[] => output.split("\n").filter((line) => line.trim() !== "");
