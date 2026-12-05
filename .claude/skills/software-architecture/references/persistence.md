# Persistence

## Repositories or `DbContext`

"EF DbContext implements both the Repository and the Unit of Work patterns." Microsoft's e-book recommends one repository per aggregate root ("You should never create a repository for each table"), but under the heading "Repositories shouldn't be mandatory" quotes Bogard: "I'm really not a fan of repositories, mainly because they hide the important details of the underlying persistence mechanism… I don't usually want to mock my repositories – I still need to have that integration test with the real thing." It concludes: repositories "might be useful, but they are not critical for your DDD design in the way that the Aggregate pattern and a rich domain model are." [E-book, persistence layer](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design.md). "In cases where you want the simplest code possible, you might want to directly use the DbContext class." [E-book, EF Core persistence](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-implementation-entity-framework-core.md)

| Option | Serves | Costs |
| --- | --- | --- |
| **(a) Ports for reads and writes**: repositories return aggregates and DTOs | EF confined to Infrastructure; whole-aggregate writes | most code; read logic squeezed into repositories |
| **(b) `DbContext` or `IApplicationDbContext` in Application** | least code; full EF power in every use case (Bogard's argument) | Application depends on EF; one context hands every feature every `DbSet`, so feature isolation and aggregate integrity rest on review; per-feature interfaces would avoid that, but then they are repositories |
| **(c) Hybrid**: one repository per aggregate for writes; one read port per feature or screen returning DTOs via EF projection with `AsNoTracking` | EF in Infrastructure; aggregates whole; reads cheap | small: a few repositories, one unit of work, a few read ports |

Reference implementations (read 2026-11-29 on `main`):

| Repo | Writes | Reads | EF referenced by |
| --- | --- | --- | --- |
| [dotnet/eShop](https://github.com/dotnet/eShop) Ordering | `IOrderRepository` in Domain, `IUnitOfWork`; context dispatches domain events in `SaveEntitiesAsync` | `OrderQueries` with EF in Api | Infrastructure, Api |
| dotnet/eShop Catalog (CRUD) | `CatalogContext` directly in minimal-API endpoints | same | Api |
| [jasontaylordev/CleanArchitecture](https://github.com/jasontaylordev/CleanArchitecture) | `IApplicationDbContext` exposing `DbSet`s | handlers query `DbSet`s | Application |
| [ardalis/CleanArchitecture](https://github.com/ardalis/CleanArchitecture) | generic `IRepository<T>` + Ardalis.Specification; repository saves itself | per-use-case query-service ports, EF projection | Infrastructure only |

**Tipping drivers.** Ports pay off for the dependency rule and feature isolation, not for mocking and not for swapping EF _(judgement)_. Code produced at volume by many writers or agents makes "the compiler forbids it" worth more than usual. A small team on a CRUD app gets little from (a) or (c); eShop's Catalog uses the context directly.

**What goes into a repository** _(judgement unless linked)_:

- Whole aggregates only: find by id, add, remove; a lookup only when a write use case needs it.
- Returns domain objects, never `IQueryable` (EF docs: returning it "would defeat the purpose of having a repository in the first place", [testing without the database](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/testing/testing-without-the-database.md)), never DTOs.
- No `Update` method: the change tracker sees changes.
- It never commits; the use case does (eShop's shape; ardalis lets the repository save, which moves the transaction boundary out of the use case).
- It owns the aggregate's `Include`s and tenant/owner scoping (method parameter or an EF Core 10 named query filter).
- **When NOT a generic `IRepository<T>` or specification library:** a handful of aggregates with a few lookups each; intention-revealing methods read better. A specification earns its place when the same predicate is needed both in memory and in SQL _(unverified, attributed to Khorikov)_.

## Read side and CQRS

The e-book: queries are "independent from the DDD model", may join across aggregates and may use "any micro ORM, Entity Framework Core, or even plain ADO.NET"; prefer static DTOs for long-lived services. "It's okay to query the database through other channels (as you can do following a CQRS approach)". [E-book, CQRS reads](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/cqrs-microservice-reads.md)

| Level | Serves | Costs |
| --- | --- | --- |
| Reads through the aggregates | one model | loads whole aggregates to show a list; joins across aggregates are awkward |
| **Separate read path, same database** (read ports, projections, DTOs) | cheap, fast reads; write model stays focused | two code paths per feature |
| **Separate read store** (projections into another table or database, updated by events) | read scaling, denormalised views | eventual consistency, projection code, rebuild tooling |

**Trigger for a separate read store:** read load or query shapes the write database cannot serve. **When NOT:** one database that answers the queries fast enough; the same-database read path gives most of CQRS's benefit.

## Commit per use case

| Call | What happens |
| --- | --- |
| `SaveChanges` without an explicit transaction | all changes of that call in one transaction: write _and_ commit |
| `BeginTransaction` … `SaveChanges` … `Commit` | `SaveChanges` only writes; `Commit` finalises |
| `ExecuteUpdate` / `ExecuteDelete` | SQL goes **immediately**, bypasses the change tracker, starts **no** transaction, checks no concurrency token |

Source: [EF Core transactions](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/transactions.md), [ExecuteUpdate/Delete](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/execute-insert-update-delete.md). Manual transactions are incompatible with retrying execution strategies (`EnableRetryOnFailure`): wrap the block in the strategy.

> **One commit per writing request; none per reading request.**

The `DbContext` "is designed to be used for a _single_ unit-of-work"; "In many web applications, each HTTP request corresponds to a single unit-of-work" (scoped lifetime), with exceptions allowed. [DbContext lifetime](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/dbcontext-configuration/index.md); Fowler, [Unit of Work](https://www.martinfowler.com/eaaCatalog/unitOfWork.html).

| Commit placement | Serves | Costs |
| --- | --- | --- |
| Explicit in the application service | visible; easy second commit when justified | can be forgotten (a test catches it) |
| Automatic in middleware or filter | cannot be forgotten | invisible convention; exceptions awkward; reads need a distinction |

Justified extra commits _(judgement)_: an external call mid-use-case (never hold a transaction open over slow HTTP; two commits with a designed intermediate state such as "requested" → "confirmed"); outbox handlers; something that must survive a rollback (failed-login counter); batch work committed in chunks. Each costs the same: the state between commits must be a valid, designed state, because a crash can stop there.

## Concurrency

Optimistic concurrency: a concurrency token in the `UPDATE`'s `WHERE`; zero rows → `DbUpdateConcurrencyException`. [EF Core concurrency](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/concurrency.md). SQL Server: `rowversion`. PostgreSQL/Npgsql: a `uint` property with `IsRowVersion()` maps to the system column `xmin` ([Npgsql](https://www.npgsql.org/efcore/modeling/concurrency.html)); `UseXminAsConcurrencyToken` is obsolete since 7.0. **Trigger:** the same aggregate can be edited by two writers at once: two users, or one user on two devices or tabs, or an offline client syncing late. Without a token the last write silently wins. Weigh likelihood: one user, one device and a few records make it rare; a PWA on phone and laptop does not.

## Owner scoping and authorization

Who may touch which aggregate is a building block of its own: forget it once and one user reads another's data.

| Option | Serves | Costs |
| --- | --- | --- |
| **Endpoint policy only** (`[Authorize]`, policies) | coarse roles in one place | says nothing about _which_ record; ownership checks scatter into handlers |
| **Global or named query filter** (EF Core 10 named filters can be switched off one at a time) | no query can forget the owner | invisible at the call site; admin and cross-owner paths must disable it deliberately |
| **Owner as a repository parameter** (`Find(id, ownerId)`) | visible in every signature; the adapter enforces it with a join | each method repeats it |
| **Ownership passed into the aggregate** (the service fetches the target's owner, the aggregate decides, see [domain-logic.md](domain-logic.md)) | cross-aggregate ownership rules testable without a database | only for rules, not for "may this user read this row" |

_(judgement)_ Combine: endpoint policy for authentication, a filter or repository parameter for row ownership, the aggregate for ownership rules between aggregates. Return "not found" for another owner's id, so ids leak nothing. **Review:** every read port and repository method is scoped; raw SQL and `ExecuteUpdate` paths bypass query filters and need their own scoping.

## Review signals

- `SaveChanges` inside repositories, or several per request without a designed intermediate state.
- `ExecuteUpdate` mixed with tracked changes in one use case without an explicit transaction.
- `IQueryable` crossing the repository interface; `Include` chains in application services.
- `Microsoft.EntityFrameworkCore` referenced from Domain or Application (choose (b) deliberately or not at all).
- A generic repository per table; a repository returning DTOs.
- Lists built by loading full aggregates; N+1 loops in read endpoints.
- Aggregates edited concurrently (users, devices, offline sync) with no concurrency token.
- A read or write path without owner scoping; raw SQL that bypasses the query filter.
- Uniqueness checked in code only, with no unique index.
