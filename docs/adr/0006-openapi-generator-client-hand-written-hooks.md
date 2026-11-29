# OpenAPI Generator for the API client; TanStack Query hooks are hand-written

The frontend's API client is generated from the backend's OpenAPI spec with [OpenAPI Generator](https://openapi-generator.tech) (`openapi-generator-cli`, generator `typescript-fetch`). It produces typed models and request functions only. The TanStack Query layer on top, meaning query keys, `queryOptions`, hooks, mutations and cache invalidation, is written by hand, one deep module per feature, against the generated client.

The research in [Component library and OpenAPI client generator](https://github.com/florianck/amber-row/issues/7) recommended Orval, which also generates the TanStack hooks. The owner chose otherwise. Caching, invalidation and optimistic updates are design decisions that belong in reviewed code, not in a generator's template. Keeping the generator to the transport layer also keeps it replaceable.

## Consequences

- "The API client is never hand-written" covers the transport layer: models and request functions. The hooks are deliberately hand-written and are tested like any other module.
- OpenAPI Generator runs on the JVM. CI needs a Java runtime, or the official Docker image. Pin the generator version.
- The drift check stays the same: commit the spec and the generated client, then CI runs `dotnet build` → generate → `git diff --exit-code` → `tsc --noEmit`.
- MSW mocks are not generated. Tests build their handlers from the generated types.
