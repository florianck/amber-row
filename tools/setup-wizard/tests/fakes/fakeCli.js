import { appendFileSync, readFileSync } from "node:fs";
import { basename } from "node:path";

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

export const runFake = (path) => {
  const name = basename(path);
  const args = process.argv.slice(2);
  const stdin = process.stdin.isTTY ? "" : readFileSync(0, "utf8");
  const calls = process.env.FAKE_CALLS;
  const previous = readLines(calls).map((line) => JSON.parse(line));
  appendFileSync(calls, `${JSON.stringify({ name, args, stdin })}\n`);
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
