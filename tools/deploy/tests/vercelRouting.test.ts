import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, test } from "node:test";

type Route = { src?: string; dest?: string; status?: number; headers?: Record<string, string>; continue?: boolean; handle?: string };
type Service = { root: string; runtime?: string; entrypoint?: string; routes?: Route[]; functions?: Record<string, { regions?: string[] }> };

const read = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8");

const config = JSON.parse(read("../../../vercel.json")) as {
  regions: string[];
  services: Record<string, Service>;
  rewrites: { source: string; destination: { service: string } }[];
};

const builtFiles = new Set(["/index.html", "/sw.js", "/robots.txt", "/manifest.webmanifest", "/assets/index-Ab12Cd34.js"]);

const matches = (source: string, path: string): boolean => new RegExp(`^${source}$`, "u").test(path);

const serviceOf = (path: string): string =>
  config.rewrites.find(({ source }) => matches(source, path))?.destination.service ?? "none";

/** How Vercel walks the routes of the static service: headers accumulate, later ones win, files exist only after "filesystem". */
const served = (path: string) => {
  const headers: Record<string, string> = {};
  const fileAt = (file: string) => (file === "/" ? "/index.html" : file);
  let afterFilesystem = false;
  for (const route of config.services["web"]?.routes ?? []) {
    if (route.handle === "filesystem") {
      if (builtFiles.has(fileAt(path))) {
        return { status: 200, file: fileAt(path), headers };
      }
      afterFilesystem = true;
    } else if (matches(route.src ?? "", path)) {
      Object.assign(headers, route.headers);
      if (route.dest !== undefined) {
        return { status: 200, file: route.dest, headers };
      }
      if (route.continue !== true) {
        return { status: route.status ?? 200, file: undefined, headers };
      }
    }
  }
  assert.ok(afterFilesystem, "the routes never look for a file");
  return { status: 404, file: undefined, headers };
};

const immutable = "public, max-age=31536000, immutable";

describe("requests on Vercel", () => {
  test("reach the container only under /api", () => {
    for (const path of ["/api", "/api/status", "/api/menus/x", "/api/does-not-exist"]) {
      assert.equal(serviceOf(path), "api", path);
    }
    for (const path of ["/", "/menu/x", "/sw.js", "/robots.txt", "/assets/index-Ab12Cd34.js", "/assets/gone.js", "/apis"]) {
      assert.equal(serviceOf(path), "web", path);
    }
  });

  test("for a page or a file with a stable name are answered from the CDN, unindexed and revalidated", () => {
    for (const [path, file] of [
      ["/", "/index.html"],
      ["/cabinets", "/index.html"],
      ["/menu/00000000-0000-4000-8000-000000000000", "/index.html"],
      ["/index.html", "/index.html"],
      ["/sw.js", "/sw.js"],
      ["/robots.txt", "/robots.txt"],
      ["/manifest.webmanifest", "/manifest.webmanifest"],
    ] as const) {
      assert.deepEqual(served(path), { status: 200, file, headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-cache" } }, path);
    }
  });

  test("for a fingerprinted asset are cacheable for a year", () => {
    assert.deepEqual(served("/assets/index-Ab12Cd34.js"), {
      status: 200,
      file: "/assets/index-Ab12Cd34.js",
      headers: { "X-Robots-Tag": "noindex", "Cache-Control": immutable },
    });
  });

  test("for a missing file are not found, never the app shell and never cacheable for a year", () => {
    for (const path of ["/assets/index-Gone1234.js", "/assets/gone", "/favicon.gone"]) {
      assert.deepEqual(served(path), { status: 404, file: undefined, headers: { "X-Robots-Tag": "noindex", "Cache-Control": "no-cache" } }, path);
    }
  });

  test("find the robots.txt that disallows everything among the built files", () => {
    assert.equal(read("../../../src/ClientApp/public/robots.txt"), "User-agent: *\nDisallow: /\n");
  });
});

describe("the services", () => {
  const api = config.services["api"];
  const dockerfile = read("../../../Dockerfile");

  test("run the API stage of the Dockerfile, which carries no frontend, in Frankfurt", () => {
    const stage = api?.entrypoint?.split("#")[1] ?? "";
    const stageBody = new RegExp(`^FROM runtime AS ${stage}\\n((?:(?!FROM ).*\\n)*)`, "mu").exec(dockerfile)?.[1] ?? "";

    assert.equal(api?.runtime, "container");
    assert.match(stageBody, /COPY --from=publish/u);
    assert.doesNotMatch(stageBody, /wwwroot|--from=client/u);
    assert.deepEqual(api?.functions?.["Dockerfile"]?.regions, ["fra1"]);
    assert.deepEqual(config.regions, ["fra1"]);
  });

  test("leave the Dockerfile's default image with the API and the frontend for other hosts", () => {
    assert.match(dockerfile, /^FROM api AS app\nCOPY --from=client \/repo\/src\/ClientApp\/dist \.\/wwwroot$/mu);
    assert.ok(dockerfile.lastIndexOf("\nFROM ") === dockerfile.indexOf("\nFROM api AS app"));
  });

  test("build the frontend with the release build and the Node.js major of .nvmrc", () => {
    const web = config.services["web"] as Service & { buildCommand?: string };
    const { engines, scripts } = JSON.parse(read("../../../src/ClientApp/package.json")) as {
      engines: { node: string };
      scripts: Record<string, string>;
    };

    assert.equal(web.buildCommand, "npm run build:release");
    assert.ok(scripts["build:release"]);
    assert.ok(existsSync(new URL("../../../src/ClientApp/package-lock.json", import.meta.url)));
    assert.equal(engines.node, `${read("../../../src/ClientApp/.nvmrc").split(".")[0]}.x`);
  });
});
