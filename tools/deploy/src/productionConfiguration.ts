import { readFileSync } from "node:fs";

export type SettingLocation = "github-environment-secret" | "github-environment-variable" | "vercel-production";

export type Setting = { name: string; location: SettingLocation; optional?: boolean };

export type ProductionConfiguration = { state: "absent" | "partial" | "complete"; missing: string[] };

export const productionSettingsFile = new URL("../production-settings.json", import.meta.url);

export const readProductionSettings = (): Setting[] =>
  (JSON.parse(readFileSync(productionSettingsFile, "utf8")) as { settings: Setting[] }).settings;

export const isGitHubSetting = ({ location }: Setting): boolean => location !== "vercel-production";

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
