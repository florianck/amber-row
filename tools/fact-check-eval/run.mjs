// Lets Haiku research bottles and checks its quotes, as eval/fact-check/plan.json says. Stops before it exceeds the plan's budget.
import { readFileSync, writeFileSync } from "node:fs";
import { excerpts } from "./excerpts.mjs";
import { probe } from "./probe.mjs";
import { research } from "./research.mjs";

const WORKERS = 3;

const read = (name) => JSON.parse(readFileSync(`eval/fact-check/${name}.json`, "utf8"));
const plan = read("plan");
// The most one job may cost; a plan of small jobs sets it lower, so that they fit into a small budget.
const CALL_RESERVE = plan.reserve ?? 0.12;
const jobs = [
  ...(plan.probe ? await probe(read("pages"), plan.probe) : []),
  ...(plan.excerpts ? excerpts(read("excerpts"), plan.excerpts) : []),
  ...(plan.arms ?? []).flatMap((arm) =>
    read("cases")
      .filter(({ set, id }) => set === plan.set && (plan.only?.includes(id) ?? true))
      .map((bottle) => async () => ({
        arm: arm.id,
        ...(await research(bottle, arm)),
      })),
  ),
];

const results = [];
let spent = 0;
let reserved = 0;

const work = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    let result = { skipped: "budget" };
    // Money held back for a running job may come free again.
    while (reserved > 0 && spent + reserved + CALL_RESERVE > plan.dollars) await new Promise((done) => setTimeout(done, 500));
    if (spent + reserved + CALL_RESERVE <= plan.dollars) {
      reserved += CALL_RESERVE;
      try {
        result = await job();
        spent += result.dollars;
      } catch (error) {
        // An aborted call may have been billed, so it counts in full.
        result = { error: String(error) };
        spent += /^Error: 4/.test(result.error) ? 0 : CALL_RESERVE;
      }
      reserved -= CALL_RESERVE;
    }
    results.push(result);
    const { arm = "", bottle = result.kind, error, skipped, accepted, seconds = 0, dollars = 0 } = result;
    console.log(`${arm} | ${bottle} | ${error ?? skipped ?? `${accepted ?? "-"} fields, ${seconds.toFixed(1)} s, ${(dollars * 100).toFixed(2)} c`} | total $${spent.toFixed(3)}`);
    writeFileSync("fact-check-results.json", JSON.stringify(results, null, 1));
  }
};

await Promise.all(Array.from({ length: WORKERS }, work));
