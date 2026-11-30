import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, test } from "node:test";
import { newHome, runWizard } from "./wizard.ts";

const settingsFile = (home: string): string => {
  const file = join(home, "settings.json");
  writeFileSync(
    file,
    JSON.stringify({
      settings: [
        { name: "VERCEL_TOKEN", location: "github-environment-secret", workflows: ["deploy"] },
        { name: "BACKUP_AGE_RECIPIENT", location: "github-repository-variable", workflows: ["backup"] },
        { name: "PORT", location: "vercel-production" },
        { name: "Sentry__Dsn", location: "vercel-production", optional: true },
      ],
    }),
  );
  return file;
};

describe("settings list", () => {
  test("names the settings of one location", async () => {
    const home = newHome();
    const run = await runWizard(`settings_at "${settingsFile(home)}" vercel-production`, { home });

    assert.equal(run.stdout, "PORT\nSentry__Dsn\n");
  });

  test("names the required settings that are not set yet", async () => {
    const home = newHome();
    const run = await runWizard(`printf 'Sentry__Dsn\\n' | missing_settings "${settingsFile(home)}" vercel-production`, { home });

    assert.equal(run.stdout, "PORT\n");
  });

  test("names the settings no section of the wizard takes care of", async () => {
    const home = newHome();
    const run = await runWizard(`HANDLED_SETTINGS=(PORT VERCEL_TOKEN Sentry__Dsn); unhandled_settings "${settingsFile(home)}"`, { home });

    assert.equal(run.stdout, "BACKUP_AGE_RECIPIENT\n");
  });

  test("records a failed check naming the required settings a section owns but has not set", async () => {
    const home = newHome();
    const run = await runWizard(
      `printf 'VERCEL_TOKEN\\n' | require_settings production "${settingsFile(home)}" vercel-production PORT Sentry__Dsn; check_result production "Settings in vercel-production"`,
      { home },
    );

    assert.match(run.stdout, /missing: PORT/u);
    assert.match(run.stdout, /fail\n$/u);
  });

  test("the wizard takes care of every setting the deploy tooling lists", async () => {
    const run = await runWizard('load_sections; for file in "$REPOSITORY_ROOT"/tools/deploy/*-settings.json; do unhandled_settings "$file"; done');

    assert.equal(run.status, 0);
    assert.equal(run.stdout, "");
  });
});
