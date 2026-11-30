import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { ruleViolations } from "./ruleViolations.ts";

const nvmrc = readFileSync(new URL("../../../src/ClientApp/.nvmrc", import.meta.url), "utf8").trim();

describe("one Node.js version", () => {
  test("accepts a node image of the version in .nvmrc", () => {
    assert.deepEqual(ruleViolations("Dockerfile", `FROM mirror.gcr.io/library/node:${nvmrc}-alpine AS client\n`), []);
  });

  test("rejects a node image of another version, in the Dockerfile and in compose", () => {
    assert.deepEqual(ruleViolations("Dockerfile", "FROM mirror.gcr.io/library/node:20.0.0-alpine AS client\n"), ["node-version"]);
    assert.deepEqual(ruleViolations("compose.yaml", "services:\n  stub:\n    image: node:20.0.0-alpine\n"), ["node-version"]);
  });

  test("leaves files that are no Dockerfile, compose file or workflow alone", () => {
    assert.deepEqual(ruleViolations("docs/research/node.md", "image: node:20.0.0\n"), []);
  });
});
