import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { newHome, runWizard } from "./wizard.ts";

describe("state between runs", () => {
  test("remembers a value for the next run", async () => {
    const home = newHome();
    await runWizard("remember VERCEL_PROJECT_ID prj_1", { home });

    const run = await runWizard("recall VERCEL_PROJECT_ID", { home });

    assert.equal(run.stdout, "prj_1");
  });

  test("the state file is readable by its owner only", async () => {
    const run = await runWizard("remember VERCEL_PROJECT_ID prj_1; stat -c %a \"$ENV_FILE\"");

    assert.match(run.stdout, /600\n$/);
  });

  test("a value asked again is offered from the last run", async () => {
    const home = newHome();
    await runWizard("remember NEON_PROJECT_ID old-project", { home });

    const run = await runWizard("ask NEON_PROJECT_ID 'Project id:'; printf '%s' \"$NEON_PROJECT_ID\"", { home, input: "\n" });

    assert.match(run.stdout, /old-project$/);
  });
});

describe("asking with a default", () => {
  test("Enter takes the default the first time and the last answer later", async () => {
    const home = newHome();
    const first = await runWizard("ask_with_default PHOTO_STORE_BUCKET_NAME bottle-photos 'Bucket:'; recall PHOTO_STORE_BUCKET_NAME", { home, input: "\n" });
    await runWizard("ask_with_default PHOTO_STORE_BUCKET_NAME bottle-photos 'Bucket:'", { home, input: "photos\n" });
    const third = await runWizard("ask_with_default PHOTO_STORE_BUCKET_NAME bottle-photos 'Bucket:'; printf '%s' \"$PHOTO_STORE_BUCKET_NAME\"", { home, input: "\n" });

    assert.match(first.stdout, /bottle-photos$/u);
    assert.match(third.stdout, /photos$/u);
    assert.doesNotMatch(third.stdout, /bottle-photos$/u);
  });
});

describe("closable owner tickets", () => {
  test("names the ticket of every finished section whose checks all passed", async () => {
    const run = await runWizard(`
      record_check repository "Branch protection" pass "every check required"
      finish_section repository
      record_check production "fra1" fail "iad1"
      finish_section production
      record_check backups "Restore" pass "row counts equal"
      closable_tickets`);

    assert.equal(run.stdout.split("\n").filter((line) => line.startsWith("#")).join("\n"), "#61 Owner setup: repository settings");
  });

  test("a check that passes on a later run replaces its failure", async () => {
    const home = newHome();
    await runWizard('record_check production "fra1" fail "iad1"; finish_section production', { home });

    const run = await runWizard('record_check production "fra1" pass "fra1"; finish_section later; closable_tickets', { home });

    assert.match(run.stdout, /^#62 Owner setup: production hosting and first deploy$/m);
  });

  test("the production ticket waits for the checks that need time", async () => {
    const run = await runWizard(`
      finish_section production
      record_check later "Cold start after two idle weeks (ADR-0021)" pending "due 2026-12-14"
      finish_section later
      closable_tickets`);

    assert.doesNotMatch(run.stdout, /^#62/m);
  });

  test("a section finished with a pending check is not closable yet", async () => {
    const run = await runWizard('record_check later "Cold start after two idle weeks" pending "due 2026-12-14"; finish_section later; closable_tickets');

    assert.doesNotMatch(run.stdout, /^#/m);
  });

  test("lists the results of a section as a Markdown table for its ticket", async () => {
    const run = await runWizard('record_check production "fra1" pass "x-vercel-id fra1::fra1::abc" >/dev/null; check_table production');

    assert.equal(run.stdout, "| Check | Result | Detail |\n| --- | --- | --- |\n| fra1 | pass | x-vercel-id fra1::fra1::abc |\n");
  });

  test("keeps the results next to the state file", async () => {
    const run = await runWizard('record_check repository "Branch protection" pass "ok"');

    assert.match(readFileSync(run.stateFile.replace(/\.env$/u, "-checks.tsv"), "utf8"), /^repository\tBranch protection\tpass\tok\t/u);
  });

  test("tells the latest result of one check", async () => {
    const run = await runWizard('{ record_check production "fra1" fail "iad1"; record_check production "fra1" pass "fra1"; } >/dev/null; check_result production fra1; check_result production other');

    assert.equal(run.stdout, "pass\n");
  });
});

