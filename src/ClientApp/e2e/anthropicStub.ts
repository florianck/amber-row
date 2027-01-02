const stub = `http://localhost:${process.env["ANTHROPIC_STUB_PORT"] ?? "4010"}`;

export type StubScenario =
  | "bottle-recognised"
  | "nothing-recognised"
  | "timeout"
  | "overloaded"
  | "spend-limit-reached"
  | "tasting-suggested"
  | "tasting-wrong-count"
  | "lookup-proven"
  | "lookup-partly"
  | "lookup-nothing"
  | "lookup-fails"
  | "lookup-slow";

export async function claudeAnswers(scenario: StubScenario): Promise<void> {
  const chosen = await fetch(`${stub}/stub/scenario`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ scenario }),
  });
  if (!chosen.ok) {
    throw new Error(`The Anthropic stub refused the scenario ${scenario}.`);
  }
}

export async function resetClaude(): Promise<void> {
  await fetch(`${stub}/stub/scenario`, { method: "DELETE" });
}

export async function releaseClaude(): Promise<void> {
  await fetch(`${stub}/stub/release`, { method: "PUT" });
}

export async function lastClaudeRequest(): Promise<unknown> {
  const last = await fetch(`${stub}/stub/last-request`);
  if (!last.ok) {
    throw new Error("The Anthropic stub received no request.");
  }
  const request: unknown = await last.json();
  return request;
}

export async function claudeRequestCount(): Promise<number> {
  const counted = await fetch(`${stub}/stub/request-count`);
  return Number(await counted.text());
}
