# Router choice: TanStack Router or React Router (researched 2026-11-29)

Question: which router is best practice for the Amber Row frontend? The frontend is a client-side Vite SPA/PWA served as static files by the ASP.NET Core container: no Node server, no SSR. Server state lives in TanStack Query 5.108 `queryOptions` factories, with route loaders calling `queryClient.query(...)` (ADR-0006). Client state lives in Zustand. Tooling is strict TypeScript 7 (`tsgo`), type-aware oxlint with `no-default-export`, and dependency-cruiser deep-module rules (ADR-0007). The candidates are TanStack Router and React Router in declarative, data or framework mode. The owner has always used React Router and will switch only for real arguments. Sub-questions: file-based or code-based routes, and how thin a route file should be.

Sources:

- npm registry metadata (`npm view … dist-tags time peerDependencies`), 2026-11-29.
- React Router: `CHANGELOG.md` and `docs/` from the `remix-run/react-router` `main` branch (raw GitHub).
- TanStack Router: `docs/router/**` from the `TanStack/router` `main` branch (raw GitHub), plus the published `@tanstack/react-router@1.170.46` tarball (`npm pack`).

tanstack.com, reactrouter.com, the GitHub API and api.npmjs.org (download counts) were blocked by the session network. "(verify)" = not confirmed from a primary source.

## Verdict

**Use TanStack Router (v1, file-based, `autoCodeSplitting`), without TanStack Start.** Keep route files thin: each one is the URL contract for one page and delegates the UI to a feature module.

The real arguments, in order of weight for this repo:

1. **Wrong links are compile errors, everywhere.** With the router registered once through `Register`, every `<Link to>`, `navigate()`, path param and search param in the app is checked by `tsgo`. React Router's best case is framework mode: it types a route's own params and loader data, and links only through an opt-in `href()` helper. Search params are never typed. Data and declarative mode type none of it. In a software factory where agents write the links, this is the difference between a red CI run and a broken QR-code page in production.
2. **It is built for the exact architecture ADR-0006 already chose.** TanStack's own docs and its shipped agent skill show `context.queryClient.query({ ...opts, staleTime: 'static' })` in the loader plus `useSuspenseQuery` in the component: the 5.102+ API the repo already uses. React Router has no first-party Query integration. Its loaders do not know the QueryClient's types, and in data mode loader data is typed by hand.
3. **It fits the lint and module rules with no exceptions to the code rules.** Route files export a named `Route`, so `no-default-export` needs no exception. React Router framework mode requires a `default` export per route module. Features can read route state through `getRouteApi('/path')` without importing route files, which keeps dependency-cruiser's direction clean.
4. **SPA is its home turf.** TanStack Router is a client router first. React Router's typed mode (framework) is a framework with an SSR build step even in SPA mode. Its SPA mode still renders the root route on the server at build time and requires `@react-router/node` and SSR-safe code.

What React Router still wins: familiarity for the owner, a larger installed base (verify, download counts unreachable), a formal future-flag process with planned yearly majors, and `<Form>`/actions, which Amber Row does not need because mutations live in `mutationOptions`. None of these outweighs (1) for an agent-written codebase.

**Do not adopt TanStack Start.** It is stable and has an SPA mode, but its value is server functions, SSR and streaming. Amber Row's server is ASP.NET Core, so Start would only add a build layer.

## Current versions (npm, 2026-11-29)

| Package                   | `latest`  | Published  | Notes                                                                                                                         |
| ------------------------- | --------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `@tanstack/react-router`  | 1.170.46  | 2026-10-22 | peer `react >=18 \|\| >=19`, engines `node >=20.19`. Still v1, no v2 dist-tag (only `pre`, `alpha`, `beta`).                  |
| `@tanstack/router-plugin` | 1.170.0   | 2026-11-28 | peer `vite >=6`, `@tanstack/react-router ^1.170.46`                                                                           |
| `@tanstack/router-cli`    | 1.168.1   |            | `tsr generate` for CI (see below)                                                                                             |
| `@tanstack/react-start`   | 1.170.0   | 2026-11-28 | Docs: "TanStack Start is stable" with a "Migrate from the Release Candidate" guide (`docs/start/framework/react/overview.md`) |
| `react-router`            | **8.5.3** | 2026-11-24 | v8.0.0 shipped 2026-06-17; v7 still patched (`version-7` = 7.18.7, same day)                                                  |
| `@react-router/dev`       | 8.5.3     | 2026-11-24 | framework-mode Vite plugin and typegen                                                                                        |

- **React Router v8** (CHANGELOG, "v8.0.0"):
  - It is "the first major release on our new planned yearly major release cadence", with v9 aimed at around May/June 2027 to track Node EOL.
  - It needs Node 22.22+, React 19.2.7+ and Vite 7+, and is ESM-only.
  - It removes `react-router-dom` and makes all `future.v8_*` flags the default (middleware always on, `splitRouteModules` on by default).
  - The repo's TypeScript tooling moved to TypeScript 6. TS 7 / `tsgo` support for typegen output is not stated (verify).
