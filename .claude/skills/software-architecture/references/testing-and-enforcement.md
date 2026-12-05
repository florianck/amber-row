# Testing strategy and fitness functions

## The naming dispute, settled by the trade-off

- Martin Fowler, [UnitTest](https://martinfowler.com/bliki/UnitTest.html) (2014): _solitary_ (collaborators replaced by doubles) vs _sociable_ (real collaborators), terms from Jay Fields. [IntegrationTest](https://martinfowler.com/bliki/IntegrationTest.html) (2018): _narrow_ vs _broad_; he is "wary with 'integration test'".
- Vladimir Khorikov, [When to mock](https://enterprisecraftsmanship.com/posts/when-to-mock/): the London school mocks all mutable dependencies, the classical school only shared ones; both are wrong. Mock only **unmanaged** dependencies (SMTP, message bus, third-party APIs). For **managed** ones like your own database: "Use real instances of managed dependencies in tests." A database started per test run in a container is out-of-process but no longer shared ([unit testing dependencies](https://enterprisecraftsmanship.com/posts/unit-testing-dependencies/)).
- EF Core docs ([choosing a testing strategy](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/testing/choosing-a-testing-strategy.md)): the in-memory provider is "highly discouraged", SQLite behaves differently from the production database, and local database tests are "usually extremely fast". [Testing with the database](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/testing/testing-with-the-database.md) recommends Testcontainers.

The name does not matter; the trade-off does:

|  | Rule test on the aggregate (no DB) | Test through the module interface (real DB) |
| --- | --- | --- |
| Survives refactoring | yes, while the aggregate method stays | yes, best |
| Covers SQL, mapping, constraints | no | yes |
| Speed | milliseconds | slower, still fast locally |
| Locates the fault | one rule | somewhere in the slice |
| Many rule variants | cheap | expensive |

## Backend strategy _(judgement)_

- Rules living on aggregates are tested **without a database**, through the aggregate's public methods (including the events it records).
- Orchestration and persistence are tested **through the feature's public interface against the real database** (Testcontainers, production migrations). Fake only true externals (third-party APIs, the clock).
- Both bullets are "test through the interface": an aggregate's public methods are the domain module's interface, the feature class is the feature module's. Pick by what changes: when the aggregate's methods speak stable domain language, test rule variants there; when the aggregate is still being reshaped, or is internal to the feature, test through the feature class and keep only the expensive variants on the aggregate. The deciding driver is refactor survival against the cost of many variants.
- Watch the ratio: if almost every test needs the database, the rules probably live in the services.
- Isolation: one rolled-back transaction per test fails when the use case commits itself or dispatches after commit; use a database per test class cloned from a migrated template, or reset between tests (e.g. Respawn).
- With an outbox, the fixture calls the same public drain entry point the scheduler uses before asserting; add tests for duplicate delivery, poison after N failures, and a handler failure not rolling back the use case.
- Test behaviour across features through their public interfaces (delete a folder through `Folders`, assert through `Items`), so the test survives a move from in-transaction events to an outbox.

**When NOT mocks of repositories:** the database is managed; mocks of it test the mock. **When NOT only end-to-end tests:** they locate faults badly and make rule variants expensive.

## Frontend strategy _(judgement)_

- Each module's tests import only its entry points, so internals can be refactored freely.
- Query and mutation options are tested with MSW handlers built from the generated types and a fresh `QueryClient` per test (`retry: false`), as the TanStack testing guide requires for isolation.
- Pure reducers and mappers are tested as functions.
- Route-level integration tests render the real router with memory history.
- Every user-visible flow gets a browser test (Playwright) that clicks through it.
- Mutation testing (Stryker) proves the tests catch regressions; worth it when longevity ranks high.

## Fitness functions

A **fitness function** is an automated check that an architectural characteristic still holds (Ford, Parsons, Kua, _Building Evolutionary Architectures_, O'Reilly 2017; _(unverified)_, book). A decision without one decays into a convention, so each structural decision should name its fitness function.

| Decision | Fitness function |
| --- | --- |
| Dependency rule | csproj references; architecture tests (ArchUnitNET, Apache-2.0; NetArchTest): Domain references no EF/ASP.NET, only Infrastructure references EF |
| Feature isolation | architecture test: feature A uses feature B only through B's events and id types; internal by default |
| Event rules | events are sealed records without entity references; handlers internal; in-transaction handlers depend on no external-I/O port; only Infrastructure references the dispatcher |
| Frontend module boundaries | dependency-cruiser: private subfolders, tier direction, cross-feature only into `*Queries.ts`, no folder-level cycles, generated client imported only by the api module |
| Generated artefacts | drift checks: regenerate → `git diff --exit-code` → type check |
| Query factories | `@tanstack/query/prefer-query-options` |
| Rules of React | lint (react-hooks compiler rules) |

**Tipping drivers:** many writers, agents, or a long lifespan make fitness functions the cheapest way to keep decisions true; turn every repeated review finding into one. A short-lived prototype needs few.

## Review signals

- Repositories or `DbContext` mocked; EF in-memory provider or SQLite standing in for the production database.
- Tests that import private files or break on pure refactors.
- No test of a cross-feature effect; outbox without duplicate and poison tests.
- Architectural decisions (ADRs) with no fitness function; boundaries enforced only by review.
