import { appendFileSync, readFileSync, readSync } from "node:fs";
import { isatty } from "node:tty";
import { problemsOf } from "../../../deploy/tests/cliHelp.ts";

const readLines = (file) => {
  try {
    return readFileSync(file, "utf8").split("\n").filter(Boolean);
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
};

// Another process may have left the shared stdin pipe non-blocking, so a read can answer EAGAIN until data arrives.
const readStdin = () => {
  const chunks = [];
  const buffer = Buffer.alloc(65536);
  for (;;) {
    let read;
    try {
      read = readSync(0, buffer);
    } catch (error) {
      if (error.code !== "EAGAIN") {
        throw error;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
      continue;
    }
    if (read === 0) {
      return Buffer.concat(chunks).toString("utf8");
    }
    chunks.push(Buffer.from(buffer.subarray(0, read)));
  }
};

export const runFake = (name, args, version) => {
  const stdin = isatty(0) ? "" : readStdin();
  const calls = process.env.FAKE_CALLS;
  const previous = readLines(calls).map((line) => JSON.parse(line));
  const problems = problemsOf({ cli: name, args, ...(version === undefined ? {} : { version }) });
  appendFileSync(calls, `${JSON.stringify({ name, args, stdin, problems })}\n`);
  const command = [name, ...args].join(" ");
  const replies = JSON.parse(readFileSync(process.env.FAKE_REPLIES, "utf8"));
  const index = replies.findIndex((reply) => command.startsWith(reply.command));
  if (index === -1) {
    return;
  }
  const reply = replies[index];
  const earlier = previous.filter((call) => [call.name, ...call.args].join(" ").startsWith(reply.command)).length;
  const outputs = reply.outputs ?? [reply.stdout ?? ""];
  const output = outputs[Math.min(earlier, outputs.length - 1)];
  process.stdout.write(typeof output === "string" ? output : `${JSON.stringify(output)}\n`);
  process.stderr.write(reply.stderr ?? "");
  process.exitCode = reply.status ?? 0;
};
