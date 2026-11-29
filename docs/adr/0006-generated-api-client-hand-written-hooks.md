# swagger-typescript-api generates the API client in modular files; TanStack Query hooks are hand-written

The frontend's API client is generated from the backend's OpenAPI spec with [swagger-typescript-api](https://github.com/acacode/swagger-typescript-api) (npm `swagger-typescript-api`, 13.x, pinned). It runs with `--modular` and `--module-name-first-tag`, so the output is split into separate files:
- `http-client.ts`: the shared transport
- `data-contracts.ts`: the models
- one route class per first OpenAPI tag, e.g. `Cabinets.ts`, `Bottles.ts`, `Menus.ts`

The backend therefore tags every endpoint with exactly one resource tag first. That keeps the generated modules aligned with the feature slices.

The generator produces types and request functions only. The TanStack Query layer on top is written by hand, one deep module per feature, against the generated client. That layer covers query keys, `queryOptions`, hooks, mutations and cache invalidation.

The research in [Component library and OpenAPI client generator](https://github.com/florianck/amber-row/issues/7) recommended Orval, which also generates the TanStack hooks. The owner chose otherwise:
- Caching, invalidation and optimistic updates are design decisions that belong in reviewed code, not in a generator's template.
- Keeping the generator to the transport layer keeps it replaceable.
- swagger-typescript-api runs on Node, so CI needs no JVM, which OpenAPI Generator would.

## Consequences

- "The API client is never hand-written" covers the transport layer: models and request functions. The hooks are deliberately hand-written and are tested like any other module.
- The generator's exact flags live in a script in `package.json`, so CI and local runs are identical. The generator version is pinned.
- The drift check: commit the spec and the generated client, then CI runs `dotnet build` → generate → `git diff --exit-code` → `tsc --noEmit`.
- MSW mocks are not generated. Tests build their handlers from the generated types.
