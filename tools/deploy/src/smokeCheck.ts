import { setTimeout as delay } from "node:timers/promises";

export type SmokeCheckOptions = { baseUrl: string; expectedVersion: string; attempts: number; retryDelayMs: number };

const unknownCabinetMenu = "/menu/00000000-0000-4000-8000-000000000000";
const unknownApiPath = "/api/smoke-check-unknown";
const missingAsset = "/assets/smoke-check-missing.js";
const apiRegion = "fra1";
const javascript = ["text/javascript", "application/javascript"];

type Expected = { status?: number; types?: readonly string[]; headers?: Record<string, string> };

class Problem extends Error {}

const request = async (baseUrl: string, path: string, { status = 200, types, headers = {} }: Expected = {}): Promise<Response> => {
  const response = await fetch(new URL(path, baseUrl));
  if (response.status !== status) {
    throw new Problem(`${path} answered ${response.status}`);
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (types !== undefined && !types.some((type) => contentType.startsWith(type))) {
    throw new Problem(`${path} answered ${contentType || "no content-type"}, expected ${types.join(" or ")}`);
  }
  for (const [name, value] of Object.entries(headers)) {
    const actual = response.headers.get(name);
    if (actual !== value) {
      throw new Problem(`${path} answered ${name}: ${actual}, expected ${value}`);
    }
  }
  return response;
};

// Vercel's x-vercel-id is edge::function-region::id for a function response.
const checkApiRegion = (response: Response): void => {
  const region = response.headers.get("x-vercel-id")?.split("::").at(-2);
  if (region !== undefined && region !== apiRegion) {
    throw new Problem(`the API ran in ${region}, not ${apiRegion}`);
  }
};

const appShell = async (baseUrl: string, path: string, version: string): Promise<string> => {
  const response = await request(baseUrl, path, {
    types: ["text/html"],
    headers: { "cache-control": "no-cache", "x-robots-tag": "noindex" },
  });
  const html = await response.text();
  if (!html.includes(`<meta name="build-version" content="${version}">`)) {
    throw new Problem(`${path} is not the app shell of ${version}`);
  }
  return html;
};

export const entryScript = (html: string): string => {
  const source = /<script type="module"[^>]* src="(\/assets\/[^"]+)"/u.exec(html)?.[1];
  if (source === undefined) {
    throw new Problem("the app shell names no entry script under /assets");
  }
  return source;
};

const checkRelease = async (baseUrl: string, version: string): Promise<void> => {
  const status = await request(baseUrl, "/api/status");
  checkApiRegion(status);
  const { version: apiVersion } = (await status.json()) as { version?: string };
  if (apiVersion !== version) {
    throw new Problem(`expected version ${version}, got ${apiVersion}`);
  }
  await request(baseUrl, unknownApiPath, { status: 404 });
  const script = entryScript(await appShell(baseUrl, "/", version));
  await appShell(baseUrl, unknownCabinetMenu, version);
  await request(baseUrl, script, {
    types: javascript,
    headers: { "cache-control": "public, max-age=31536000, immutable" },
  });
  const missing = await request(baseUrl, missingAsset, { status: 404 });
  if ((missing.headers.get("cache-control") ?? "").includes("immutable")) {
    throw new Problem(`${missingAsset} answered an immutable cache-control`);
  }
  await request(baseUrl, "/sw.js", { types: javascript, headers: { "cache-control": "no-cache" } });
  const robots = await (await request(baseUrl, "/robots.txt", { types: ["text/plain"] })).text();
  if (!robots.includes("Disallow: /")) {
    throw new Problem("/robots.txt does not disallow everything");
  }
};

export const smokeCheck = async ({ baseUrl, expectedVersion, attempts, retryDelayMs }: SmokeCheckOptions): Promise<boolean> => {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const problem = await checkRelease(baseUrl, expectedVersion).then(
      () => undefined,
      (error: unknown) => (error instanceof Problem ? error.message : String(error)),
    );
    if (problem === undefined) {
      console.log(`${baseUrl} runs ${expectedVersion} in both halves and answers every route as it should.`);
      return true;
    }
    console.error(`Smoke check ${attempt}/${attempts} against ${baseUrl}: ${problem}`);
    if (attempt < attempts) {
      await delay(retryDelayMs);
    }
  }
  return false;
};
