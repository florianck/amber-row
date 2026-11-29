# Component library and OpenAPI client generator (researched 2026-11-29)

Question (issue #7): which React component library suits Amber Row (full restyle to a dark, amber, classic-serif look; accessible; PWA/mobile-friendly; long-lived), and which OpenAPI generator best produces TanStack Query v5 code from the ASP.NET Core (.NET 10) OpenAPI document, with a CI check against drift.

Method and caveats: the session network blocked the vendor doc sites (shadcn, MUI, Mantine, React Spectrum, heyapi.dev, orval.dev, learn.microsoft.com, tanstack.com) and the GitHub API. Versions, release dates and peer dependencies come straight from the **npm registry** (fetched 2026-11-29); docs come from the projects' own repos via `raw.githubusercontent.com`; generator capabilities were checked in the **published npm tarballs**. Anything taken only from search snippets is marked "(verify)".

## Current baseline (npm, 2026-11-29)

| Package               | Latest                     | Published  |
| --------------------- | -------------------------- | ---------- |
| react                 | 19.3.1                     | 2026-10-14 |
| @tanstack/react-query | 5.108.4 (v5 since 2023-10) | 2026-11-23 |
| tailwindcss           | 4.3.5 (v4 since 2025-01)   | 2026-11-06 |

## Part 1: Component library

### Candidates

|                      | shadcn/ui (Base UI or Radix + Tailwind v4)                                                               | React Aria Components                                                           | Mantine                                             | MUI (Material UI)                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------- |
| Latest               | `shadcn` CLI 4.23.1 (2026-11-25); `@base-ui/react` 1.9.0 (2026-10-09); `radix-ui` 1.8.1 (2026-10-12)     | 1.22.1 (2026-10-09)                                                             | 9.8.3 (2026-11-28)                                  | 9.6.0 (2026-11-23)                                                                |
| Model                | Component source copied into our repo, styled with Tailwind; behaviour from a headless primitive library | Headless, unstyled hooks/components from Adobe                                  | Styled library, theme object + CSS modules (verify) | Styled library implementing Material Design, Emotion styling (`@emotion/*` peers) |
| Restyle to Amber Row | Total: we own every class; theme is CSS variables in `@theme`                                            | Total, but every component is styled from scratch                               | Good via theme, but starts from Mantine's look      | Hardest: Material's shape, ripple and density show through; deep theme overrides  |
| Accessibility        | Inherited from Base UI / Radix (WAI-ARIA, focus management)                                              | Best in class, incl. touch/press handling and i18n (German date/number formats) | Good                                                | Good; v9 focused on a11y defaults (verify)                                        |
| Mobile / PWA         | Tailwind responsive utilities; tiny bundle, only what we add                                             | Strong touch interactions                                                       | Fine                                                | Heavier runtime (Emotion)                                                         |
| React 19             | yes                                                                                                      | yes                                                                             | requires React ≥ 19.2                               | yes                                                                               |
| License / risk       | MIT; no runtime vendor package beyond the primitives                                                     | Apache-2.0, Adobe-backed                                                        | MIT, small core team                                | MIT core; MUI changed X pricing/licensing 2026-04-08 (verify)                     |

Also seen: **HeroUI 3** (3.2.8, built on React Aria + Tailwind v4, `react >= 19`) and **Chakra UI 3** / **Ark UI 5**; both maintained, neither beats the top two for this brief.

### Key facts

- shadcn/ui made **Base UI the default** for new projects on 2026-07-02; Radix "is not being deprecated" and every new component ships for both. "Starting something new? We recommend Base UI." `npx shadcn init -b radix` keeps Radix. Source: `shadcn-ui/ui` changelog `2026-07-base-ui-default.mdx`.
- Base UI (by the Radix authors) went 1.0 on 2025-12-11 and has shipped steadily since (npm).
- shadcn CLI v4 (2026-03-06) adds `--preset` (one code for colours, fonts, radius), and `add <component> --diff` / `--dry-run` to see upstream registry updates against our local copy. That is the upgrade path for owned components. Source: changelog `2026-03-cli-v4.mdx`.
- Current shadcn docs are Tailwind v4 only (`@theme inline`, OKLCH tokens) (verify).
- Mantine 9 requires React 19.2+ for all `@mantine/*` packages (npm peer `react ^19.2.0`; Mantine 9.0 changelog).
- MUI skipped v8 and released Material UI v9 in April 2026 to align with MUI X (verify: MUI blog).

### Recommendation: shadcn/ui on Base UI, Tailwind v4

- Amber Row's look is bespoke (dark only, amber, serif, refined) and comes from a Claude Design draft. Owning the component source with Tailwind tokens means the draft maps 1:1 onto CSS variables; nothing to fight.
- Accessibility and behaviour come from Base UI, which is stable, maintained by the Radix team, and now shadcn's default, so docs and new components target it first.
- Small footprint suits a mobile PWA and a Guest opening the Menu over a QR code.
- Agent-friendly: shadcn ships an agent skill and a CLI with `--diff`, which fits a factory where agents add and update components.
- Runner-up: **React Aria Components** if accessibility or rich i18n inputs (date pickers in German locale) ever outweigh build speed; it is the strongest a11y foundation but every component is styled from zero.
- Not MUI: the Material look is the opposite of "classic, refined", and Emotion adds runtime cost.

Consequences to settle in the first UI ticket:

- `src/components/ui/*` is vendored code we own: decide whether lint, mutation testing and coverage apply to it unchanged (recommended: yes for lint, exclude from mutation testing, cover via component/Playwright tests).
- Upgrades are a deliberate `shadcn add --diff` review, not a version bump.

## Part 2: OpenAPI client generator

### Candidates

|                   | Orval                                                                                                                                                                                  | @hey-api/openapi-ts                                                                                                                                      | Kiota (TypeScript)                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Latest            | 8.50.0 (2026-11-28)                                                                                                                                                                    | 0.99.0 (2026-06-22); `next` snapshot 2026-09-30                                                                                                          | `@microsoft/kiota-bundle` 1.0.0-preview.115 (2026-11-26)                                     |
| Stability         | v8 major since 2026-01-14; semver                                                                                                                                                      | pre-1.0: minors carry **BREAKING** changes (0.99.0 changelog lists four)                                                                                 | TypeScript generation still **preview** in Kiota's support table (verify)                    |
| Release cadence   | ~weekly (37 releases since 2026-06)                                                                                                                                                    | weekly until 2026-06-22, then no stable release for 5 months; only `next` snapshots until 2026-09-30                                                     | frequent previews                                                                            |
| TanStack Query v5 | Yes: `useX` hooks plus `getXQueryOptions`, `getXQueryKey`, mutation options, infinite and suspense queries, prefetch; detects v5 (`hasQueryV5`) (checked in `@orval/query` 8.x source) | Yes: plugin `@tanstack/react-query` generates `queryOptions`, `infiniteQueryOptions`, `mutationOptions`, query keys; docs label the plugin beta (verify) | **None**; you hand-write hooks around its fluent client, which violates "never hand-written" |
| Type quality      | Strong; handles OpenAPI 3.1 `type: [x, "null"]` unions (checked in `@orval/core`); optional Zod schemas and MSW mocks                                                                  | Strongest SDK typing; Zod/Valibot plugins                                                                                                                | Verbose request-builder types, runtime abstractions packages                                 |
| HTTP client       | fetch (or axios, or a custom mutator)                                                                                                                                                  | own fetch client (`@hey-api/client-fetch`)                                                                                                               | Kiota HTTP abstractions                                                                      |
| Extras            | `--mock` (MSW handlers, useful for frontend tests), Zod output, `--watch`                                                                                                              | many plugins                                                                                                                                             | multi-language                                                                               |

Also seen: `openapi-typescript` + `openapi-react-query` (last release 2026-02-11, `openapi-react-query` still 0.5.x) and **Kubb** 5 (`@kubb/plugin-react-query` 5.14.3, very active). Both viable; neither beats Orval's combination of stability and output.

### Recommendation: Orval 8 with the React Query output and fetch client

- Mature semver major with weekly releases, against hey-api's pre-1.0 breaking minors and a stalled stable line since June 2026, and Kiota's lack of TanStack output.
- Generates exactly the TanStack v5 shapes we want: query-key factories (for invalidation after mutations) and `queryOptions` (for prefetch and loaders) besides hooks.
- MSW mock generation gives test-first frontend work realistic API fakes for free.
- Pin the exact version; Renovate/Dependabot upgrades go through the full check suite.
- Re-evaluate hey-api if it ships 1.0 with a stable TanStack plugin.

## Part 3: Emitting the OpenAPI document at build time (.NET 10)

Source: `dotnet/AspNetCore.Docs`, `aspnetcore/fundamentals/openapi/aspnetcore-openapi.md`.

- Runtime document: built-in `Microsoft.AspNetCore.OpenApi` (`AddOpenApi()` / `MapOpenApi()`), since .NET 9. Default version in .NET 10 is **OpenAPI 3.1** (3.2 from .NET 11).
- Build-time document: add `Microsoft.Extensions.ApiDescription.Server` (10.0.x). `dotnet build` then runs a `GetDocument` step that launches the app's entry point **with a mock server** and writes the JSON.
- MSBuild knobs in the Api `.csproj`:
  - `<OpenApiDocumentsDirectory>…</OpenApiDocumentsDirectory>`: output folder, relative to the project file (default: output directory).
  - `<OpenApiGenerateDocumentsOptions>--file-name amber-row --openapi-version OpenApi3_1</OpenApiGenerateDocumentsOptions>`; also `--document-name`.
- Gotchas:
  - Startup code runs during the build: guard DB registration and secrets-dependent config (e.g. Neon connection, Claude API key) behind the documented entry-assembly check, or the build fails without them.
  - JSON only; YAML at build time isn't supported.
  - The .NET Terminal Logger hides generation output; use `dotnet build --tl:off` (or `-v n`) when debugging.

## Part 4: CI drift check

Commit both the spec and the generated client, so a PR shows the API change and the client change side by side (the owner reviews code), then fail CI if either is stale:

1. `dotnet build src/Api` → writes `openapi/amber-row.json` (via `OpenApiDocumentsDirectory`).
2. `npx orval --config orval.config.ts` → regenerates `web/src/api/generated/**`.
3. `git diff --exit-code -- openapi/ web/src/api/generated/` → red if the committed spec or client differs from what the code produces.
4. `tsc --noEmit` on the frontend → red if a spec change broke a caller.

Neither Orval nor hey-api has a dedicated `--check` flag (no such option in the Orval 8.50 CLI; hey-api has `--dry-run`), so the `git diff --exit-code` pattern is the check. Optionally add an OpenAPI breaking-change diff (e.g. `oasdiff`) against `main` later.

## Sources

- npm registry metadata, fetched 2026-11-29: `react`, `@tanstack/react-query`, `tailwindcss`, `shadcn`, `@base-ui/react`, `radix-ui`, `react-aria-components`, `@mantine/core`, `@mui/material`, `@heroui/react`, `@chakra-ui/react`, `@ark-ui/react`, `orval`, `@orval/query`, `@orval/core`, `@hey-api/openapi-ts`, `@microsoft/kiota-bundle`, `openapi-typescript`, `openapi-react-query`, `@kubb/plugin-react-query` (https://registry.npmjs.org/&lt;name&gt;)
- Published tarballs inspected: `@orval/query` 8.50.0, `@orval/core` 8.50.0, `orval` 8.50.0 (CLI options), `@hey-api/openapi-ts` 0.99.0
- https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/changelog/2026-07-base-ui-default.mdx
- https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/content/docs/changelog/2026-03-cli-v4.mdx
- https://raw.githubusercontent.com/hey-api/hey-api/main/packages/openapi-ts/CHANGELOG.md
- https://raw.githubusercontent.com/hey-api/hey-api/main/README.md
- https://raw.githubusercontent.com/orval-labs/orval/master/README.md
- https://raw.githubusercontent.com/dotnet/AspNetCore.Docs/main/aspnetcore/fundamentals/openapi/aspnetcore-openapi.md
- (verify, search snippets only) https://mantine.dev/changelog/9-0-0, https://mui.com/blog/introducing-mui-v9/, https://learn.microsoft.com/openapi/kiota/support, https://ui.shadcn.com/docs/tailwind-v4, hey-api TanStack Query plugin docs (beta label)
