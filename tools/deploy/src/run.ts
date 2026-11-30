import { execFileSync } from "node:child_process";

export const run = (command: string, args: readonly string[]): string =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

export const runWithSecretArguments = (command: string, args: readonly string[], description: string): string => {
  try {
    return run(command, args);
  } catch (error: unknown) {
    const status = (error as { status?: number | null }).status ?? "unknown";
    throw new Error(`${description} failed with exit code ${status}.`);
  }
};

export const lines = (output: string): string[] => output.split("\n").filter((line) => line.trim() !== "");
