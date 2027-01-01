import { pagesOf, turn } from "./claude.mjs";

const PER_CALL = 6;

// Asks Claude to open given pages, to learn which sites the web fetch tool can read at all.
export const probe = async (urls) => {
  const chunks = Array.from({ length: Math.ceil(urls.length / PER_CALL) }, (_, index) => urls.slice(index * PER_CALL, (index + 1) * PER_CALL));
  return chunks.map((chunk) => async () => {
    const answer = await turn(
      {
        max_tokens: 2000,
        output_config: { effort: "low" },
        system: "Open every URL of the user message with web_fetch, all in parallel, each exactly once. Do not retry. Then answer with the single word done.",
        tools: [{ type: "web_fetch_20260318", name: "web_fetch", max_uses: PER_CALL, max_content_tokens: 6000, allowed_callers: ["direct"] }],
      },
      [{ role: "user", content: chunk.join("\n") }],
    );
    const pages = pagesOf(answer.blocks);
    return {
      kind: "probe",
      seconds: answer.seconds,
      dollars: answer.dollars,
      pages: chunk.map((url) => {
        const page = pages.find((candidate) => candidate.url === url);
        return { url, outcome: page ? (page.error ?? "opened") : "not tried", length: page?.text.length ?? 0, strength: /\d\s?%/.test(page?.text ?? ""), start: page?.text.slice(0, 160) };
      }),
    };
  });
};
