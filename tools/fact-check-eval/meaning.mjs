import { turn } from "./claude.mjs";

const LISTS = ["nose", "palate", "finish"];

const SYSTEM = `You check the work of a researcher of spirits. For each field you get a value (German) and the quotes that shall prove it (any language). The quotes are all you may use: forget what you know about the bottle. A quote is shown to the user as the proof of the value, so a value the quotes do not say is wrong even if it happens to be true.
Give every field back:
- nose, palate, finish: keep only those keywords of the value that a quote of this field says, translated or inflected. Remove a keyword the quotes do not say, one that belongs to another stage (what is tasted is no smell), one taken from a general sentence about the spirit that names no stage or from a serving suggestion, and one that is no correct German word. Do not add or reword keywords. If none is left, keep is false.
- every other field: keep is true only if the quotes say the value. A translation or an ISO country code is fine, as is what follows from the quote alone (Speyside lies in GB, Jalisco in MX). keep is false, for example, if: the region is only where a company has its office or postal address; the style does not follow from the quote; ageStatement is a number but the quote speaks of stars, a solera, "up to" some years or a part of the content; casks names a wood or an earlier content the quote does not; description states anything no quote says. For ageStatement "none" the quote only has to be the product's name or data without an age.
value is the value you keep, unchanged except for removed keywords. reason says in German what you removed and why, else it is empty.`;

const string = { type: "string" };
const object = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const SCHEMA = object({ fields: { type: "array", items: object({ field: string, keep: { type: "boolean" }, value: string, reason: string }) } });

const keywords = (value) => value.split(",").map((keyword) => keyword.trim()).filter(Boolean);

// Reads each accepted value against its quotes: the quote check only sees that the words are on the page, not what they say.
export const meaningOf = async (name, fields) => {
  const claims = fields
    .filter(({ flaw }) => !flaw)
    .map(({ field, value, evidence }) => ({ field, value, quotes: evidence.filter((one) => !one.flaw).map(({ quote }) => quote) }));
  if (claims.length === 0) return { fields, turns: [] };
  const checked = await turn(
    { max_tokens: 6000, system: SYSTEM, output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } } },
    [{ role: "user", content: `Bottle: ${name}\n${JSON.stringify(claims, null, 1)}` }],
  );
  const verdicts = JSON.parse(checked.blocks.findLast(({ type }) => type === "text")?.text ?? "{}").fields ?? [];
  return {
    turns: [checked],
    fields: fields.map((before) => {
      if (before.flaw) return before;
      const verdict = verdicts.find(({ field }) => field === before.field);
      if (!verdict) return { ...before, flaw: "the check of its meaning gave no verdict" };
      // The check may only shorten a list of keywords, never write a value of its own.
      const kept = LISTS.includes(before.field) ? keywords(before.value).filter((keyword) => keywords(verdict.value).includes(keyword)).join(", ") : before.value;
      if (!verdict.keep || !kept) return { ...before, flaw: "the quote does not say this", reason: verdict.reason };
      return kept === before.value ? before : { ...before, value: kept, claimed: before.value, reason: verdict.reason };
    }),
  };
};
