import { readFileSync } from "node:fs";

export type SettingLocation =
  | "github-environment-secret"
  | "github-environment-variable"
  | "vercel-production"
  | "vercel-preview";

export type Setting = { name: string; location: SettingLocation; optional?: boolean };

export type ProductionConfiguration = { state: "absent" | "partial" | "complete"; missing: string[] };

export const productionSettingsFile = new URL("../production-settings.json", import.meta.url);

export const previewSettingsFile = new URL("../preview-settings.json", import.meta.url);

const readSettings = (file: URL): Setting[] => (JSON.parse(readFileSync(file, "utf8")) as { settings: Setting[] }).settings;

export const readProductionSettings = (): Setting[] => readSettings(productionSettingsFile);

export const readPreviewSettings = (): Setting[] => readSettings(previewSettingsFile);

export const readSetPerPreviewDeployment = (): string[] =>
  (JSON.parse(readFileSync(previewSettingsFile, "utf8")) as { setPerDeployment: string[] }).setPerDeployment;

export const isGitHubSetting = ({ location }: Setting): boolean => location.startsWith("github-");

export const isRequiredGitHubSetting = (setting: Setting): boolean => isGitHubSetting(setting) && setting.optional !== true;

export const checkProductionConfiguration = (
  settings: readonly Setting[],
  environment: Readonly<Record<string, string | undefined>>,
): ProductionConfiguration => {
  const gitHubSettings = settings.filter(isRequiredGitHubSetting).map(({ name }) => name);
  const missing = gitHubSettings.filter((name) => (environment[name] ?? "") === "");
  if (missing.length === 0) {
    return { state: "complete", missing };
  }
  return { state: missing.length === gitHubSettings.length ? "absent" : "partial", missing };
};
