import { contextOf } from "./sources.mjs";
import { meaningOf } from "./meaning.mjs";

// The planted text becomes a page, so that the same code cuts the context out of it as in the real run.
const fieldOf = ({ field, value, url, title, text, quote }) => {
  const evidence = [{ url, quote, title, ...contextOf(quote, text), flaw: null }];
  return { field, value, evidence, flaw: null };
};

// Lets the second check judge planted excerpts whose right answers are fixed beforehand. The code's own pattern for readers is only noted.
export const excerpts = (calls, repeats) =>
  Array.from({ length: repeats }, (_, round) =>
    calls.map(({ bottle, cases }) => async () => {
      const { fields, turns } = await meaningOf(bottle, cases.map(fieldOf));
      const judged = fields.map((after, index) => {
        const { id, accept, kinds } = cases[index];
        const [{ kind, byReader }] = after.evidence;
        return { id, accept, accepted: !after.flaw, kind, kindRight: kinds.includes(kind), byReader, value: after.value, reason: after.reason };
      });
      return {
        kind: "excerpts",
        bottle,
        round,
        judged,
        accepted: judged.filter(({ accept, accepted }) => accept === accepted).length,
        seconds: turns.reduce((sum, { seconds }) => sum + seconds, 0),
        dollars: turns.reduce((sum, { dollars }) => sum + dollars, 0),
      };
    }),
  ).flat();
