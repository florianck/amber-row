import { spawnSync } from "node:child_process";
import { affectedTests } from "./affectedTests.ts";

const { status } = spawnSync("node", ["--test", "--test-reporter=dot", ...affectedTests(process.argv.slice(2))], { stdio: "inherit" });
process.exit(status ?? 1);
