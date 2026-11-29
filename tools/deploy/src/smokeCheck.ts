import { setTimeout as delay } from "node:timers/promises";

export type SmokeCheckOptions = { baseUrl: string; expectedVersion: string; attempts: number; retryDelayMs: number };

const unknownCabinetMenu = "/menu/00000000-0000-4000-8000-000000000000";

const problemWith = async (baseUrl: string, expectedVersion: string): Promise<string | undefined> => {
  const status = await fetch(new URL("/api/status", baseUrl));
  if (!status.ok) {
    return `/api/status answered ${status.status}`;
  }
  const { version } = (await status.json()) as { version?: string };
  if (version !== expectedVersion) {
    return `expected version ${expectedVersion}, got ${version}`;
  }
  const menu = await fetch(new URL(unknownCabinetMenu, baseUrl));
  if (!menu.ok || !(menu.headers.get("content-type") ?? "").startsWith("text/html")) {
    return `${unknownCabinetMenu} answered ${menu.status} ${menu.headers.get("content-type") ?? ""}`.trim();
  }
  return undefined;
};

export const smokeCheck = async ({ baseUrl, expectedVersion, attempts, retryDelayMs }: SmokeCheckOptions): Promise<boolean> => {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const problem = await problemWith(baseUrl, expectedVersion).catch((error: unknown) => String(error));
    if (problem === undefined) {
      console.log(`${baseUrl} runs ${expectedVersion} and serves the Menu route.`);
      return true;
    }
    console.error(`Smoke check ${attempt}/${attempts} against ${baseUrl}: ${problem}`);
    if (attempt < attempts) {
      await delay(retryDelayMs);
    }
  }
  return false;
};
