# React application architecture and slicing (researched 2026-11-29)

Question: what is the current best-practice architecture for a React 19 SPA/PWA like Amber Row, and how should it be sliced? It compares feature-based (bulletproof-react), Feature-Sliced Design (FSD) and colocated/route-based structures against the repo's fixed deep-module rules. A module's root files are its entry points and every subfolder is private. Tests import only entry points. There are no cycles except type-only ones, no barrels and no default exports, every module has tests, and the token and function limits apply. It also covers where queries, mutations, stores, routes, shared UI, i18n, the generated client, providers, MSW and test utilities go. Context: ADR-0006, ADR-0007, `tanstack-query-key-patterns.md`.

Sources were read as raw files from the projects' GitHub repos: alan2207/bulletproof-react (`docs/*.md`, `apps/react-vite`), feature-sliced/documentation (`src/content/docs/docs/reference/{layers,public-api}.mdx`, `guides/tech/with-react-query.mdx`), TanStack/router (`docs/router/**`), TanStack/query (`docs/framework/react/guides/testing.md`), TkDodo/blog (`content/posts/*/index.mdx`), pmndrs/zustand (`docs/learn/guides/*`, `docs/reference/migrations/migrating-to-v5.md`), reactjs/react.dev (`src/content/learn/react-compiler/*`), shadcn-ui/ui (`apps/v4/content/docs/(root)/components-json.mdx`), sverweij/dependency-cruiser (`doc/rules-reference.md`), i18next/i18next-gitbook (`overview/typescript.md`) and remix-run/react-router (`docs/start/framework/route-module.md`). Versions come from the npm registry. The GitHub API was blocked, so last-commit dates are unknown. "(verify)" = not confirmed from a primary source.

## Verdict

**Use feature-based slicing in the bulletproof-react style, tightened by the deep-module rules. Do not adopt FSD. Keep routes thin, in TanStack Router flat files inside `app/`.**

1. **Feature-based, three tiers: `app` → `features/*` → shared modules (`components`, `i18n`, `api`, `apiClient`).** Code flows one way. Each feature is one deep module: a few root entry files, everything else in a private `lib/`. This is bulletproof-react's "shared → features → app" rule. Here it is enforced by dependency-cruiser instead of `import/no-restricted-paths`.
2. **FSD is rejected.** Its public API is an `index.ts` barrel ("In practice, it's usually implemented as an index file with re-exports", `public-api.mdx`), which the no-barrel rule forbids. Its entities/features split would put every domain term (Bottle, Cabinet) in two slices. The guide itself now discourages the widgets layer and has deprecated processes. Too much ceremony for five features.
3. **Pure route colocation is rejected as the main axis.** Route folders follow URLs, not domain modules: `/bottles/$bottleId` and `/cabinets/$cabinetId` both need Bottle code. Routes are composition only: a loader plus a component that assembles feature entry points.
4. **Cross-feature imports are allowed only into another feature's `*Queries.ts`**, i.e. its query factory, for invalidation. They must be acyclic at folder level. UI from two features is composed in routes.
5. **State placement: server data in TanStack Query, shareable view state in the URL, form and UI state in components.** Zustand is only for client state that outlives a component subtree and has no URL meaning. Expect zero or one store at first, owned by a feature and not global.
6. **React Compiler 1.0 is on.** New code has no `memo`, `useMemo` or `useCallback` except as a documented escape hatch.
7. **Pending decision, not yet in an ADR:** the router. TanStack Router is recommended (see "Routing").

## Comparison

