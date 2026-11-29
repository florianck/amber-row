import { execFileSync } from "node:child_process";

export const run = (command: string, args: readonly string[]): string =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

export const lines = (output: string): string[] => output.split("\n").filter((line) => line.trim() !== "");
