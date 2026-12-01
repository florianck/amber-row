import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type Reply = { command: string; stdout?: unknown; outputs?: unknown[]; stderr?: string; status?: number };
export type Call = { name: string; args: string[]; stdin: string; problems: string[] };
export type Run = { status: number | null; stdout: string; stderr: string; calls: Call[]; home: string; stateFile: string };

const wizardDirectory = join(import.meta.dirname, "..");
const fakes = join(import.meta.dirname, "fakes");

const linesOf = (file: string): string[] => {
  try {
    return readFileSync(file, "utf8").split("\n").filter(Boolean);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
};

export const newHome = (): string => mkdtempSync(join(tmpdir(), "setup-wizard-"));

export const stateFileIn = (home: string): string => join(home, "state", "setup.env");

const withoutUnknownOptions = (run: Run): Run => {
  const problems = run.calls.flatMap((call) => call.problems);
  if (problems.length > 0) {
    throw new Error(`The wizard called a CLI with what its recorded --help does not show:\n${problems.join("\n")}`);
  }
  return run;
};

export const runWizard = (
  script: string,
  { replies = [], env = {}, input = "", home = newHome() }: { replies?: Reply[]; env?: Record<string, string>; input?: string; home?: string } = {},
) =>
  new Promise<Run>((resolve, reject) => {
    const callsFile = join(home, "calls.jsonl");
    const repliesFile = join(home, "replies.json");
    writeFileSync(repliesFile, JSON.stringify(replies));
    const stateFile = stateFileIn(home);
    const child = spawn("bash", ["-c", `source "${wizardDirectory}/lib/all.sh"\n${script}`], {
      cwd: home,
      env: {
        PATH: `${fakes}:${process.env["PATH"] ?? ""}`,
        HOME: home,
        AMBER_ROW_SETUP_STATE: stateFile,
        AMBER_ROW_WAIT_SECONDS: "0",
        FAKE_CALLS: callsFile,
        FAKE_REPLIES: repliesFile,
        ...env,
      },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.stdin.end(input);
    child.on("close", (status) => {
      const calls = linesOf(callsFile).map((line) => JSON.parse(line) as Call);
      try {
        resolve(withoutUnknownOptions({ status, stdout, stderr, calls, home, stateFile }));
      } catch (error) {
        reject(error as Error);
      }
    });
  });

export const commandLine = (call: Call): string => [call.name, ...call.args].join(" ");
