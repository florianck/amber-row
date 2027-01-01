import { pagesOf, turn } from "./claude.mjs";
import { meaningOf } from "./meaning.mjs";
import { SYSTEM } from "./prompt.mjs";
import { BLOCKED, contextOf, hintsFirst, isBlocked, pageOf } from "./sources.mjs";
import { flawOf, listWouldAccept } from "./verify.mjs";

export const FIELDS = ["producer", "country", "region", "style", "ageStatement", "alcoholByVolume", "casks", "description", "nose", "palate", "finish"];

const string = { type: "string" };
const object = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const SCHEMA = object({
  found: { type: "boolean" },
  fields: {
    type: "array",
    items: object({ field: { type: "string", enum: FIELDS }, value: string, evidence: { type: "array", items: object({ url: string, quote: string }) } }),
  },
  missing: { type: "array", items: object({ field: { type: "string", enum: FIELDS }, reason: string }) },
});

const tools = (searches, pages, pageTokens) => [
  { type: "web_search_20260318", name: "web_search", max_uses: searches, blocked_domains: BLOCKED, allowed_callers: ["direct"] },
  { type: "web_fetch_20260318", name: "web_fetch", max_uses: pages, max_content_tokens: pageTokens, allowed_callers: ["direct"] },
];

// An answer cut off in the middle counts as one without fields, so that the second request asks for all of them.
const answerOf = (blocks) => {
  try {
    return JSON.parse(blocks.findLast(({ type }) => type === "text")?.text ?? "");
  } catch {
    return { cut: true };
  }
};

// The page's words around the start of a refused quote, to tell a changed quote from a verifier too strict.
const nearOf = ({ url, quote }, pages) => {
  const text = pages.find((page) => page.url === url && !page.error)?.text ?? "";
  const words = quote.split(/\s+/);
  for (let length = Math.min(words.length, 5); length > 0; length--) {
    const at = text.toLowerCase().indexOf(words.slice(0, length).join(" ").toLowerCase());
    if (at >= 0) return text.slice(Math.max(0, at - 80), at + quote.length + 80);
  }
  return null;
};

const numbersIn = (text) => (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((number) => number.replace(",", "."));

// Free text may only name numbers that one of its accepted quotes, or the bottle's name, names.
const inventedNumber = (value, evidence, name) => {
  const proven = numbersIn([name, ...evidence.filter(({ flaw }) => flaw === null).map(({ quote }) => quote)].join(" "));
  return numbersIn(value).some((number) => !proven.includes(number));
};

const judged = (answer, pages, bottle) => {
  const producer = answer.fields?.find(({ field }) => field === "producer")?.value ?? "";
  return FIELDS.map((name) => {
    const given = (answer.fields ?? []).find(({ field }) => field === name);
    if (!given) return { field: name, flaw: "missing", reason: answer.missing?.find(({ field }) => field === name)?.reason };
    const evidence = given.evidence.map((one) => {
      const flaw = flawOf(name, given.value, one, pages);
      const page = pageOf(one.url, pages);
      return { ...one, title: page?.title, ...(page ? contextOf(one.quote, page.text) : {}), listed: listWouldAccept(name, one.url, { producer, name: bottle.name }), flaw, ...(flaw === "quote is not on the page" ? { near: nearOf(one, pages) } : {}) };
    });
    const flaw = evidence.some((one) => one.flaw === null) ? null : (evidence[0]?.flaw ?? "no evidence");
    const invented = !flaw && ["description", "casks"].includes(name) && inventedNumber(given.value, evidence, bottle.name);
    return { field: name, value: given.value, evidence, flaw: invented ? "a number in the text is in no quote" : flaw };
  });
};

const otherQueries = (name, fields) => {
  const open = fields.filter(({ flaw }) => flaw).map(({ field }) => field);
  return [
    ...(open.some((field) => ["nose", "palate", "finish"].includes(field)) ? [`${name} Verkostung Nase Gaumen Abgang`] : []),
    `${name} masterofmalt`,
    `${name} official site`,
  ].slice(0, 2);
};

const repairOf = (label, name, fields, results) => `${label}

A first round already settled: ${fields.filter(({ flaw }) => !flaw).map(({ field, value }) => `${field} (${value})`).join("; ") || "nothing"}.
Only these fields are still open, give only them:
${fields.filter(({ flaw }) => flaw).map(({ field, flaw, value }) => `- ${field}: ${value ? `"${value}" was refused, ${flaw}` : "not found"}`).join("\n")}
Results of the first round, which you can open without searching:
${results.join("\n")}
The first round's searches did not deliver the open fields, so also search with other words:
${otherQueries(name, fields).join("\n")}`;

const resultsOf = (blocks) => [...new Set(blocks.filter(({ type, content }) => type === "web_search_tool_result" && Array.isArray(content)).flatMap(({ content }) => content.map(({ url }) => url)))];

// Researches one bottle. Code checks every quote; a second, separate request looks for what the check refused.
export const research = async (bottle, { repair, effort, pageTokens = 6000 }) => {
  const label = [`Name on the label: ${bottle.name}`, bottle.labelAbv ? `Strength on the label: ${bottle.labelAbv} %` : ""].filter(Boolean).join("\n");
  const settings = { max_tokens: 8000, cache_control: { type: "ephemeral" }, system: SYSTEM, output_config: { effort, format: { type: "json_schema", schema: SCHEMA } } };
  const first = await turn({ ...settings, tools: tools(3, 6, pageTokens) }, [{ role: "user", content: label }]);
  const turns = [first];
  const blocks = [...first.blocks];
  const answer = answerOf(first.blocks);
  const checks = [];
  const checked = async (judgement) => {
    const meaning = await meaningOf(bottle.name, judgement);
    checks.push(...meaning.turns);
    return meaning.fields;
  };
  let found = answer.found;
  let fields = await checked(judged(answer, pagesOf(blocks), bottle));
  const firstAccepted = fields.filter(({ flaw }) => !flaw).length;
  if (repair && (answer.found || answer.cut) && firstAccepted < FIELDS.length) {
    const open = hintsFirst(resultsOf(blocks).filter((url) => !isBlocked(url))).slice(0, 15);
    const second = await turn({ ...settings, tools: tools(2, 4, pageTokens) }, [{ role: "user", content: repairOf(label, bottle.name, fields, open) }]);
    turns.push(second);
    blocks.push(...second.blocks);
    const producer = fields.find(({ field }) => field === "producer");
    const late = answerOf(second.blocks);
    found ??= late.found;
    const mended = await checked(judged({ ...late, fields: [...(late.fields ?? []), ...(producer.value ? [{ ...producer, evidence: producer.evidence }] : [])] }, pagesOf(blocks), bottle));
    fields = fields.map((before, index) => (before.flaw ? mended[index] : before));
  }
  turns.push(...checks);
  return {
    kind: "research",
    bottle: bottle.id,
    group: bottle.group,
    found,
    accepted: fields.filter(({ flaw }) => !flaw).length,
    firstAccepted,
    seconds: turns.reduce((sum, { seconds }) => sum + seconds, 0),
    dollars: turns.reduce((sum, { dollars }) => sum + dollars, 0),
    usage: turns.flatMap(({ usage }) => usage),
    stops: turns.map(({ stop }) => stop),
    searches: blocks.filter(({ type, name }) => type === "server_tool_use" && name === "web_search").map(({ input }) => input.query),
    results: resultsOf(blocks),
    pages: pagesOf(blocks).map(({ url, error, text }) => ({ url, error, length: text.length })),
    fields,
  };
};
