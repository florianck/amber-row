import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, symlinkSync } from "node:fs";
import { delimiter, join } from "node:path";
import { describe, test } from "node:test";
import { newHome, runWizard, stateFileIn } from "./wizard.ts";

const script = join(import.meta.dirname, "..", "setup-wizard.sh");

const entriesOf = (directory: string): string[] => {
  try {
    return readdirSync(directory);
  } catch {
    return [];
  }
};

const pathWithout = (...hidden: string[]): string => {
  const directory = join(newHome(), "bin");
  mkdirSync(directory);
  const linked = new Set(hidden);
  for (const source of (process.env["PATH"] ?? "").split(delimiter)) {
    for (const name of entriesOf(source).filter((entry) => !linked.has(entry))) {
      linked.add(name);
      symlinkSync(join(source, name), join(directory, name));
    }
  }
  return directory;
};

const runScript = (args: string[], { home = newHome(), path = process.env["PATH"] ?? "" } = {}) =>
  new Promise<{ status: number | null; output: string }>((resolve) => {
    const child = spawn(script, args, { env: { PATH: path, HOME: home, AMBER_ROW_SETUP_STATE: stateFileIn(home) } });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.stdin.end();
    child.on("close", (status) => resolve({ status, output }));
  });

describe("setup wizard", () => {
  test("lists its sections in the order of the owner's setup tickets", async () => {
    const { status, output } = await runScript(["--list"]);

    assert.equal(status, 0);
    assert.deepEqual(
      output.trim().split("\n").map((line) => line.split(/\s+/u)[0]),
      ["repository", "production", "claude", "previews", "backups", "sentry", "later"],
    );
    assert.match(output, /production\s+#62/u);
  });

  test("refuses a section it does not know", async () => {
    const { status, output } = await runScript(["deploy"]);

    assert.equal(status, 2);
    assert.match(output, /Unknown section: deploy/u);
  });

  test("names the missing commands of the chosen sections before it starts", async () => {
    const { status, output } = await runScript(["backups"], { path: pathWithout("age", "age-keygen", "neonctl") });

    assert.equal(status, 1);
    assert.match(output, /Install first: age age-keygen neonctl\n/u);
  });

  test("shows the owner tickets that can be closed, from the results of earlier runs", async () => {
    const home = newHome();
    await runWizard("finish_section repository; record_check backups Restore fail 'row counts differ' >/dev/null; finish_section backups", { home });

    const { status, output } = await runScript(["--status"], { home });

    assert.equal(status, 0);
    assert.match(output, /#61 Owner setup: repository settings/u);
    assert.match(output, /backups\s+Restore\s+fail\s+row counts differ/u);
    assert.doesNotMatch(output, /#65/u);
  });
});
