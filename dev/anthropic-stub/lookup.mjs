const usage = { input_tokens: 2000, output_tokens: 1 };
const held = new Set();

export function releaseHeldLookups() {
  for (const release of held) {
    release();
  }
  held.clear();
}

function send(response, type, event) {
  response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...event })}\n\n`);
}

function sendBlocks(response, blocks, from) {
  for (const [offset, block] of blocks.entries()) {
    send(response, "content_block_start", { index: from + offset, content_block: block });
    send(response, "content_block_stop", { index: from + offset });
  }
}

function untilReleased(response) {
  return new Promise((resolve) => {
    held.add(resolve);
    response.on("close", resolve);
  });
}

// The events of https://platform.claude.com/docs/en/build-with-claude/streaming, each block sent whole.
async function stream(response, blocks, heldAfter) {
  response.writeHead(200, { "content-type": "text/event-stream" });
  send(response, "message_start", {
    message: { id: "msg_stub_lookup", type: "message", role: "assistant", content: [], stop_reason: null, usage },
  });
  sendBlocks(response, blocks.slice(0, heldAfter), 0);
  if (heldAfter < blocks.length) {
    await untilReleased(response);
    sendBlocks(response, blocks.slice(heldAfter), heldAfter);
  }
  send(response, "message_delta", { delta: { stop_reason: "end_turn" }, usage: { output_tokens: 900 } });
  send(response, "message_stop", {});
  response.end();
}

const textBlock = (answer) => ({ type: "text", text: JSON.stringify(answer) });

export async function answerLookup(response, lookup, request) {
  const isTheJudgesCall = request.tools === undefined;
  if (isTheJudgesCall) {
    await stream(response, [textBlock(lookup.judge)], 1);
    return;
  }
  const blocks = [...lookup.pages, textBlock(lookup.answer)];
  await stream(response, blocks, lookup.heldAfter ?? blocks.length);
}