- **TanStack Router** has stayed on v1 since 1.0.0 (2023-12-23): 949 stable releases on npm. Releases per month dropped from 20–50 (late 2025 to early 2026) to 2–14 (June to October 2026), from npm `time`. Its `packages/react-router/package.json` has type-test scripts for TS 5.6–5.9, `ts60` and `ts70`, so TS 7 is in the matrix.

## Comparison

### Type safety of params, search params and links

- **TanStack Router.**
  - Registering the router type once via `declare module '@tanstack/react-router' { interface Register { router: typeof router } }` types the top-level `Link`, `useNavigate`, `useParams` and so on (`guide/type-safety.md`).
  - Hooks take `from` (or `Route.useParams()`), and mismatches throw at runtime too. `strict: false` is the explicit escape hatch for shared components.
  - Search params are validated and typed per route via `validateSearch`. Standard-Schema libraries plug in directly (Zod v4 "directly use the schema", `guide/search-params.md`).
  - Path-param parsing/validation and typed route context are supported (`comparison.md`, a vendor-written table, so treat its React Router column with care).
- **React Router framework mode.**
  - `react-router typegen` emits `.react-router/types/**/+types/<route>.d.ts`, imported through `rootDirs`. That gives `Route.LoaderArgs`, `Route.ComponentProps` and so on, with typed `params` and `loaderData` (`docs/explanation/type-safety.md`).
  - Links are typed only if you wrap the path in `href("/products/:id", { id })` (`docs/api/utils/href.md`). A plain `<Link to="/prodcts">` compiles.
  - No typed search params: the search-params how-to page is a hidden stub.
- **React Router data and declarative mode.** `href`, typegen and the Route Module API are framework-only (`docs/start/modes.md`, availability table). Params are `string | undefined` and loader data is cast via generics (verify exact v8 typings).

For a factory, TanStack's model is the one where an agent cannot ship an unchecked link without deliberately writing `strict: false` or a cast. A repo lint rule can ban both.

### Loaders with TanStack Query; pending and error UI

- **TanStack.**
  - The QueryClient goes into router context (`createRootRouteWithContext<{ queryClient: QueryClient }>()`, `guide/router-context.md`). Loaders call `context.queryClient.query({ ...bottleQueries.detail(id), staleTime: 'static' })` and components call `useSuspenseQuery(bottleQueries.detail(id))` (`guide/external-data-loading.md`).
  - Set `defaultPreloadStaleTime: 0` so Query, not the router's 30 s preload cache, decides freshness. The shipped skill `skills/compositions/router-query/SKILL.md` marks this **CRITICAL**, and `guide/data-loading.md` says so too.
  - Pending UI: `pendingComponent` appears after `pendingMs` (default 1 s) and stays at least `pendingMinMs` (default 500 ms), so nothing flashes. Errors go to `errorComponent`, which gets `error: unknown` in React, and missing data to `notFoundComponent` (`guide/data-loading.md`).
  - `defaultPreload: 'intent'` prefetches a route's loader, and so its queries, on hover or touch (`guide/preloading.md`).
  - `@tanstack/react-router-ssr-query` is for SSR only; this repo does not need it (`integrations/query.md`).
- **React Router data mode.**
  - `loader` / `clientLoader` can call the same `queryClient.query(...)`, but the client must be a module singleton or passed through v8's `RouterContextProvider` (middleware is always on in v8, CHANGELOG).
  - Pending UI is the global `useNavigation().state` plus `HydrateFallback`. There is no per-route delayed pending component.
  - `ErrorBoundary` / `errorElement` per route.
  - Workable, but nothing is typed end to end and there is no first-party guide for Query.

### Code splitting

- **TanStack**: `autoCodeSplitting: true` in the Vite plugin. By default it splits `component`, `errorComponent` and `notFoundComponent` into lazy chunks, and keeps the loader in the main chunk so data fetching starts at once (`guide/automatic-code-splitting.md`).
  - The one rule: **do not export** those properties from the route file, or they land in the main bundle. A route file exports only `Route`.
  - Good for the Guest Menu: the QR-code visitor downloads the root, the router and the menu chunk, not the Owner app.
- **React Router**: framework mode splits route modules automatically (`splitRouteModules` default `true` in v8). Data mode uses manual `lazy: async () => ({ Component, loader })` per route (`docs/start/data/route-object.md`).
- Bundle-size comparison: bundlephobia was unreachable (verify by building both if size becomes a concern).

### File-based vs code-based, and the tooling