|                    | bulletproof-react                                                                                                          | Feature-Sliced Design                                                                                  | Route-colocated                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Axis               | `app/`, `features/<x>/{api,components,hooks,stores,…}`, shared `components/ lib/ hooks/ stores/ testing/`                  | 7 layers (app, processes (deprecated), pages, widgets, features, entities, shared) × slices × segments | Folder per route; `-`-prefixed colocated files (TanStack Router)                 |
| Public API         | Direct file imports; barrels discouraged because they hurt Vite tree-shaking (`project-structure.md`)                      | `index.ts` per slice, plus `@x` cross-import files                                                     | None                                                                             |
| Cross-slice        | "It might not be a good idea to import across the features. Instead, compose different features at the application level." | Only strictly lower layers; same-layer only via `@x`                                                   | Free                                                                             |
| Fit with our rules | Good. Its feature folder's segment subfolders map to our private `lib/`, and its entry points become root files            | Conflicts (barrels, layers vs. root-entry convention)                                                  | Weak (no domain modules; route subfolders collide with "subfolders are private") |
| Currency           | Docs current; `react-vite` code dated (React 18.3, Zustand 4.5, Vite 5)                                                    | Maintained; query factories in `entities/*/api` or `shared/api`                                        | Supported by TanStack Router                                                     |

Bulletproof's query code already uses `queryOptions` + thin hooks (`features/discussions/api/get-discussions.ts`). TkDodo has since dropped the hook wrappers: "my preferred way to create Query abstractions is not with custom hooks anymore but with `queryOptions`" (Creating Query Abstractions, 2026-02-23). We follow TkDodo.

## Where each concern lives

### Generated client and the hand-written HTTP setup

- `src/apiClient/` holds **only generated files**: `http-client.ts`, `data-contracts.ts` and one route class per tag. That keeps the ADR-0006 drift check (`git diff --exit-code`) clean, and the generator can wipe the folder. It is exempt from the token limit and from the module-tests check. Lint and type-check still run.
- `src/api/` is hand-written. `api.ts` creates the single configured `HttpClient` (base URL, `credentials: 'include'`) and exports one instance per route class (`bottlesApi`, …). `appError.ts` maps `HttpResponse` to the one app error type (ADR-0006). `queryRegister.ts` is the `declare module '@tanstack/react-query'` `Register` (root-key union, `defaultError`). (bulletproof `api-layer.md`: one client instance).
- Rule: only `api/` imports `apiClient/` runtime code. Features may import `apiClient/data-contracts` **types** only.

### Queries and mutations

- Per feature, two root entry files: `bottleQueries.ts` (query factory: key-only prefixes plus `queryOptions` leaves) and `bottleMutations.ts` (`mutationOptions` with `mutationKey` and invalidation through `context.client`). This is the shape already accepted in ADR-0006. FSD likewise keeps the factory with the entity ("query factory with keys and functions") and advises "it is not recommended to mix mutations with queries". Bulletproof colocates them in `features/x/api/`.
- No `useBottles()` wrapper hooks. Components call `useQuery(bottleQueries.list(…))` / `useMutation(bottleMutations.create())`, and route loaders call `queryClient.query({...opts})`. (TanStack Router `external-data-loading.md` uses `queryClient.query({ ...postsQueryOptions, staleTime: 'static' })`.)
- **Cross-feature invalidation:** `bottleMutations.ts` imports `menuQueries` from `features/menus/menuQueries.ts` and invalidates `menuQueries.detail(cabinetId).queryKey`. This is the only allowed kind of cross-feature edge. It brings in keys and a fetcher, never UI. The allowed direction is declared, e.g. bottles → menus and bottles → cabinets (if Cabinet summaries show counts), cabinets → menus. A reverse edge is a folder-level cycle and fails dependency-cruiser.
- `app/queryClient.ts` creates the `QueryClient`; features use `context.client` instead.

### Client state: Zustand vs URL vs Query vs component

| State                                     | Home                      | Amber Row examples                                                                                               |
| ----------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Server data, including the session        | TanStack Query            | Bottles, Cabinets, Menu, `authQueries.me()`, Autofill allowance                                                  |
| Shareable or bookmarkable view state      | URL path or search params | Selected Cabinet (`/cabinets/$cabinetId`), Bottle (`/bottles/$bottleId`), list filters (category, show Finished) |
| Form input                                | Component or form state   | Bottle form, Autofill review before saving                                                                       |
| Transient UI                              | `useState`                | Open dialog, active tab                                                                                          |
| Client state across routes, not shareable | Zustand, per feature      | Candidates only: a multi-step Autofill draft that must survive navigation; persisted UI preferences              |

