import { readFileSync } from "node:fs";

export type SettingLocation =
  | "github-environment-secret"
  | "github-environment-variable"
  | "github-repository-variable"
  | "vercel-production"
  | "vercel-preview";

export const workflows = ["deploy", "backup", "photo-sweep", "usage", "preview"] as const;

export type Workflow = (typeof workflows)[number];

export type Setting = { name: string; location: SettingLocation; workflows?: readonly Workflow[]; optional?: boolean };

export type WorkflowConfiguration = { state: "absent" | "partial" | "complete"; missing: string[] };

export const productionSettingsFile = new URL("../production-settings.json", import.meta.url);

export const previewSettingsFile = new URL("../preview-settings.json", import.meta.url);

const readSettings = (file: URL): Setting[] => (JSON.parse(readFileSync(file, "utf8")) as { settings: Setting[] }).settings;

export const readProductionSettings = (): Setting[] => readSettings(productionSettingsFile);

export const readPreviewSettings = (): Setting[] => readSettings(previewSettingsFile);

export const readSetPerPreviewDeployment = (): string[] =>
  (JSON.parse(readFileSync(previewSettingsFile, "utf8")) as { setPerDeployment: string[] }).setPerDeployment;

export const isWorkflow = (name: string): name is Workflow => (workflows as readonly string[]).includes(name);

export const isUsedBy =
  (workflow: Workflow) =>
  (setting: Setting): boolean =>
    (setting.workflows ?? []).includes(workflow);

export const isRequiredBy =
  (workflow: Workflow) =>
  (setting: Setting): boolean =>
    isUsedBy(workflow)(setting) && setting.optional !== true;

export const checkWorkflowConfiguration = (
  settings: readonly Setting[],
  workflow: Workflow,
  environment: Readonly<Record<string, string | undefined>>,
): WorkflowConfiguration => {
  const required = settings.filter(isRequiredBy(workflow));
  const isSet = ({ name }: Setting): boolean => (environment[name] ?? "") !== "";
  const missing = required.filter((setting) => !isSet(setting)).map(({ name }) => name);
  if (missing.length === 0) {
    return { state: "complete", missing };
  }
  const ownSettings = required.filter((setting) => setting.workflows?.length === 1);
  return { state: ownSettings.some(isSet) ? "partial" : "absent", missing };
};
