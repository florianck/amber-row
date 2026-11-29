# TanStack Query key patterns (researched 2026-11-29)

Question: is the owner's two-pattern split still best practice? The split is (1) a hierarchical query key factory for server data and (2) plain calls without a factory for auth operations (login, logout, registration, recovery code). Context: the hand-written TanStack layer over the swagger-typescript-api client (ADR-0006).

Sources: TanStack docs and changelogs read from the TanStack/query `main` branch on GitHub (raw files). The published npm packages were inspected with `npm pack`. TkDodo's posts were read from the source of his blog (github.com/TkDodo/blog, `content/posts/*/index.mdx`). tanstack.com and tkdodo.eu themselves were blocked by the session network, so links to them are canonical URLs, not pages fetched. "(verify)" = not confirmed from a primary source.

## Verdict

**Yes, with changes.** The split itself holds. Three things change:

1. **Build a query factory, not a key factory.** Leaf entries return `queryOptions({ queryKey, queryFn, ... })`. Only the hierarchy prefixes (`all`, `lists`, `details`) stay bare key arrays, used for fuzzy invalidation. This is TkDodo's current recommendation, and an official ESLint rule now enforces the leaf half.
2. **The current user / session is real server data.** It gets a `queryOptions` entry. A one-level `['auth', 'me']` is enough; it needs no hierarchy.
3. **Auth mutations are "simple" only in their keys, not in their cache effects.** Login must seed or invalidate the current-user query. Logout must wipe the cache (`queryClient.clear()`).

## Current version