- TanStack Router: search params are "a form of global state living inside of the URL", JSON-first and validated per route with `validateSearch` (Zod or any validator) (`guide/search-params.md`). So filters belong there, not in a store.
- TkDodo: do not copy server data into another store. Query "is a proper, real, global state manager… resist the urge to sync server data to a different state manager" (React Query as a State Manager).
- Bulletproof: "localize the state as closely as possible to the components that require it. Avoid unnecessarily globalizing" (`state-management.md`).
- **Zustand shape** (TkDodo, Working with Zustand): many small stores, export only custom hooks, atomic selectors, actions in a separate `actions` object, actions modelled as events. The Zustand docs' flux guide instead says "Your applications global state should be located in a single Zustand store", with slices. We follow TkDodo because a per-feature store fits feature modules. If a store needs initial values from props or must be isolated per test, use `createStore` + React Context (TkDodo, Zustand and React Context). That avoids Zustand's global `__mocks__` reset mock.
- Placement: a store used only inside its feature goes in `features/x/lib/`. It becomes a root entry only when another module needs it. No top-level `stores/` folder.
- Zustand 5 requires stable selector outputs. Object or array selectors need `useShallow` (`migrating-to-v5.md`). The compiler does not change this (verify).

### Routes, pages and app shell

- `src/app/` is the composition root: `main.tsx`, `App.tsx` (providers: `QueryClientProvider`, `RouterProvider`, i18n), `router.ts` (`createRouter`, `Register`), `queryClient.ts`, `i18n.ts` (registers every namespace), `AppShell.tsx`, `styles.css` (Tailwind v4 `@theme`), the generated `routeTree.gen.ts`, and `routes/`.
- `app/routes/` uses **flat file routes** (`_owner.cabinets.$cabinetId.tsx`), so the folder has no subfolders. Each file is `export const Route = createFileRoute(...)({ loader, validateSearch, component })`. That is a named export, so the no-default-export rule holds. React Router's framework-mode route modules are built on `export default` (`route-module.md`), which this rule forbids.
- The router is configured with `routesDirectory: src/app/routes`, `generatedRouteTree: src/app/routeTree.gen.ts`, `autoCodeSplitting: true` and `routeFileIgnorePattern` covering `tests`. `routeFileIgnorePattern` is a regex option (`api/file-based-routing.md`); the exact pattern is (verify).
- Route files are tiny: params → loader preloads queries → render feature components. Pages are not a separate layer; a "page" is the route file plus the feature component it renders. The auth guard is a pathless `_owner.tsx` with `beforeLoad` that calls `queryClient.query(authQueries.me())`.
- The Menu route `menu.$cabinetId.tsx` is permanent (ADR-0005).

### Shared UI (shadcn/ui on Base UI)

- `src/components/` holds the shadcn sources and the few generic Amber Row components (no domain logic). Set the `components.json` aliases to `"ui": "#components"` and `"utils": "#components/cn"`, so generated files land at the module root (entry points) instead of a private `ui/` subfolder. Accepting those exact values is (verify).
- shadcn now recommends `package.json#imports` (`"#components/*": "./src/components/*.tsx"` with `resolvePackageJsonImports`) for single-package apps (`components-json.mdx`). Use `#`-imports for cross-module imports. Whether dependency-cruiser resolves `#imports` via its enhanced-resolve config is (verify); fall back to tsconfig `paths`.
- Domain-specific pieces (BottleCard) live in their feature's `lib/`.

### i18n

- `src/i18n/`: `createI18n(resources)`, the `common.de.json` namespace and helpers. Feature strings are colocated as `features/bottles/bottles.de.json`. The namespace equals the feature's query root key.
- `app/i18n.ts` assembles the namespaces, and `app/i18next.d.ts` declares `CustomTypeOptions.resources`, so `t('bottles:…')` keys are type-checked (`overview/typescript.md`; the selector API since i18next v25.4 is opt-in). Features call `useTranslation('bottles')` from react-i18next. They need no import of `app`, because the typing is global augmentation.

