# swagger-typescript-api generates the API client in modular files; TanStack Query hooks are hand-written

The frontend's API client is generated from the backend's OpenAPI spec with [swagger-typescript-api](https://github.com/acacode/swagger-typescript-api) (npm `swagger-typescript-api`, 13.x, pinned). It runs with `--modular`, `--module-name-first-tag` and `--single-http-client`, so the output is split into separate files:
- `http-client.ts`: the shared transport, instantiated and configured once (base URL, credentials, error mapping) and passed into every route class, thanks to `--single-http-client`
- `data-contracts.ts`: the models
- one route class per first OpenAPI tag, e.g. `Cabinets.ts`, `Bottles.ts`, `Menus.ts`

The backend therefore tags every endpoint with exactly one resource tag first. That keeps the generated modules aligned with the feature slices.

The generator produces types and request functions only. The TanStack Query layer on top is written by hand, one deep module per feature, against the generated client. That layer covers query keys, `queryOptions`, hooks, mutations and cache invalidation.

The research in [Component library and OpenAPI client generator](https://github.com/florianck/amber-row/issues/7) recommended Orval, which also generates the TanStack hooks. The owner chose otherwise:
- Caching, invalidation and optimistic updates are design decisions that belong in reviewed code, not in a generator's template.
- Keeping the generator to the transport layer keeps it replaceable.
- swagger-typescript-api runs on Node, so CI needs no JVM, which OpenAPI Generator would.

## Query layer shape

Researched in `docs/research/tanstack-query-key-patterns.md` (branch `research/tanstack-query-keys`, TanStack Query 5.108) and accepted by the owner. No query-key library is used; the factories are plain TypeScript.

- **Real server data** gets a hierarchical factory per feature: `all` → `lists()` → `list(...)` → `details()` → `detail(id)`.
  - The prefixes are bare key arrays, used for fuzzy invalidation.
  - The leaves return `queryOptions({ queryKey, queryFn })`, so key and fetcher never drift apart. This is enforced by `@tanstack/query/prefer-query-options`.
  - Bottle lists are keyed by Cabinet: `['bottles','list',cabinetId,filters]`.
  - The Bottle detail is keyed by the Bottle id only, because Bottles move between Cabinets.
- **The signed-in Owner** (`authQueries.me()`, `['auth','me']`) is server data too: a single entry with no hierarchy.
- **Calls that fetch no cacheable data** are plain `mutationOptions` without a factory: login, registration, logout, password reset.
  - They still manage the cache. Login and registration refetch `me`, and login first drops queries left from a previous Owner. Logout clears the cache.
  - The recovery code is read from the registration response and never cached.
- **Each feature owns one root key** (`cabinets`, `bottles`, `menus`, `auth`). The union is registered as the global key type, so collisions fail `tsc`.
- **Mutations invalidate in their own options.** A Bottle mutation also invalidates the affected Menu.
- **Prefetching and route loaders** use `queryClient.query(...)`.
- **Keys hold only serializable values.** The abort `signal` is passed to the generated call.
- **Errors:** the generated client throws its `HttpResponse`. It is mapped to one app error type in one place.

## Consequences

- "The API client is never hand-written" covers the transport layer: models and request functions. The hooks are deliberately hand-written and are tested like any other module.
- The generator's exact flags live in a script in `package.json`, so CI and local runs are identical. The generator version is pinned.
- The drift check: commit the spec and the generated client, then CI runs `dotnet build` → generate → `git diff --exit-code` → `tsc --noEmit`.
- MSW mocks are not generated. Tests build their handlers from the generated types.
