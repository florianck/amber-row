import { pagesOf, turn } from "./claude.mjs";

const TOPICS = {
  casks: /casks?\b|barrels?\b|hogsheads?\b|butts?\b|fass|fässer/gi,
  nose: /\bnose\b|\baromas?\b|\bnase\b|\bduft/gi,
  palate: /\bpalate\b|\btaste\b|\bgaumen\b|\bgeschmack\b/gi,
  origin: /\bregion\b|\bcountry\b|\bherkunft|\bursprung/gi,
  age: /\byears? old\b|\bjahre\b|\baged\b/gi,
  finish: /\bfinish\b|\babgang\b|\bnachklang\b/gi,
};

// Where a page speaks of casks, taste, origin and age, to tell whether a lower page limit would have cut it off.
const mentionsIn = (text) =>
  Object.fromEntries(
    Object.entries(TOPICS).map(([topic, pattern]) => [
      topic,
      [...text.matchAll(pattern)].slice(0, 40).map(({ index }) => ({
        at: index,
        text: text.slice(Math.max(0, index - 30), index + 60),
      })),
    ]),
  );

// Asks Claude to open given pages, to learn which sites the web fetch tool can read at all.
export const probe = async (urls, { perCall = 6, pageTokens = 6000 }) => {
  const chunks = Array.from({ length: Math.ceil(urls.length / perCall) }, (_, index) => urls.slice(index * perCall, (index + 1) * perCall));
  return chunks.map((chunk) => async () => {
    const answer = await turn(
      {
        max_tokens: 2000,
        output_config: { effort: "low" },
        cache_control: { type: "ephemeral" },
        system: "Open every URL of the user message with web_fetch, all in parallel, each exactly once. Do not retry. Then answer with the single word done.",
        tools: [
          {
            type: "web_fetch_20260318",
            name: "web_fetch",
            max_uses: perCall,
            max_content_tokens: pageTokens,
            allowed_callers: ["direct"],
          },
        ],
      },
      [{ role: "user", content: chunk.join("\n") }],
    );
    const pages = pagesOf(answer.blocks);
    return {
      kind: "probe",
      seconds: answer.seconds,
      dollars: answer.dollars,
      usage: answer.usage,
      pages: chunk.map((url) => {
        const page = pages.find((candidate) => candidate.url === url);
        return {
          url,
          outcome: page ? (page.error ?? "opened") : "not tried",
          length: page?.text.length ?? 0,
          strength: /\d\s?%/.test(page?.text ?? ""),
          start: page?.text.slice(0, 160),
          end: page?.text.slice(-160),
          mentions: mentionsIn(page?.text ?? ""),
        };
      }),
    };
  });
};