- `@tanstack/react-query` **5.108.4**, published 2026-11-23 (npm `latest`). No v6 of core/React is published. The npm dist-tags show only v5 pre-release tags. A `v6/store-experiments` branch exists (verify, from search snippets only).
- Relevant v5 additions since the owner's pattern first circulated (2021):
  - `queryOptions` / `infiniteQueryOptions`, v5.0 (2023). The returned `queryKey` carries a `DataTag`, so `getQueryData(opts.queryKey)` is typed. Source: `docs/framework/react/typescript.md`, "Typing Query Options".
  - `mutationOptions`, first shipped in `@tanstack/react-query` **5.82.0** (2025-07-09). Checked by `npm pack`: absent in 5.81.5, present in 5.82.0. It has two overloads: one with a _required_ `mutationKey` (for `useMutationState` / `isMutating` lookups) and one without (`build/modern/mutationOptions.d.ts`).
  - `queryClient.query()` / `queryClient.infiniteQuery()`, **5.102.0** (2026-08-22, PR #10658). They deprecate `fetchQuery`, `prefetchQuery` and `ensureQueryData` ("will be removed in the next major version"). Use `queryClient.query({ ...opts, staleTime: 'static' })` in place of `ensureQueryData`. Source: `packages/query-core/CHANGELOG.md` and the `QueryClient` JSDoc in query-core 5.108.4.
  - `staleTime: 'static'`, a `StaleTime = number | 'static'` value. It makes a query with data never refetch, even on manual invalidation. Since 5.105.3, a static query _without_ data can still refetch.
  - The mutation callbacks now get a fourth argument, `context`, with `context.client`: `onSuccess(data, variables, onMutateResult, context)`. Invalidation can therefore live inside `mutationOptions` without `useQueryClient()`. Source: `docs/framework/react/guides/mutations.md`.
  - The ESLint rule **`@tanstack/query/prefer-query-options`**, in `flat/recommended-strict`. It flags inline `queryKey` + `queryFn` objects in `useQuery`, `useQueries`, `queryClient.*` and so on. It also flags hand-typed **array literals** as `queryKey` in `QueryClient` methods and filters, e.g. `invalidateQueries({ queryKey: ['todo', id] })`. Source: `docs/eslint/prefer-query-options.md`, and the rule source in `@tanstack/eslint-plugin-query@5.108.4` (`src/rules/prefer-query-options/prefer-query-options.rule.ts`). That rule only checks for `ArrayExpression`, so a call like `bottleQueries.lists()` passes.
  - Registering global `queryKey` / `mutationKey` types through `Register` (`typescript.md`, "Registering the query and mutation key types").

## What the maintainers recommend

- **Effective React Query Keys** (TkDodo, 2021-06-13): one key factory per feature, co-located in the feature folder, not in a global `queryKeys.ts`. Shape: `all → lists() → list(filters) → details() → detail(id)`, generic to specific. The docs' Query Keys guide still links this post and the lukemorales package under "Further reading" (`docs/framework/react/guides/query-keys.md`).
- **The Query Options API** (TkDodo, 2024-01-17) revises that post: _"Separating QueryKey from QueryFunction was a mistake"_. The key is the queryFn's dependency list, so the two belong together. His recommended "query factory" mixes the two kinds of entry:

  ```ts
  const todoQueries = {
    all: () => ["todos"],
    lists: () => [...todoQueries.all(), "list"],
    list: (filters: string) =>
      queryOptions({
        queryKey: [...todoQueries.lists(), filters],
        queryFn: () => fetchTodos(filters),
      }),
    details: () => [...todoQueries.all(), "detail"],
    detail: (id: number) =>
      queryOptions({
        queryKey: [...todoQueries.details(), id],
        queryFn: () => fetchTodo(id),
        staleTime: 5000,
      }),
  };
  ```

  In his words, it "contains a mix of key-only entries that we can use to build a hierarchy and for query invalidation, as well as full query objects created with the `queryOptions` helper". He also says custom hooks that only wrap `useQuery(options)` are no longer his first choice.

- **Creating Query Abstractions** (TkDodo, 2026-02-23, the most recent post): _"Since v5, my preferred way to create Query abstractions is not with custom hooks anymore but with `queryOptions`."_ The options object holds only what every caller shares, and is not configurable. Callers spread it and add `select`, `throwOnError` and so on at the call site. Custom hooks, if any, "should likely be built on top of `queryOptions`". He warns against `Partial<UseQueryOptions>` parameters, which widen `data` to `unknown`.
- **Automatic Query Invalidation after Mutations** (TkDodo, 2024-05-25): a global `MutationCache.onSuccess` can invalidate everything, or only `mutation.options.mutationKey`, or tags in `meta.invalidates` matched with `matchQuery`. "MutationKey and QueryKey have nothing in common" unless you tie them yourself. Invalidation only refetches _active_ queries; the rest are just marked stale.
- **Docs, Query Options guide**: `queryOptions` is "one of the best ways to share `queryKey` and `queryFn` between multiple places, yet keep them co-located" (`docs/framework/react/guides/query-options.md`).

**Community convergence:** a factory of query _options_, with key-only prefixes for invalidation. TkDodo, the official docs, the ESLint rule and the newer community packages all point the same way. One example is Query Key Kit, which "return[s] queryOptions()-shaped objects with DataTag keys" (`docs/community-resources.md`). A pure factory of key arrays is the 2021 pattern.

## Mutations and invalidation

- Use `mutationOptions` per feature, next to the query factory.
- Give feature mutations a `mutationKey` under the feature root, e.g. `['bottles', 'create']`. The key is needed only for `useMutationState` (for example, optimistic UI from another component), `useIsMutating`, `setMutationDefaults`, persisted/paused mutations, or a global `MutationCache` that invalidates by `mutationKey`. It costs nothing, so add it consistently.
- Put the invalidation in the options via `context.client`. The prefixes then give fuzzy matches: `bottleQueries.lists()` covers every Bottle list in every Cabinet.
- Return or await the invalidation promise for what the UI must show before `isPending` turns false (the "Invalidations from Mutations" guide).
- Keep explicit per-mutation invalidation over a global "invalidate everything". Our resources are few and their relationships are clear: a Bottle change affects Bottle lists, the Bottle detail, the Cabinet's Menu and possibly Cabinet summaries. The global pattern is a reasonable later simplification (TkDodo).
- `scope: { id }` serialises mutations that share a scope id. That could be useful for rapid edits of one Bottle (verify need).

## Current user / session

- The current user is cached, read app-wide, needed by route guards, and refetched on focus. That makes it server state, so it is **not** a "simple call". TkDodo's own example models it as a query (`useCurrentUserQuery` in "React Query and React Context", 2023-07-22) and puts it into React Context once loaded, to avoid `data?.` checks everywhere.
- It does not need a hierarchy. One `authQueries.me()` options entry under the `['auth', ...]` root is enough. Use a long `staleTime` and `retry: false`, because a 401 means "signed out", not a transient error. An `/api/me`-style endpoint is assumed; ADR-0004 does not name one (verify against the backend).
- Login, registration, logout and password reset with the recovery code are mutations. They need no hierarchical key; a flat `['auth', 'login']` key, or none, is fine.
  - Login and registration: on success, `setQueryData(authQueries.me().queryKey, user)` if the response carries the user, else invalidate it.
  - Logout: `queryClient.clear()`, so no Cabinet or Bottle data of the previous Owner survives into the next session on a shared device.
- The recovery code is returned once by registration. Show it from the mutation result (`mutation.data`) and never write it into the query cache or any persister.

## `@lukemorales/query-key-factory`

- Latest **1.3.4**, published 2024-02-25. The last commit (2024-09-02) was a README fix. Peer dependencies are `>= 4.0.0`.
- Its source has no `queryOptions` / `DataTag` integration: grep of `src/` at HEAD. Its issue tracker reportedly has an open "Support for TanStack Query v5" request labelled for a future major (verify, from search snippets).
- It is still listed in TanStack's community resources and the Query Keys guide.
- **Not worth it here.** A hand-written factory of `queryOptions` is about 20 lines per feature and gets the v5 type tagging for free. It also fits ADR-0006's "caching decisions belong in reviewed code". Adding an unmaintained dependency buys nothing.

## Pitfalls for a hand-written layer over the generated client

- **Key collisions across features.** Each feature owns exactly one root string: `'cabinets'`, `'bottles'`, `'menus'`, `'auth'`. Register the union so a typo or a stray root fails `tsc`:

  ```ts
  declare module "@tanstack/react-query" {
    interface Register {
      queryKey: [
        "cabinets" | "bottles" | "menus" | "auth",
        ...ReadonlyArray<unknown>,
      ];
      mutationKey: [
        "cabinets" | "bottles" | "menus" | "auth",
        ...ReadonlyArray<unknown>,
      ];
    }
  }
  ```

  The other collision is **one key, two `queryFn`s**: for example, a Bottle detail and a Bottle summary DTO both under `['bottles', 'detail', id]`. That is exactly what `prefer-query-options` exists to prevent. Every key must come from the one factory entry that owns it.

- **Cabinet id in Bottle keys.** Following ADR-0005:
  - Bottle **lists** are per Cabinet (`/api/cabinets/{id}/bottles`), so the Cabinet id belongs in the list key, _before_ the filters. `bottleQueries.cabinetLists(cabinetId)` then invalidates all lists of one Cabinet.
  - Bottle **details** are fetched by their globally unique id (`/api/bottles/{id}`), and moving a Bottle is a field change. So the detail key is `['bottles', 'detail', bottleId]`, **without** the Cabinet id. Otherwise a moved Bottle would leave a stale detail under the old Cabinet, and a deep link would need the Cabinet id just to build a key.
  - A move invalidates the lists of both Cabinets, or simply `bottleQueries.lists()`.
- **The Menu is a separate resource** (`/api/menus/{cabinetId}`) derived from Bottles. Bottle mutations must also invalidate `menuQueries.detail(cabinetId)`; fuzzy matching on `['bottles']` will not reach it.
- **Serializable keys only.** Keys are hashed with `JSON.stringify` (Query Keys guide). Put only ids and plain filter objects in them:
  - never the generated `Api` / route-class instance, `RequestParams`, `AbortSignal`, functions or class instances
  - `Date` objects turn into strings; pass ISO strings explicitly
  - an object with `undefined` properties hashes the same as one without them, but array position matters
  - prefer one object for optional filters over positional `undefined`s (see the 5.103.0 fix for trailing-`undefined` partial matching)
- **Abort signals.** Pass the `QueryFunctionContext` signal into the generated method's `RequestParams`. The fetch template reads `requestParams.signal`, so `({ signal }) => api.x(id, { signal })` cancels for real.
- **Errors are not `Error`s.** On a non-OK response, the generated fetch client throws the `HttpResponse` (`if (!response.ok) throw data;` in `templates/base/http-clients/fetch-http-client.ejs`, swagger-typescript-api 13.15.0). Either register `defaultError` as that type, or map it to an `Error` subclass in one place. Without `--unwrap-response-data`, unwrap `.data` inside the `queryFn` so the cache holds the DTO, not the `Response`.
- **One shared HTTP client.** Without `--single-http-client`, each modular route class extends `HttpClient` and carries its own config. With it, each class takes a shared instance in its constructor (`templates/modular/api.ejs`). Consider adding the flag to ADR-0006's script so the base URL, credentials and `securityWorker` are configured once (verify fit with the chosen auth: cookie vs bearer).
- **Disabled queries.** Use `skipToken` for "no id yet", e.g. `queryFn: id ? () => ... : skipToken`, not `enabled: false`, so types stay exact.

## Recommended sketch

The generated method names below (`cabinetsBottlesList`, `bottlesDetail`, ...) are placeholders. Use whatever swagger-typescript-api emits for our `operationId`s.

```ts
// src/api/client.ts: the only place the generated classes are instantiated
import { HttpClient } from "./generated/http-client";
import { Bottles } from "./generated/Bottles";
import { Cabinets } from "./generated/Cabinets";
import { Auth } from "./generated/Auth";

const http = new HttpClient({
  baseUrl: "",
  baseApiParams: { credentials: "include" },
});
export const api = {
  bottles: new Bottles(http),
  cabinets: new Cabinets(http),
  auth: new Auth(http),
}; // with --single-http-client
```

```ts
// src/features/bottles/queries.ts
import {
  queryOptions,
  mutationOptions,
  skipToken,
} from "@tanstack/react-query";
import { api } from "../../api/client";
import type {
  BottleCreate,
  BottleUpdate,
} from "../../api/generated/data-contracts";
import { menuQueries } from "../menu/queries";

export type BottleListFilters = {
  includeFinished?: boolean;
  category?: string;
};

export const bottleQueries = {
  all: () => ["bottles"] as const,
  lists: () => [...bottleQueries.all(), "list"] as const,
  cabinetLists: (cabinetId: string) =>
    [...bottleQueries.lists(), cabinetId] as const,
  list: (cabinetId: string, filters: BottleListFilters = {}) =>
    queryOptions({
      queryKey: [...bottleQueries.cabinetLists(cabinetId), filters],
      queryFn: ({ signal }) =>
        api.bottles
          .cabinetsBottlesList(cabinetId, filters, { signal })
          .then((r) => r.data),
    }),
  details: () => [...bottleQueries.all(), "detail"] as const,
  detail: (bottleId: string | undefined) =>
    queryOptions({
      queryKey: [...bottleQueries.details(), bottleId],
      queryFn: bottleId
        ? ({ signal }) =>
            api.bottles.bottlesDetail(bottleId, { signal }).then((r) => r.data)
        : skipToken,
    }),
};

export const bottleMutations = {
  create: (cabinetId: string) =>
    mutationOptions({
      mutationKey: ["bottles", "create", cabinetId],
      mutationFn: (body: BottleCreate) =>
        api.bottles.cabinetsBottlesCreate(cabinetId, body).then((r) => r.data),
      onSuccess: (bottle, _vars, _onMutateResult, { client }) => {
        client.setQueryData(bottleQueries.detail(bottle.id).queryKey, bottle);
        return Promise.all([
          client.invalidateQueries({
            queryKey: bottleQueries.cabinetLists(cabinetId),
          }),
          client.invalidateQueries({
            queryKey: menuQueries.detail(cabinetId).queryKey,
          }),
        ]);
      },
    }),
  update: () =>
    mutationOptions({
      mutationKey: ["bottles", "update"],
      mutationFn: ({ id, body }: { id: string; body: BottleUpdate }) =>
        api.bottles.bottlesUpdate(id, body).then((r) => r.data),
      onSuccess: (bottle, _vars, _onMutateResult, { client }) => {
        client.setQueryData(bottleQueries.detail(bottle.id).queryKey, bottle);
        // a move changes two Cabinets: hit all lists and all menus
        return Promise.all([
          client.invalidateQueries({ queryKey: bottleQueries.lists() }),
          client.invalidateQueries({ queryKey: menuQueries.all() }),
        ]);
      },
    }),
};

// usage
// const { data } = useQuery(bottleQueries.list(cabinetId, { includeFinished: false }))
// const bottle = useQuery({ ...bottleQueries.detail(id), select: (b) => b.name })
// await queryClient.query(bottleQueries.detail(id))          // route loader / prefetch
// const create = useMutation(bottleMutations.create(cabinetId))
```

```ts
// src/features/menu/queries.ts: Guest-facing, public
export const menuQueries = {
  all: () => ["menus"] as const,
  detail: (cabinetId: string) =>
    queryOptions({
      queryKey: [...menuQueries.all(), cabinetId],
      queryFn: ({ signal }) =>
        api.menus.menusDetail(cabinetId, { signal }).then((r) => r.data),
    }),
};
```

```ts
// src/features/auth/queries.ts: one real query, the rest are plain mutations
export const authQueries = {
  me: () =>
    queryOptions({
      queryKey: ["auth", "me"],
      queryFn: ({ signal }) => api.auth.meList({ signal }).then((r) => r.data), // 401 → treat as signed out (map in one place)
      staleTime: 5 * 60_000,
      retry: false,
    }),
};

export const authMutations = {
  login: () =>
    mutationOptions({
      mutationKey: ["auth", "login"],
      mutationFn: (body: LoginRequest) =>
        api.auth.loginCreate(body).then((r) => r.data),
      onSuccess: (_d, _v, _r, { client }) => {
        // drop queries left from a previous Owner; removeQueries, not clear(),
        // because clear() also empties the mutation cache this mutation lives in
        client.removeQueries();
        return client.invalidateQueries({
          queryKey: authQueries.me().queryKey,
        });
      },
    }),
  register: () =>
    mutationOptions({
      mutationKey: ["auth", "register"],
      mutationFn: (body: RegisterRequest) =>
        api.auth.registerCreate(body).then((r) => r.data),
      // the response holds the one-time recovery code: read it from mutation.data, never cache it
      onSuccess: (_d, _v, _r, { client }) =>
        client.invalidateQueries({ queryKey: authQueries.me().queryKey }),
    }),
  logout: () =>
    mutationOptions({
      mutationKey: ["auth", "logout"],
      mutationFn: () => api.auth.logoutCreate(),
      onSettled: (_d, _e, _v, _r, { client }) => client.clear(),
    }),
  resetPassword: () =>
    mutationOptions({
      mutationKey: ["auth", "reset-password"],
      mutationFn: (body: RecoveryResetRequest) =>
        api.auth.recoveryResetCreate(body),
    }),
};
```

Two design notes on this sketch:

- The detail and list entries stay non-configurable, per "Creating Query Abstractions". Callers spread and override, rather than passing an options parameter.
- Thin hooks (`useBottle(id)`) are optional sugar on top. They are not the abstraction.

## Sources

- npm registry: `@tanstack/react-query` (versions, dist-tags, release times), `@tanstack/query-core`, `@tanstack/eslint-plugin-query`, `@lukemorales/query-key-factory`, `swagger-typescript-api` (contents via `npm pack`)
- https://github.com/TanStack/query/blob/main/packages/query-core/CHANGELOG.md
- https://github.com/TanStack/query/blob/main/docs/framework/react/guides/query-keys.md
- https://github.com/TanStack/query/blob/main/docs/framework/react/guides/query-options.md
- https://github.com/TanStack/query/blob/main/docs/framework/react/typescript.md
- https://github.com/TanStack/query/blob/main/docs/framework/react/guides/mutations.md
- https://github.com/TanStack/query/blob/main/docs/framework/react/guides/invalidations-from-mutations.md
- https://github.com/TanStack/query/blob/main/docs/framework/react/guides/optimistic-updates.md
- https://github.com/TanStack/query/blob/main/docs/framework/react/guides/disabling-queries.md
- https://github.com/TanStack/query/blob/main/docs/eslint/prefer-query-options.md
- https://github.com/TanStack/query/blob/main/docs/community-resources.md
- https://tkdodo.eu/blog/effective-react-query-keys (source: github.com/TkDodo/blog)
- https://tkdodo.eu/blog/the-query-options-api
- https://tkdodo.eu/blog/creating-query-abstractions
- https://tkdodo.eu/blog/automatic-query-invalidation-after-mutations
- https://tkdodo.eu/blog/react-query-and-react-context
- https://github.com/lukemorales/query-key-factory (git history at HEAD)
- https://github.com/acacode/swagger-typescript-api (templates in the 13.15.0 package)

## Unverified

- Whether a TanStack Query v6 is planned or dated. There are only branch names in search snippets; npm has no v6 of core/React.
- The open "v5 support" issue on `@lukemorales/query-key-factory` (search snippet only; the GitHub API was blocked).
- The npm package name and maintenance state of Query Key Kit.
- The backend's current-user endpoint, and whether auth is cookie or bearer. This affects `credentials` / `securityWorker` and the `--single-http-client` suggestion.
- The generated method names in the sketch.