### Tests, MSW and test utilities

- Each module has `tests/` and imports only its entry points.
- MSW handlers are colocated per feature as a **test-only entry file**, `features/bottles/bottleHandlers.ts`. It is built from `apiClient/data-contracts` types (ADR-0006; MSW 3.0.8 is current, API changes vs 2.x are (verify)). (Bulletproof centralises them in `testing/mocks/handlers/`; colocating keeps a feature removable.)
- `src/testing/` holds generic infrastructure only: `server.ts` (`setupServer`), `renderWithProviders.tsx`, `createTestQueryClient.ts` (`retry: false`, one client per test, as the TanStack testing guide requires for isolation) and `setup.ts` for Vitest. It may import `app/` entry points to render the real router and i18n. Nothing in production code imports it.
- Route-level integration tests go in `app/tests/` (render `App` with memory history, as bulletproof does). Playwright: `ClientApp/e2e/`.

## React Compiler

- React Compiler 1.0 (`babel-plugin-react-compiler` 1.0.0). In Vite, set it up with `@vitejs/plugin-react` ≥ 6 `reactCompilerPreset()` through `@rolldown/plugin-babel`; plugin-react 6 removed the inline `babel` option (`installation.md`). Current: `@vitejs/plugin-react` 6.3.0, Vite 8.4.0.
- react.dev: "For new code, we recommend relying on the compiler for memoization and using `useMemo`/`useCallback` where needed to achieve precise control", e.g. for a value used as an effect dependency. Consequences:
  - Ban `memo` outright with a lint rule (no documented escape-hatch use).
  - Keep `useMemo`/`useCallback` allowed, but reviewer-checked. A ban has no escape hatch, because suppression comments are forbidden.
  - Inline callbacks and `select` functions need no manual stabilising.
- Rules of React are gated by oxlint's react-hooks compiler rules (ADR-0007).
- Only components and hooks are compiled; plain-TS modules are unaffected.

## Recommended `ClientApp/` tree

```text
ClientApp/
├─ package.json            # scripts (generate-client, …), "imports": {"#…/*"}
├─ vite.config.ts          # react + compiler preset, tanstackRouter, tailwind, vite-plugin-pwa
├─ components.json  tsconfig.json  .dependency-cruiser.cjs  index.html
├─ lint-rules/  scripts/  public/  e2e/
└─ src/
   ├─ app/                 # composition root, top tier
   │  ├─ main.tsx  App.tsx  router.ts  queryClient.ts  i18n.ts  i18next.d.ts
   │  ├─ AppShell.tsx  styles.css  routeTree.gen.ts
   │  ├─ routes/           # flat TanStack files, private to app
   │  │  ├─ __root.tsx  index.tsx  login.tsx  register.tsx
   │  │  ├─ _owner.tsx  _owner.cabinets.index.tsx  _owner.cabinets.$cabinetId.tsx
   │  │  ├─ _owner.bottles.$bottleId.tsx  _owner.cabinets.$cabinetId.new-bottle.tsx
   │  │  └─ menu.$cabinetId.tsx
   │  └─ tests/
   ├─ features/
   │  ├─ auth/       authQueries.ts authMutations.ts LoginForm.tsx RegisterForm.tsx …
   │  ├─ cabinets/   cabinetQueries.ts cabinetMutations.ts CabinetList.tsx …
   │  ├─ bottles/    (worked example below)
   │  ├─ autofill/   autofillQueries.ts autofillMutations.ts AutofillPanel.tsx …
   │  └─ menus/      menuQueries.ts MenuView.tsx PrintedMenuActions.tsx …
   ├─ components/          # shadcn (Base UI) + generic UI, cn.ts, tests/
   ├─ i18n/                # createI18n.ts, common.de.json, tests/
   ├─ api/                 # api.ts, appError.ts, queryRegister.ts, tests/
   ├─ apiClient/           # GENERATED: http-client.ts data-contracts.ts Bottles.ts …
   └─ testing/             # server.ts renderWithProviders.tsx createTestQueryClient.ts setup.ts tests/
```

