// Compares Claude's own knowledge of a bottling with a web-checked answer. Stops before it exceeds MAX_DOLLARS.
import { readFileSync, writeFileSync } from "node:fs";

const SONNET = "claude-sonnet-5-6";
const HAIKU = "claude-haiku-5-5";
const MAX_DOLLARS = Number(process.env.MAX_DOLLARS ?? "3.5");
const CALL_RESERVE = 0.4;
const FIELDS = ["found", "producer", "country", "region", "ageInYears", "alcoholByVolume", "casks", "peated", "chillFiltered", "colouringAdded", "nose", "palate", "finish"];
const PRICES = { [SONNET]: { input: 2, output: 10 }, [HAIKU]: { input: 0.1, output: 0.5 } };

const webTools = (callers) => [
  { type: "web_search_20260318", name: "web_search", max_uses: 3, ...callers },
  { type: "web_fetch_20260318", name: "web_fetch", max_uses: 1, max_content_tokens: 8000, citations: { enabled: true }, ...callers },
];
const direct = { allowed_callers: ["direct"] };
const ARMS = [
  { id: "sonnet-memory", model: SONNET },
  { id: "sonnet-web", model: SONNET, tools: webTools(direct) },
  { id: "haiku-web", model: HAIKU, tools: webTools(direct) },
  { id: "sonnet-web-filtered", model: SONNET, tools: webTools({}), only: ["abunadh-75", "saentis-edition", "carlos-i"] },
];

const system = (web) => `You supply the facts about one bottling of whisky for a home bar app in Germany.
${web
    ? "Look the bottling up on the web. Prefer the producer's page, then specialist retailers and reviewers. Make sure a source is about exactly this bottling: same batch, age and cask. State only what a source says, and cite it."
    : "Use only what you know yourself; you cannot search the web."}
Answer with exactly one line per field, "field: value", in this order and nothing else: ${FIELDS.join(", ")}.
Write unknown for every field you cannot state. Never guess and never fill a field from a similar bottling.
found is yes if this exact bottling exists as far as you can tell, otherwise no; if no, every other field is unknown.
country is an ISO 3166-1 alpha-2 code. ageInYears is the age statement in whole years, or none if the bottling has no age statement. alcoholByVolume is the percentage for the EU market as a plain number.
peated is none, light or clear. chillFiltered and colouringAdded are yes or no.
Write casks, nose, palate and finish in German, in your own words, a few words each.`;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const post = async (body) => {
  for (let attempt = 1; ; attempt++) {
    const started = performance.now();
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180_000),
    });
    const seconds = (performance.now() - started) / 1000;
    if (response.ok) return { message: await response.json(), seconds: (performance.now() - started) / 1000 };
    const text = await response.text();
    if (![429, 529].includes(response.status) || attempt === 5) throw new Error(`${response.status} after ${seconds.toFixed(1)} s: ${text.slice(0, 400)}`);
    await sleep(Number(response.headers.get("retry-after") ?? 20) * 1000);
  }
};

const costOf = (model, usage) => {
  const price = PRICES[model];
  const million = 1_000_000;
  return ((usage.input_tokens ?? 0) * price.input + (usage.cache_creation_input_tokens ?? 0) * price.input * 1.25 + (usage.cache_read_input_tokens ?? 0) * price.input * 0.1 + (usage.output_tokens ?? 0) * price.output) / million
    + (usage.server_tool_use?.web_search_requests ?? 0) * 0.01;
};

const fieldsOf = (blocks) => {
  const spans = [];
  let text = "";
  for (const block of blocks.filter(({ type }) => type === "text")) {
    spans.push({ from: text.length, to: text.length + block.text.length, citations: block.citations ?? [] });
    text += block.text;
  }
  const fields = {};
  for (const match of text.matchAll(/^[\s*-]*(\w+)\**\s*:\s*(.*)$/gm)) {
    if (!FIELDS.includes(match[1])) continue;
    const [from, to] = [match.index, match.index + match[0].length];
    fields[match[1]] = {
      value: match[2].replaceAll("**", "").trim(),
      sources: spans.filter((span) => span.from < to && span.to > from).flatMap(({ citations }) => citations).map((citation) => ({ url: citation.url, title: citation.title ?? citation.document_title, text: citation.cited_text?.slice(0, 300) })),
    };
  }
  return { text, fields };
};

const trail = (blocks) => blocks.flatMap((block) => {
  if (block.type === "server_tool_use") return [{ call: block.name, input: JSON.stringify(block.input).slice(0, 300) }];
  if (block.type === "web_search_tool_result") return [{ results: Array.isArray(block.content) ? block.content.map(({ url }) => url) : block.content }];
  if (block.type === "web_fetch_tool_result") return [{ fetched: block.content?.url ?? block.content }];
  return [];
});

const ask = async (arm, bottle) => {
  const messages = [{ role: "user", content: `Bottling, as read from the front label: ${bottle.name}` }];
  const blocks = [];
  const usage = [];
  let seconds = 0;
  let dollars = 0;
  let stop = "";
  for (let round = 0; round < 4; round++) {
    const answer = await post({ model: arm.model, max_tokens: 6000, system: system(Boolean(arm.tools)), output_config: { effort: "low" }, ...(arm.tools ? { tools: arm.tools } : {}), messages });
    seconds += answer.seconds;
    dollars += costOf(arm.model, answer.message.usage);
    usage.push(answer.message.usage);
    blocks.push(...answer.message.content);
    stop = answer.message.stop_reason;
    if (stop !== "pause_turn") break;
    messages.push({ role: "assistant", content: answer.message.content });
  }
  return { arm: arm.id, bottle: bottle.id, group: bottle.group, seconds, dollars, stop, usage, trail: trail(blocks), ...fieldsOf(blocks) };
};

const bottles = JSON.parse(readFileSync("eval/fact-check/cases.json", "utf8"));
const queue = ARMS.flatMap((arm) =>
  bottles.filter(({ id }) => !arm.only || arm.only.includes(id)).map((bottle) => ({ arm, bottle })),
);
const results = [];
let spent = 0;
let reserved = 0;

const work = async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { arm, bottle } = next;
    let result = { arm: arm.id, bottle: bottle.id, skipped: "budget" };
    if (spent + reserved + CALL_RESERVE <= MAX_DOLLARS) {
      reserved += CALL_RESERVE;
      try {
        result = await ask(arm, bottle);
        spent += result.dollars;
      } catch (error) {
        // An aborted call may have been billed, so it counts in full.
        result = { arm: arm.id, bottle: bottle.id, error: String(error) };
        spent += /^Error: 4/.test(result.error) ? 0 : CALL_RESERVE;
      }
      reserved -= CALL_RESERVE;
    }
    results.push(result);
    const outcome = result.error ?? result.skipped ?? `${result.seconds.toFixed(1)} s, ${(result.dollars * 100).toFixed(2)} c`;
    console.log(`${arm.id} | ${bottle.id} | ${outcome} | total $${spent.toFixed(3)}`);
    writeFileSync("fact-check-results.json", JSON.stringify(results, null, 1));
  }
};

await Promise.all([work(), work(), work()]);
