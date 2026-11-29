import { readdir } from "node:fs/promises";
import path from "node:path";

const sharedModules = ["components", "i18n", "state", "apiClient"];
const modulesTestedEndToEnd = ["app", "routes", "testing"];
const toolingModules = ["lint-rules", "scripts"];

async function subdirectories(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true }).catch(() => []);
  return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
}

async function hasTest(root: string, module: string): Promise<boolean> {
  const files = await readdir(path.join(root, module, "tests"), { recursive: true }).catch(() => []);
  return files.some((file) => /\.test\.tsx?$/u.test(file));
}

async function modulesToTest(root: string): Promise<string[]> {
  const inSrc = await subdirectories(path.join(root, "src"));
  const features = await subdirectories(path.join(root, "src", "features"));
  const tooling = await subdirectories(root);
  return [
    ...features.map((feature) => `src/features/${feature}`),
    ...sharedModules.filter((module) => inSrc.includes(module)).map((module) => `src/${module}`),
    ...toolingModules.filter((module) => tooling.includes(module)),
  ].toSorted();
}

async function foldersOutsideTheTiers(root: string): Promise<string[]> {
  const known = new Set(["features", ...sharedModules, ...modulesTestedEndToEnd]);
  const inSrc = await subdirectories(path.join(root, "src"));
  return inSrc.filter((folder) => !known.has(folder)).map((folder) => `src/${folder}`);
}

export async function findModuleProblems(root: string): Promise<string[]> {
  const untested = [];
  for (const module of await modulesToTest(root)) {
    if (!(await hasTest(root, module))) {
      untested.push(
        `${module} has no test. Add one in ${module}/tests/<RootFile>.test.ts(x) that drives a root file of the module.`,
      );
    }
  }
  const unknown = (await foldersOutsideTheTiers(root)).map(
    (folder) =>
      `${folder} is not a module of ADR-0009. Put the code in app, routes, a folder under features, or one of the shared modules ${sharedModules.join(", ")}.`,
  );
  return [...untested, ...unknown];
}
