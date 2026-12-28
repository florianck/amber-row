import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { checkUsage } from "../src/usage.ts";

const hobbyUsage = (ofIncluded: number, percentUsed = ofIncluded): string =>
  JSON.stringify({
    plan: "hobby",
    context: "someone",
    allowances: [
      { product: "function-invocations", used: 1234, percentUsed: 99 },
      { product: "provisioned-memory", used: 3.6 * ofIncluded, included: 360, percentUsed },
    ],
  });

const checking = (answer: () => string) => {
  const log: string[] = [];
  const passed = checkUsage(answer, (line) => log.push(line));
  return { passed, log: log.join("\n") };
};

describe("the check of Vercel's provisioned memory", () => {
  test("passes below half of the included amount", () => {
    const { passed, log } = checking(() => hobbyUsage(49.4));

    assert.equal(passed, true);
    assert.equal(log, "Provisioned memory: 49 % of the included amount, 49 % of the limit.");
  });

  test("fails from 50 %", () => {
    const { passed, log } = checking(() => hobbyUsage(50));

    assert.equal(passed, false);
    assert.match(log, /^::error title=Vercel memory above 50 %::Provisioned memory: 50 % .*docs\/runbooks\/vercel-memory-quota\.md/u);
  });

  test("measures against the included amount, also while Vercel has raised the limit", () => {
    const { passed, log } = checking(() => hobbyUsage(108, 36));

    assert.equal(passed, false);
    assert.match(log, /above 75 %::Provisioned memory: 108 % of the included amount, 36 % of the limit\./u);
  });

  test("says so when 75 % are reached, and logs nothing but the percentage", () => {
    const { passed, log } = checking(() => hobbyUsage(80.2));

    assert.equal(passed, false);
    assert.match(log, /title=Vercel memory above 75 %/u);
    assert.doesNotMatch(log, /someone|1234|360|288/u);
  });

  test("fails without quoting the CLI when the usage cannot be read", () => {
    const { passed, log } = checking(() => {
      throw Object.assign(new Error("Command failed for someone"), { stderr: "Error: Forbidden (403) for someone" });
    });

    assert.equal(passed, false);
    assert.equal(log, "::error title=Vercel usage not readable::The Vercel CLI failed: forbidden.");
  });

  test("fails when the answer names no provisioned memory", () => {
    const { passed, log } = checking(() => JSON.stringify({ allowances: [] }));

    assert.equal(passed, false);
    assert.match(log, /title=Vercel usage not readable/u);
  });
});
