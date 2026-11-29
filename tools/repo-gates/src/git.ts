import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import type { RepoFile } from "./repoFile.ts";

const git = (...args: string[]): Buffer => execFileSync("git", args, { maxBuffer: 256 * 1024 * 1024 });

const lines = (output: Buffer): string[] => output.toString("utf8").split("\0").filter((line) => line !== "");

export const trackedPaths = (): string[] => lines(git("ls-files", "-z"));

export const readWorkingTree = (paths: readonly string[]): RepoFile[] =>
  paths
    .filter((path) => existsSync(path) && lstatSync(path).isFile())
    .map((path) => ({ path, content: readFileSync(path) }));

export const readAtRevision = (revision: string, include: (path: string) => boolean): RepoFile[] =>
  lines(git("ls-tree", "-r", "-z", "--name-only", revision))
    .filter(include)
    .map((path) => ({ path, content: git("show", `${revision}:${path}`) }));
