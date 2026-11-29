# oxlint with type-aware rules replaces ESLint; TypeScript 7 is the only TypeScript

The frontend is linted by [oxlint](https://oxc.rs) with `--type-aware` (tsgolint, stable since July 2026, built on the TypeScript 7 Go compiler). ESLint and typescript-eslint are not used. Type-checking runs on TypeScript 7 (`tsgo`), the only TypeScript version in the repo. Formatting is Biome's formatter (linter off); Markdown is formatted by Prettier. Module boundaries are dependency-cruiser's job, not the linter's.

Decided in [Quality gates that block a PR](https://github.com/florianck/amber-row/issues/8). The owner wants the fastest native tools as long as no needed feature is lost. The research behind it is `docs/research/frontend-lint-and-format-tooling.md`.

- **Biome as linter was rejected.** Its type-aware rules are mostly nursery, the `no-unsafe-*` family is missing, there are no TanStack Query rules, and `biome-ignore` cannot be forbidden.
- **ESLint + typescript-eslint was rejected.** typescript-eslint does not support TypeScript 7 yet, so it would pin the repo to TypeScript 6, and it is roughly 10–18× slower on type-aware rules.
- **oxlint covers the rest natively**: typescript-eslint's type-checked rules (59 of 61), react-hooks including the React Compiler rules, jsx-a11y, vitest. `@tanstack/eslint-plugin-query` (`recommended-strict`, including `prefer-query-options`) and eslint-plugin-playwright load as JS plugins.

## Consequences

- **Accepted loss:** JS plugins get no type information, so TanStack's type-aware rules (`no-void-query-fn`, likely `no-rest-destructuring`) do nothing. `strict` TypeScript and explicit return types cover most of it. Revisit when oxlint JS plugins receive type information.
- oxlint has no `noInlineConfig`. A small repo check rejects `oxlint-disable`, `eslint-disable`, `biome-ignore` and `@ts-*` suppression comments, in the pre-commit hook and in CI.
- Project-specific rules are written as oxlint JS plugins in `lint-rules/`, each with the reason in its message.
- Amends ADR-0006: `prefer-query-options` is enforced through oxlint's JS plugin, and the drift check's final step is `tsgo --noEmit`.
- Tailwind classes are not sorted automatically: Biome's formatter has no equivalent of `prettier-plugin-tailwindcss`. Switch formatters only if that ever matters more than speed.
