# Frontend structure and state (React)

Sources were read from the projects' repos (November 2026): [bulletproof-react](https://github.com/alan2207/bulletproof-react) `docs/*.md`, [Feature-Sliced Design](https://github.com/feature-sliced/documentation) reference docs, TanStack Router and Query docs, [TkDodo's blog](https://github.com/TkDodo/blog), [Zustand](https://github.com/pmndrs/zustand) guides, react.dev.

## Slicing

|  | Feature-based (bulletproof-react) | Feature-Sliced Design | Route-colocated |
| --- | --- | --- | --- |
| Axis | `app/` → `features/<x>/` → shared (`components`, `lib`, …) | 7 layers (app, processes (deprecated), pages, widgets, features, entities, shared) × slices × segments | folder per route, colocated files |
| Public API | direct file imports; barrels discouraged (hurt tree-shaking) | `index.ts` barrel per slice, `@x` cross-imports | none |
| Cross-slice | "It might not be a good idea to import across the features. Instead, compose different features at the application level." | strictly lower layers only | free |
| Serves | domain modules that match backend features; one-way flow | very explicit layering for large teams | locality per page |
| Costs | the cross-feature rule needs a check | ceremony; a domain term splits across `entities` and `features`; the guide itself now discourages widgets | URLs are not domain modules: two pages needing the same domain code |

Recommendation for an app with a handful of features _(judgement)_: feature-based slicing, three tiers, one-way imports (`app` → `features/*` → shared), each feature one deep module with a few root entry files and a private subfolder. Routes compose features; UI from two features meets in a route, never by one feature importing another's components. Allow one cross-feature edge: importing another feature's query factory to invalidate its cache, acyclic at folder level.

**When FSD:** a large team that wants its layer model and accepts barrels. **When route colocation:** small apps whose pages share almost no domain code.

## State placement

| State | Home |
| --- | --- |
| Server data, including the session/current user | TanStack Query |
| Shareable or bookmarkable view state (selection, filters, tab, open detail) | URL path or validated search params |
| Form input | form state (component or a form library) |
| Transient UI (dialog open) | local component state, or an uncontrolled headless primitive |
| Client state that outlives a subtree and has no URL meaning (multi-step draft) | a small client store owned by the feature |

- TkDodo: Query "is a proper, real, global state manager… resist the urge to sync server data to a different state manager" ([React Query as a State Manager](https://tkdodo.eu/blog/react-query-as-a-state-manager)).
- TanStack Router: search params are "a form of global state living inside of the URL", typed and validated per route with `validateSearch` (`guide/search-params.md`).
- bulletproof-react: "localize the state as closely as possible to the components that require it. Avoid unnecessarily globalizing" (`state-management.md`).

Expect zero or one client store at first _(judgement)_. **When NOT a global store:** to cache server data, or to hold filters that belong in the URL.

**Zustand shape.** TkDodo ([Working with Zustand](https://tkdodo.eu/blog/working-with-zustand)): many small stores, export only custom hooks, atomic selectors, actions in a separate object and modelled as events; `createStore` + React Context when a store needs props or per-test isolation. Zustand's own flux guide instead suggests one store with slices; per-feature stores fit feature modules better _(judgement)_. Zustand 5 requires stable selector outputs: object or array selectors need `useShallow` (migration guide).

**Stricter variant for agent-written code** _(judgement; one project's practice)_: ban `useState`, `useReducer` and `useEffect` with lint rules and give each kind of state exactly one home, client flows in reducer stores with discriminated-union state and pure reducers tested as functions. Serves consistency when many writers reproduce patterns; costs friction for vendored components that need the hooks (allow-list them by file).

## React Compiler

React Compiler 1.0: "For new code, we recommend relying on the compiler for memoization and using `useMemo`/`useCallback` where needed to achieve precise control" (react.dev). New code needs no `memo`; keep `useMemo`/`useCallback` as reviewed escape hatches.

## Shared modules

- Generated API client in its own folder holding only generated files (so a drift check can wipe and regenerate it); a hand-written `api` module configures the single HTTP client and maps errors. Only that module imports the generated runtime code; features import generated types only. Details in [frontend-data-and-routing.md](frontend-data-and-routing.md).
- `components/`: the design system's primitives, no domain logic; domain components (an order card) live in their feature.
- i18n: shared setup; feature strings colocated with the feature, one namespace per feature, typed keys.
- `testing/`: test-only infrastructure (MSW server, render helper, a fresh `QueryClient` per test with `retry: false`).

## Review signals

- A feature importing another feature's components or private files; folder-level import cycles.
- Server data copied into a client store; `useEffect` that fetches and sets state.
- API calls outside the query layer: components or stores calling the HTTP client or `fetch` directly, bypassing cache, invalidation and error mapping.
- Module-level mutable state (`let` at module scope, singletons holding data): shared across tests and users of the tab, invisible to React, never reset.
- Filters or selections in a store instead of the URL (not shareable, lost on reload).
- A global store with many unrelated slices; object selectors without `useShallow`.
- Barrels (`index.ts`) defeating tree-shaking and hiding the dependency graph.
- `memo`/`useMemo` sprinkled everywhere under the compiler.