- **TanStack's recommendation is file-based.** "Code-based routing is not recommended for most applications" (`routing/code-based-routing.md`). Code-based trees need `getParentRoute` on every route to keep types flowing, which is easy for an agent to get wrong (`guide/type-safety.md`, `decisions-on-dx.md`, "Why is file-based routing the preferred way").
- **Virtual file routes** (`@tanstack/virtual-file-routes`, `routing/virtual-file-routes.md`) are the middle ground: one `routes.ts` maps URLs to arbitrary files with `rootRoute`, `route`, `index` and `layout`. Keep it in reserve in case the file-name conventions ever fight the folder structure. Plain file-based is enough for ~10 routes.
- **Generated `routeTree.gen.ts`** (`api/file-based-routing.md`):
  - **Its default header is `/* eslint-disable */`, `// @ts-nocheck`, `// noinspection …`.** That collides with the repo check that rejects `eslint-disable` and `@ts-*` comments (ADR-0007).
  - Two fixes: set `routeTreeFileHeader: []` so the file must type-check under strict `tsgo` (verify that it passes strict mode cleanly), or exclude exactly this path from the suppression check, like other generated files. Prefer the first.
  - Exclude it from Biome formatting and oxlint as a generated file. `enableRouteTreeFormatting` can stay on.
  - Commit it and add it to the drift check: `tsr generate` (router-cli) → `git diff --exit-code` → `tsgo --noEmit`, mirroring ADR-0006's API-client drift check.
- **no-default-export**:
  - TanStack route files use `export const Route = createFileRoute('/menu/$cabinetId')({ … })`, a named export, so no exception is needed.
  - React Router framework mode requires `export default function Component` per route module (`docs/start/framework/route-module.md`, "Component (`default`)"), so it would need a lint override for `app/routes/**`. React Router data mode has no such constraint.
- **dependency-cruiser**: `src/routes/` is a framework convention, not a deep module, so it gets its own rules:
  - only `routeTree.gen.ts` may import `src/routes/**`
  - route files may import only feature entry points and `shared`
  - features never import route files; they use `getRouteApi('/path')` (`guide/code-splitting.md`) or receive params as props
  - links stay type-checked across module boundaries through `Register`, without imports
- **oxlint**: `@tanstack/eslint-plugin-router` (1.162.0) has one rule, `create-route-property-order`. It matters because property order affects inference (`eslint/create-route-property-order.md`). It is syntactic, so it should work as an oxlint JS plugin like the Query plugin (verify).
- **File names** like `__root.tsx`, `$cabinetId.tsx` and `_owner.tsx` break any file-naming lint rule; exempt `src/routes/**` from it.
- **5,000-token limit / `max-lines-per-function` 50**: thin route files (below) stay far under both. Only the generated tree grows, and it is excluded.

### PWA / offline

Neither router decides this; both are client routers behind the same setup:

- ASP.NET Core serves `index.html` as the SPA fallback (`MapFallbackToFile`, verify in the backend ticket).
- `vite-plugin-pwa` 2.0.0 (peer `vite` up to 8) precaches the built chunks, with `navigateFallback` to `index.html`.

Two router-related points:

- With code splitting, every lazy chunk must be in the precache manifest. The default glob covers `**/*.js` (verify in the PWA ticket).
- After a deploy, an open tab may request a chunk that no longer exists. Handle it in the root `errorComponent` with a reload, whichever router is used.

React Router framework SPA mode additionally pre-renders the root at build time. That makes the shell non-empty, but it forces SSR-safe root code. TanStack serves a normal Vite `index.html`, and a static, CSS-only loading shell in `index.html` gives the same first-paint benefit.

### Maturity, maintenance, breaking changes

- **React Router**:
  - Majors: v6 (2021), v7 (Nov 2024, Remix merged in), v8 (Jun 2026). Yearly majors are now policy, so plan an upgrade every year.
  - Breaking changes are staged behind future flags first (`docs/community/api-development-strategy.md`). Unstable flags ship in patch releases and must not be used in production.
  - Open governance since 2025 (CHANGELOG v8.0.0).
  - The previous major keeps getting patches (7.18.7 on 2026-11-24).
- **TanStack Router**:
  - One major for ~3 years and a high release rate. In practice, API refinements have landed in v1 minors, not majors. One example: the Vite plugin export renamed from `TanStackRouterVite` to `tanstackRouter` (verify the exact version).
  - Pin exact versions, as ADR-0006 does for the generator, and upgrade deliberately.
  - No v2 is announced on npm.
- **Risk read**:
  - React Router is the safer bet on organisational continuity.
  - TanStack Router is the better-typed product. Its maintainers ship it alongside TanStack Query, which the repo already depends on, and test it against TS 7.

### AI agents

