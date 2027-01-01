export const HAIKU = "claude-haiku-5-5";

const LONG_PROMPT = 100_000;
const MILLION = 1_000_000;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export const post = async (body) => {
  for (let attempt = 1; ; attempt++) {
    const started = performance.now();
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: HAIKU, ...body }),
      signal: AbortSignal.timeout(180_000),
    });
    const text = await response.text();
    if (response.ok) return { message: JSON.parse(text), seconds: (performance.now() - started) / 1000 };
    if (![429, 529].includes(response.status) || attempt === 5) throw new Error(`${response.status}: ${text.slice(0, 500)}`);
    await sleep(Number(response.headers.get("retry-after") ?? 15) * 1000);
  }
};

// The usage sums every round of the server's tool loop, so the long-prompt price is an upper bound.
export const costOf = (usage) => {
  const prompt = (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const [input, output] = prompt > LONG_PROMPT ? [0.5, 2.5] : [0.1, 0.5];
  return (
    ((usage.input_tokens ?? 0) * input + (usage.cache_creation_input_tokens ?? 0) * input * 1.25 + (usage.cache_read_input_tokens ?? 0) * input * 0.1 + (usage.output_tokens ?? 0) * output) / MILLION +
    (usage.server_tool_use?.web_search_requests ?? 0) * 0.01
  );
};

// Sends a turn and resumes it while the server's tool loop pauses.
export const turn = async (body, messages) => {
  const blocks = [];
  const usage = [];
  let seconds = 0;
  let stop = "";
  for (let round = 0; round < 4; round++) {
    const answer = await post({ ...body, messages });
    seconds += answer.seconds;
    usage.push(answer.message.usage);
    blocks.push(...answer.message.content);
    stop = answer.message.stop_reason;
    messages.push({ role: "assistant", content: answer.message.content });
    if (stop !== "pause_turn") break;
  }
  return { blocks, usage, seconds, stop, dollars: usage.reduce((sum, one) => sum + costOf(one), 0) };
};

// Every page Claude tried to open, with its plain text or the reason it stayed closed.
export const pagesOf = (blocks) => {
  const asked = new Map(blocks.filter(({ type, name }) => type === "server_tool_use" && name === "web_fetch").map(({ id, input }) => [id, input.url]));
  return blocks
    .filter(({ type }) => type === "web_fetch_tool_result")
    .map(({ tool_use_id: id, content }) => ({
      url: asked.get(id) ?? content.url,
      finalUrl: content.url,
      error: content.error_code,
      title: content.content?.title,
      text: content.content?.source?.type === "text" ? content.content.source.data : "",
    }));
};
