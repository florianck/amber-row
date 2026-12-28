import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { releaseBuild } from "../releaseBuild.ts";

type Call = { command: string; version: string | undefined; files: string[] };

const build = ({ env = {}, keepSourceMaps = false }: { env?: Record<string, string>; keepSourceMaps?: boolean }) => {
  const repository = mkdtempSync(join(tmpdir(), "release-build-"));
  const client = join(repository, "src/ClientApp");
  const sourceMaps = join(repository, "source-maps");
  mkdirSync(client, { recursive: true });
  writeFileSync(join(repository, "build-version"), "c0ffee\n");
  const calls: Call[] = [];
  releaseBuild({
    client,
    env: { ...env, ...(keepSourceMaps ? { SOURCE_MAPS_DIR: sourceMaps } : {}) },
    run: (command, args, version) => {
      const assets = join(client, "dist/assets");
      if (args.includes("vite")) {
        mkdirSync(assets, { recursive: true });
        writeFileSync(join(assets, "index.js"), "built");
        writeFileSync(join(assets, "index.js.map"), "map");
      }
      calls.push({ command: [command, ...args].join(" "), version, files: readdirSync(assets).toSorted() });
    },
  });
  return { calls, client, sourceMaps };
};

test("builds with hidden source maps, injects their debug IDs and ships no map", () => {
  const { calls, client } = build({});

  expect(calls.map(({ command }) => command)).toEqual([
    "npx vite build --sourcemap hidden",
    expect.stringMatching(/^npx --yes @sentry\/cli@[\d.]+ sourcemaps inject dist\/assets$/u),
  ]);
  expect(calls[1]?.files).toEqual(["index.js", "index.js.map"]);
  expect(existsSync(join(client, "dist/assets/index.js"))).toBe(true);
  expect(existsSync(join(client, "dist/assets/index.js.map"))).toBe(false);
});

test("stamps the version of the repository's build-version file when none is given", () => {
  expect(build({}).calls[0]?.version).toBe("c0ffee");
  expect(build({ env: { BUILD_VERSION: "local" } }).calls[0]?.version).toBe("c0ffee");
  expect(build({ env: { BUILD_VERSION: "next" } }).calls[0]?.version).toBe("next");
});

test("keeps the assets with their source maps aside for the upload when asked to", () => {
  const { sourceMaps } = build({ keepSourceMaps: true });

  expect(readFileSync(join(sourceMaps, "assets/index.js.map"), "utf8")).toBe("map");
  expect(readFileSync(join(sourceMaps, "assets/index.js"), "utf8")).toBe("built");
});