## Worked example: `features/bottles/`

```text
features/bottles/
├─ bottleQueries.ts      # entry: factory all/lists/cabinetLists/list/details/detail
├─ bottleMutations.ts    # entry: create/update/finish/setOffMenu/move/delete
├─ bottleSearch.ts       # entry: list search-param schema for validateSearch
├─ BottleList.tsx        # entry: a Cabinet's Bottles, reads filters via props
├─ BottlePage.tsx        # entry: the Bottle's own page (photo, details)
├─ BottleForm.tsx        # entry: create/edit form; accepts initial values (e.g. from Autofill)
├─ bottles.de.json       # entry: i18n namespace "bottles"
├─ bottleHandlers.ts     # test-only entry: MSW handlers + fixture builders
├─ lib/                  # private
│  ├─ BottleCard.tsx  SpiritCategoryBadge.tsx  BottlePhoto.tsx
│  └─ toBottleRequest.ts # form values → data-contracts request
└─ tests/                # imports only the root files above + testing/
   ├─ bottleMutations.test.ts   # invalidates lists + menu (MSW, real QueryClient)
   ├─ BottleList.test.tsx       # filters, Finished/Off-menu behaviour
   └─ BottleForm.test.tsx
```

- `bottleQueries.ts` imports `#api/api` (`bottlesApi`) and `data-contracts` types.
- `bottleMutations.ts` imports `bottleQueries` and `#features/menus/menuQueries` (and possibly `cabinetQueries`).
- Components call `useSuspenseQuery(bottleQueries.detail(id))` or `useQuery`, and `useMutation(bottleMutations.update())`. Strings come from `useTranslation('bottles')`, primitives from `#components/*`.
- `app/routes/_owner.bottles.$bottleId.tsx` preloads with `loader: ({ context, params }) => context.queryClient.query(bottleQueries.detail(params.bottleId))` and renders `<BottlePage bottleId={…} />`.
- `_owner.cabinets.$cabinetId.new-bottle.tsx` composes `<AutofillPanel>` and `<BottleForm>`, so autofill and bottles never import each other.

## Dependency-cruiser rules to encode

Paths relative to `ClientApp/src/`. "Module" = `app`, `api`, `apiClient`, `components`, `i18n`, `testing` and each `features/<name>`.

1. **Private subfolders:** a file outside module M may import only M's root files. Group matching: `from.pathNot: "^src/(features/[^/]+|[^/]+)/"` against `to.path: "^src/(features/[^/]+|[^/]+)/[^/]+/"` with `$1` (`rules-reference.md`, "group matching").
2. **Tests use entry points only:** files under `*/tests/` may not import any subfolder file, their own module's included.
3. **Tiers:** `components`, `i18n`, `api` must not import `features` or `app`. `features` must not import `app`. Only `app` imports `app/routes`. Only `testing` and `*/tests/` import `testing`.
4. **Generated client:** only `api/` imports runtime code from `apiClient/`; `features/*` may import `apiClient/data-contracts.ts` with `dependencyTypes: ["type-only"]`. `apiClient/` imports nothing in `src/`.
5. **Cross-feature:** `features/X` → `features/Y` only to `features/Y/*Queries.ts` (`pathNot: "^src/features/$1/"`).
6. **No cycles:** module scope `circular: true` with a type-only exception. Plus `scope: "folder"` `circular: true` to catch feature ↔ feature cycles that file-level checks miss. At folder scope only `path`/`pathNot`/`circular`/`moreUnstable` work, so the type-only exception cannot apply there (`rules-reference.md`, "scope").
7. **Test-only entries:** `*Handlers.ts` may be imported only from `*/tests/` and `testing/`.
8. **No orphans** (`orphan: true`) except generated files, config and `*.d.ts`.

Checks outside dependency-cruiser, existing or new:

- module-tests check, skipping `apiClient`
- token limit, skipping `apiClient` and `routeTree.gen.ts`
- oxlint `no-restricted-imports` for `memo`
- no `index.ts` barrels (existing rule)
