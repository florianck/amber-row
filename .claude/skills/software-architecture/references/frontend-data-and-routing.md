# Frontend data layer, API client, routing, component library

Versions are as of late November 2026 (npm registry); re-check before quoting them.

## Query layer (TanStack Query v5)

| Option | Serves | Costs |
| --- | --- | --- |
| **Query factory per feature**: key-only prefixes (`all`, `lists()`, `details()`) for fuzzy invalidation, leaves returning `queryOptions({ queryKey, queryFn })`; `mutationOptions` beside it with invalidation via `context.client` | key and fetcher never drift; one object works in components _and_ route loaders | ~20 hand-written lines per feature |
| Key-array factory + separate fetchers (2021 pattern) | familiar | key and `queryFn` can drift |
| Custom hooks wrapping `useQuery` (`useOrders()`) | hides Query from components | a hook cannot be used in a route loader; `Partial<UseQueryOptions>` parameters widen `data` to `unknown` |
| Generated hooks (from the OpenAPI generator) | zero hand-written code | caching and invalidation decided by a template, not reviewed code |

Sources: TkDodo, [The Query Options API](https://tkdodo.eu/blog/the-query-options-api) ("Separating QueryKey from QueryFunction was a mistake") and [Creating Query Abstractions](https://tkdodo.eu/blog/creating-query-abstractions) (2026: "Since v5, my preferred way to create Query abstractions is not with custom hooks anymore but with `queryOptions`"); the ESLint rule `@tanstack/query/prefer-query-options` enforces the leaf half. `queryClient.query()` (5.102) replaces the deprecated `fetchQuery`/`prefetchQuery`/`ensureQueryData`; `mutationOptions` since 5.82.

Rules that prevent the usual bugs:

- Each feature owns one root key; register the union through Query's `Register` so collisions fail the type check.
- One key, one `queryFn`: every key comes from the factory entry that owns it.
- Put ids in keys in the order they scope invalidation (list keys include the parent id before filters; detail keys use the globally unique id only, so a moved entity leaves no stale detail).
- Derived resources (a summary built from items) need explicit invalidation; fuzzy matching on the items' root will not reach them.
- Keys hold serializable values only; pass the abort `signal` into the request.
- The current user is server data (one `queryOptions` entry, long `staleTime`, `retry: false`). Login seeds or invalidates it; logout calls `queryClient.clear()`.
- Use `skipToken` for "no id yet" rather than `enabled: false`.

## Generated API client

| Option | Serves | Costs |
| --- | --- | --- |
| **Generate transport only** (models + request functions), hand-write the query layer | caching decisions in reviewed code; generator replaceable | the query layer is hand-written and tested |
| **Generate transport + TanStack hooks/options** | least code | template-made cache decisions; harder to swap generators |
| **Hand-written client** | full control | drifts from the backend silently |

Generators seen (Nov 2026): **Orval** 8 (semver, weekly; React Query output with `queryOptions`, keys, mutations; optional MSW mocks and Zod), **@hey-api/openapi-ts** (pre-1.0, breaking minors; TanStack plugin), **swagger-typescript-api** 13 (transport only, modular output per tag, `--single-http-client`), Kubb, openapi-typescript + openapi-react-query, Kiota (TypeScript still preview, no TanStack output). The generated fetch client of swagger-typescript-api throws its `HttpResponse` on non-OK; map it to one app error type in one place.

**Drift check** (no generator has a `--check` flag): commit the spec and the generated client; CI runs backend build (emits OpenAPI) → generate → `git diff --exit-code` → frontend type check. .NET 9+ emits the document at build time with `Microsoft.Extensions.ApiDescription.Server`; startup runs during the build, so guard secrets-dependent registration ([ASP.NET Core OpenAPI docs](https://raw.githubusercontent.com/dotnet/AspNetCore.Docs/main/aspnetcore/fundamentals/openapi/aspnetcore-openapi.md)). Tag each endpoint with one resource tag first so generated modules align with features.

**Trigger for generation:** any client of a typed backend that changes. **When NOT:** a throwaway prototype, or an API you do not own and that has no reliable spec.

## Routing (client-side SPA served by ASP.NET Core)

| Option | Serves | Costs |
| --- | --- | --- |
| **TanStack Router v1, file-based, `autoCodeSplitting`** | every `Link`, `navigate`, path and search param type-checked after one `Register`; search params validated per route; loaders call `context.queryClient.query(...)` as its docs show; named `Route` export | generated `routeTree.gen.ts` (commit and drift-check it; set `routeTreeFileHeader: []` if suppression comments are banned); high release rate on v1, pin versions |
| **React Router framework mode** | typed route params and loader data via typegen; organisational continuity; future-flag process | links typed only through `href()`; search params untyped; default export per route; SSR build step even in SPA mode; yearly majors (v8 June 2026) |
| **React Router data/declarative mode** | familiar, no build plugin | params and loader data untyped |

Source: TanStack Router `docs/router/**`, React Router `CHANGELOG.md` and `docs/` (both from GitHub `main`, Nov 2026). **Tipping drivers:** agent-written code and long lifespan favour compile-time-checked links (TanStack); owner familiarity and SSR needs favour React Router. **When NOT TanStack Start / a meta-framework:** the server is ASP.NET Core; Start's value is server functions and SSR.

TanStack specifics worth a check: set `defaultPreloadStaleTime: 0` so Query decides freshness; a route file exports only `Route` (an exported `component` silently lands in the main bundle); ban `strict: false` and casts outside an allow-list; handle a stale chunk after deploy in the root `errorComponent` with a reload.

**Thin route files:** path, `validateSearch`, param parsing, `beforeLoad` guards, a loader that preloads feature `queryOptions`, pending/error/not-found references, and a component rendering one feature page with plain props. No markup, state or business logic; about 30 lines. Feature pages take params as props, so they test without a router.

## Component library

| Option | Serves | Costs |
| --- | --- | --- |
| **Owned source: shadcn/ui on Base UI (default since July 2026) or Radix, Tailwind v4** | total restyle; tokens as CSS variables; small bundle; upgrades by `shadcn add --diff` review | you own and maintain the copied code |
| **Headless: React Aria Components** | best accessibility and i18n inputs | every component styled from zero |
| **Styled library: MUI, Mantine** | fastest to a working UI | the library's look shows through a bespoke design; MUI's Emotion runtime cost |

**Tipping drivers:** a bespoke visual identity favours owned source; heavy accessibility or locale-rich inputs favour React Aria; an internal admin tool favours a styled library.

## Review signals

- Inline `queryKey` arrays and `queryFn`s at call sites; two `queryFn`s under one key.
- Mutations that invalidate nothing or everything; logout without clearing the cache.
- Hand-edited generated files; no drift check between backend spec and client.
- Untyped links or search params parsed by hand.
- Fat route files with markup and state; features importing route files.
