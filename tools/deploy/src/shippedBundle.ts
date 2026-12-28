import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { entryScript } from "./smokeCheck.ts";

/** Sentry finds a script's source map by a debug ID derived from its content, so the two builds must match. */
export const checkShippedBundle = async (baseUrl: string, build: string): Promise<boolean> => {
  const script = entryScript(await (await fetch(new URL("/", baseUrl))).text());
  const shipped = Buffer.from(await (await fetch(new URL(script, baseUrl))).arrayBuffer());
  if (shipped.equals(readFileSync(join(build, basename(script))))) {
    console.log(`${baseUrl} serves the ${basename(script)} the source maps were built with.`);
    return true;
  }
  console.error(`::error title=Source maps would not match::${script} on ${baseUrl} differs from the build the source maps come from.`);
  return false;
};
