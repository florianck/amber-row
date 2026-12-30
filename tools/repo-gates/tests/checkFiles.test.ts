import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { checkFiles } from "../src/checkFiles.ts";
import { ruleViolations } from "./ruleViolations.ts";

describe("token limit", () => {
  test("accepts a file of exactly 5,000 tokens", () => {
    assert.deepEqual(ruleViolations("src/ClientApp/src/a.ts", "x".repeat(20_000)), []);
  });

  test("rejects a file above 5,000 tokens", () => {
    assert.deepEqual(ruleViolations("src/ClientApp/src/a.ts", "x".repeat(20_001)), ["token-limit"]);
  });
});

describe("token limit exclusions", () => {
  const excluded = [
    "src/ClientApp/src/apiClient/generated/http-client.ts",
    "src/AmberRow.Api/openapi.json",
    "src/AmberRow.Infrastructure/Persistence/Migrations/20261129212639_InitialSchema.Designer.cs",
    "src/AmberRow.Infrastructure/Persistence/Migrations/AmberRowDbContextModelSnapshot.cs",
    "package-lock.json",
    "src/ClientApp/package-lock.json",
    "tests/AmberRow.Api.Tests/packages.lock.json",
    "tests/AmberRow.Infrastructure.Tests/Printing/CoverPage.verified.png",
    "tests/AmberRow.Infrastructure.Tests/Printing/MenuPage.verified.txt",
    ".github/workflows/ci.yml",
    "src/ClientApp/src/app/routeTree.gen.ts",
  ];
  for (const path of excluded) {
    test(`ignores ${path}`, () => {
      assert.deepEqual(ruleViolations(path, "x".repeat(20_001)), []);
    });
  }

  const handWritten = [
    "src/ClientApp/src/app/router.ts",
    "src/ClientApp/src/features/routeTree.gen.ts",
    "src/ClientApp/src/app/other.gen.ts",
  ];
  for (const path of handWritten) {
    test(`still rejects ${path} at the same size`, () => {
      assert.deepEqual(ruleViolations(path, "x".repeat(20_001)), ["token-limit"]);
    });
  }

  test("ignores binary files", () => {
    const content = Buffer.alloc(20_001, 0);
    assert.deepEqual(checkFiles([{ path: "src/ClientApp/public/icon.webp", content }]), []);
  });
});

test("the token-limit message tells how to split and forbids squashing lines", () => {
  const [violation] = checkFiles([{ path: "src/a.ts", content: Buffer.from("x".repeat(20_004)) }]);
  assert.match(violation?.message ?? "", /5,000/);
  assert.match(violation?.message ?? "", /[Ss]plit/);
  assert.match(violation?.message ?? "", /squash/);
});

describe("Markdown allowlist", () => {
  const allowed = [
    "AGENTS.md",
    "CODING_STANDARDS.md",
    "GLOSSARY.md",
    "README.md",
    "docs/requirements.md",
    "docs/adr/0001-domain-events-with-outbox.md",
    "docs/research/react-router-choice.md",
    "docs/agents/issue-tracker.md",
    "docs/runbooks/restore-a-backup.md",
    "docs/wiki/usage-budget.md",
    "learn/setup.md",
    ".claude/skills/tdd/SKILL.md",
  ];
  for (const path of allowed) {
    test(`allows ${path}`, () => {
      assert.deepEqual(ruleViolations(path, "# Title\n"), []);
    });
  }

  const rejected = [
    "docs/architecture.md",
    "src/ClientApp/README.md",
    "src/AmberRow.Domain/NOTES.MD",
    "docs/adr.md",
    "tools/repo-gates/readme.markdown",
    "src/ClientApp/src/features/status/Status.mdx",
  ];
  for (const path of rejected) {
    test(`rejects ${path}`, () => {
      assert.deepEqual(ruleViolations(path, "# Title\n"), ["markdown-allowlist"]);
    });
  }
});

describe("banned markers", () => {
  for (const marker of ["TODO", "FIXME", "HACK", "XXX"]) {
    test(`rejects ${marker} in backend code`, () => {
      assert.deepEqual(ruleViolations("src/AmberRow.Domain/Bottle.cs", `// ${marker}: later\n`), ["banned-marker"]);
    });

    test(`rejects ${marker} in frontend code`, () => {
      assert.deepEqual(ruleViolations("src/ClientApp/src/main.tsx", `/* ${marker} */\n`), ["banned-marker"]);
    });
  }

  test("rejects a marker in configuration", () => {
    assert.deepEqual(ruleViolations("compose.yaml", "# FIXME pin the tag\n"), ["banned-marker"]);
  });

  test("accepts words that only contain a marker", () => {
    assert.deepEqual(ruleViolations("src/ClientApp/src/todos.ts", "const TODOS = 'XXXL';\n"), []);
  });

  test("accepts markers in Markdown, where they are prose", () => {
    assert.deepEqual(ruleViolations("docs/adr/0099-x.md", "Banned: TODO, FIXME.\n"), []);
  });

  test("accepts markers in the catalogue's own definition", () => {
    assert.deepEqual(ruleViolations("tools/repo-gates/src/bannedMarkers.ts", "/TODO/\n"), []);
  });
});
