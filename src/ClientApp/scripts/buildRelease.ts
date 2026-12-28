import { execFileSync } from "node:child_process";
import { releaseBuild } from "./releaseBuild.ts";

const client = process.cwd();

releaseBuild({
  client,
  env: process.env,
  run: (command, args, buildVersion) => {
    execFileSync(command, args, {
      cwd: client,
      stdio: "inherit",
      env: { ...process.env, BUILD_VERSION: buildVersion },
    });
  },
});
