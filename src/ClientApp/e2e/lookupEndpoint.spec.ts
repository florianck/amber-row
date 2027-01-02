import type { Page } from "@playwright/test";
import { claudeAnswers, releaseClaude, resetClaude, type StubScenario } from "./anthropicStub";
import { removeEveryOwner, resetTheBudget } from "./database";
import { registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
  await resetTheBudget();
  await resetClaude();
});

test.afterEach(async () => {
  await resetTheBudget();
  await resetClaude();
});

interface Line {
  step: string;
  round: number;
  result: null | { found: boolean; fields: Record<string, unknown> };
}

const isLine = (value: unknown): value is Line =>
  typeof value === "object" && value !== null && "step" in value && "result" in value;

// Sent from the page, so that the request carries the session cookie.
const lookUp = (page: Page) =>
  page.evaluate(async () => {
    const response = await fetch("/api/autofill/lookup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Lagavulin 16" }),
    });
    return response.text();
  });

async function linesOf(page: Page, scenario: StubScenario): Promise<Line[]> {
  await claudeAnswers(scenario);
  const body = await lookUp(page);
  return body
    .trim()
    .split("\n")
    .map((line): unknown => JSON.parse(line))
    .filter((line) => isLine(line));
}

const proven = (line: Line | undefined) =>
  Object.entries(line?.result?.fields ?? {})
    .filter(([, value]) => value !== null)
    .map(([name]) => name);

test("A Lookup streams its steps and answers with what the pages prove", async ({ page }) => {
  await registerTheFirstOwner(page);

  const all = await linesOf(page, "lookup-proven");
  expect(all.map((line) => line.step)).toEqual(["searching", "reading", "checking", "done"]);
  expect(proven(all.at(-1))).toHaveLength(10);

  const partly = await linesOf(page, "lookup-partly");
  expect(partly.at(-1)).toMatchObject({ step: "done", round: 2 });
  expect(proven(partly.at(-1))).toEqual(["country", "region", "nose"]);

  const nothing = await linesOf(page, "lookup-nothing");
  expect(nothing.at(-1)).toMatchObject({ step: "done", result: { found: false } });

  const failed = await linesOf(page, "lookup-fails");
  expect(failed.at(-1)).toMatchObject({ step: "failed" });
});

test("The steps of a Lookup arrive while Claude is still at work", async ({ page }) => {
  await registerTheFirstOwner(page);
  await claudeAnswers("lookup-slow");

  const firstSteps = await page.evaluate(async () => {
    const response = await fetch("/api/autofill/lookup", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Lagavulin 16" }),
    });
    const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
    const twoLines = async (received: string): Promise<string> => {
      const next = received.split("\n").length < 3 ? await reader?.read() : undefined;
      return next?.value === undefined ? received : twoLines(received + next.value);
    };
    const received = await twoLines("");
    await reader?.cancel();
    return received;
  });
  await releaseClaude();

  expect(firstSteps).toContain('"step":"reading","round":1,"host":"lagavulin.com"');
  expect(firstSteps).not.toContain('"step":"done"');
});