- **Both ship agent skills.**
  - React Router: `.agents/skills/react-router/SKILL.md`, which `create-react-router` installs since v8.1.0. It first makes the agent "identify the mode", because Framework/Data/Declarative patterns get mixed up.
  - TanStack: `skills/` inside the npm package, including `router-query` and `migrate-from-react-router`.
- **Mode confusion is a real React Router hazard.** Training data spans v5 `Switch`, v6 `react-router-dom`, v6.4 data routers, Remix and v7/v8 framework mode. TanStack has one API surface, mostly written for file-based routing (`routing/file-based-routing.md`).
- **The decisive factor is the feedback loop.** In TanStack, a renamed route breaks every `Link` and `navigate` that points at it at compile time. In React Router, only `href()` call sites break, and only in framework mode. Agents fix red builds well and miss silent string mismatches badly.
- **Known agent pitfalls with TanStack**, each worth a check:
  - exporting `component` from a route file, which silently defeats code splitting
  - forgetting `defaultPreloadStaleTime: 0`
  - using `strict: false` or `as` to silence route typing (ban both outside an allow-list)
  - hand-editing `routeTree.gen.ts` (the drift check catches it)

## File-based or code-based here?

**File-based.** It is the documented default, keeps types flowing without `getParentRoute` bookkeeping, generates code splitting for free, and is what the TanStack skills and docs assume, so agents have the most examples to draw on. The folder tree then _is_ the URL map, which suits a codebase where the code documents itself. Switch to virtual file routes only if a real conflict with the module layout appears.

## How thin should a route file be?

A route file is the page's **URL contract and data wiring**, nothing else:

- the path
- `validateSearch` (if any)
- `params` parsing (e.g. GUID check)
- `beforeLoad` guards
- a `loader` that only calls `context.queryClient.query(...)` with feature `queryOptions`
- `pendingComponent` / `errorComponent` / `notFoundComponent` references
- a `component` that reads `Route.useParams()` and renders one feature page component with plain props

There is no markup, state, mutation, i18n text or business logic. Aim for under ~30 lines.

The feature page receives `cabinetId: string`, not router hooks, so it is unit-testable without a router. Typed `<Link>` inside features is fine because it needs no import from `routes/`.

## Sketch for this repo

Route names follow ADR-0005; non-Menu paths are illustrative.

```
frontend/src/
├── main.tsx               # createRouter({ routeTree, context: { queryClient },
│                          #   defaultPreload: 'intent', defaultPreloadStaleTime: 0 }),
│                          # Register declaration, QueryClientProvider, RouterProvider
├── routeTree.gen.ts       # generated by @tanstack/router-plugin, committed, drift-checked
├── routes/
│   ├── __root.tsx         # createRootRouteWithContext<{ queryClient }>; app shell, default
│   │                      #   error (incl. stale-chunk reload) and not-found components
│   ├── index.tsx          # redirect to /cabinets
│   ├── login.tsx          # validateSearch: { redirect?: string }
│   ├── register.tsx
│   ├── menu.$cabinetId.tsx  # Guest Menu, public, permanent URL (ADR-0005); own chunk
│   ├── _owner.tsx         # pathless layout: beforeLoad -> queryClient.query(authQueries.me()),
│   │                      #   redirect to /login if signed out; Owner navigation
│   └── _owner/
│       ├── cabinets.index.tsx        # Cabinet list
│       ├── cabinets.$cabinetId.tsx   # Cabinet with its Bottles
│       └── bottles.$bottleId.tsx     # Bottle page (Bottle id only: Bottles move)
├── cabinets/  bottles/  menus/  auth/   # feature deep modules: queries, pages, components
└── shared/
```

Example of the intended thinness:

```tsx
export const Route = createFileRoute("/menu/$cabinetId")({
  loader: ({ context, params }) =>
    context.queryClient.query({
      ...menuQueries.detail(params.cabinetId),
      staleTime: "static",
    }),
  pendingComponent: MenuPending,
  errorComponent: MenuError,
  component: MenuRoute,
});

function MenuRoute() {
  const { cabinetId } = Route.useParams();
  return <MenuPage cabinetId={cabinetId} />;
}
```

`MenuPage`, `MenuPending` and `MenuError` come from the `menus` feature entry point. `staleTime: 'static'` in the loader only guarantees data before render. `useSuspenseQuery` inside `MenuPage` keeps normal freshness (see `tanstack-query-key-patterns.md`).

## Follow-ups when adopting

- An ADR "TanStack Router, file-based" that records the rejected React Router modes and the reasons above.
- Plugin config: `tanstackRouter({ target: 'react', autoCodeSplitting: true, routeTreeFileHeader: [] })` placed before `@vitejs/plugin-react`, as `installation/with-vite.md` requires.
- Repo checks:
  - no exported `component`/`loader` in `src/routes/**`
  - `strict: false` only in an allow-list
  - dependency-cruiser rules for `routes/`
  - drift check for `routeTree.gen.ts`
