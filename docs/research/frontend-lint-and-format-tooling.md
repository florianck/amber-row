# Frontend lint, format and hook tooling (2026-11-29)

Question ([Quality gates that block a PR](https://github.com/florianck/amber-row/issues/8)): which native, fast tools cover every frontend rule the owner wants, and what does the reference repo `f-zick-hundegger-com/cohort-005-florianck` do? Decision: ADR-0007.

oxc.rs and biomejs.dev were blocked by the session's network policy. Versions and rule names were checked in the published npm packages (registry metadata, `configuration_schema.json`, the oxlint binary, plugin source). Lines marked (search) come from search summaries only.

## Versions as of 2026-11-29

- Biome 2.6.9 (2026-11-24)
- oxlint 1.95.0 (2026-11-23), oxlint-tsgolint 7.0.2009 (2026-11-26), oxfmt 0.80.0 (2026-11-23, beta)
- ESLint 10.16.0, typescript-eslint 8.74.0 (peer `typescript >=4.8.4 <6.1.0`)
- TypeScript 7.0.2 (2026-07-08), 7.1.0-beta (2026-10-20)
- `@tanstack/eslint-plugin-query` 5.108.4
- Lefthook 2.2.4; Husky 9.1.7 + lint-staged 17.6.3
- CSharpier 1.4.2 (2026-11-28); Nullable.Extended.Analyzer 1.19.0

## Findings

- **Biome as linter:** type-aware rules (`noFloatingPromises`, `noMisusedPromises`, `useStrictBooleanExpressions`, …) are nursery; no `no-unsafe-assignment/call/member-access/argument`; no TanStack rules; JS plugins are a developer preview (search); `biome-ignore` cannot be forbidden (no config option in the schema). Has `noTsIgnore`, `noNonNullAssertion`, `noFocusedTests`, `noSkippedTests`.
- **oxlint:** type-aware linting stable since tsgolint v7 (https://oxc.rs/blog/2026-07-22-type-aware-linting-stable), 59 of 61 typescript-eslint type-aware rules (InfoQ, search). Native react-hooks incl. React Compiler rules, jsx-a11y, vitest (`no-focused-tests`, `no-disabled-tests`). JS plugins are alpha and receive no type information, so `prefer-query-options` works but `no-void-query-fn` does not. No `noInlineConfig`; only `respectEslintDisableDirectives: false` and unused-directive reporting.
- **oxfmt:** beta, 100% of Prettier's JS/TS conformance tests (search), no Prettier plugins yet.
- **typescript-eslint and TypeScript 7:** unsupported, blocked on a TS 7 API (https://github.com/typescript-eslint/typescript-eslint/issues/12518).
- **Pre-commit:** Lefthook is one Go binary with parallel jobs and `{staged_files}`. Type-aware linting builds the whole program, so it stays in CI.
- **C#:** no maintained package hard-bans `!`, `#pragma warning disable`, `[SuppressMessage]` and `InternalsVisibleTo` (Nullable.Extended.Analyzer flags `!` but a justification comment silences it). The usual approach is a small in-repo Roslyn analyzer. CSharpier formats single files in milliseconds; `dotnet format` loads the whole workspace.

## Reference repo (cohort-005-florianck), what we adopt

- TypeScript 7 (`tsgo`) for type-checking, incremental with a cache.
- oxlint with custom JS-plugin rules in `lint-rules/` and style limits: `max-lines-per-function` 50, `max-params` 3, `max-depth` 3, `id-denylist`, `no-default-export`, `no-console`. It lints without `--type-aware`; we add it.
- dependency-cruiser deep-module rules: a module's root files are its entry points, every subfolder is private, tests import only entry points (even of their own module), `tests/` is reachable only from tests, no cycles except type-only.
- `check-module-tests.js`: every module has a `tests/` folder with a test.
- `check-file-tokens.js`: 5,000 tokens (bytes / 4), with a message that tells the agent how to split and forbids squashing lines.
- Biome as formatter only, Prettier for Markdown.
- Parallel pre-commit with type-check and boundaries on caches.
- `mutate-diff.ts`: Stryker only on lines the change touched, incremental cache, JSON report an agent can read.

What it lacks and we add: type-aware linting, a ban on suppression comments, zero per-file rule exceptions (it has ~100 grandfathered ones), `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`, and a PR pipeline with required checks, Playwright, drift checks and security scans.
