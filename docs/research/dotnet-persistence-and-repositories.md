# Persistence, repositories and services in .NET (researched 2026-11-29)

Question: how should Amber Row build repositories, and what belongs in them? What are application, domain and infrastructure services? Should EF Core stay inside Infrastructure, or may Application use `DbContext` (or an `IApplicationDbContext` port) directly? The constraints are the fixed Clean Architecture (Domain, Application, Infrastructure, Api), feature folders isolated by ArchUnitNET, one public class per Application feature, `InternalsVisibleTo` banned, Testcontainers PostgreSQL only, and the outbox from ADR-0001.

**Source caveat.** Only `raw.githubusercontent.com` was reachable. `learn.microsoft.com`, enterprisecraftsmanship.com (Khorikov), milanjovanovic.tech, jimmybogard.com and ardalis.com did not resolve. Microsoft's guidance was read from the Markdown sources in `dotnet/docs` and `dotnet/EntityFramework.Docs`. The templates were read from their repos' `main` branches on 2026-11-29. "(search)" marks a claim seen only in a search snippet. "(verify)" marks inference or an unconfirmed claim.

## Verdict

Use **(c), the hybrid, with EF Core confined to Infrastructure**:

- **Writes** go through one repository port per aggregate (Cabinet, Bottle, Autofill Allowance). Each port is a small interface with names that state intent, and it loads and stores whole aggregates. There is no generic `IRepository<T>`, no `IQueryable`, and no specification library.
- **Reads** (Menu, Bottle lists, the Bottle page) go through one read port per feature that returns DTOs. Infrastructure implements each port as an EF `Select` projection with `AsNoTracking`.
- **`DbContext`** is `internal` to Infrastructure. Application never references EF Core.
- **The outbox** is a `SaveChangesInterceptor` in Infrastructure.
- **Tests** go through the feature's public class (`Bottles`, …), wired with the real Infrastructure against Testcontainers Postgres. Repositories are never mocked.

The ports are there to keep the dependency rule and the feature isolation intact. They are not there for mocking. Since EF Core will never be replaced, that is the only benefit Amber Row needs from them, and it comes cheap. Option (b) would put EF into Application and give every feature all the other features' `DbSet`s, which breaks the ArchUnitNET feature isolation the owner asked for.

## Versions as of 2026-11-29

- .NET 11.0.0 shipped on 2026-11-10 as an STS release. .NET 10 is the LTS line at 10.0.15. Both reach end of support on 2028-11-14. https://raw.githubusercontent.com/dotnet/core/main/release-notes/releases-index.json
- eShop `main` already runs on SDK 11.0.100 with EF Core / Npgsql EF provider 11.0.0. https://raw.githubusercontent.com/dotnet/eShop/main/global.json, https://raw.githubusercontent.com/dotnet/eShop/main/Directory.Packages.props
- EF Core 10 added **named query filters**, i.e. several filters per entity that can be switched off one at a time. These fit "an Owner sees only their own Cabinets". https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/what-is-new/ef-core-10.0/whatsnew.md
- EF Core 10 also expanded complex types (table splitting or a JSON column), which suits value objects. Same source.

## Microsoft's guidance

From the .NET microservices e-book (`dotnet/docs`):

**`infrastructure-persistence-layer-design.md`** (ms.date 2018-10-08)

- "EF DbContext implements both the Repository and the Unit of Work patterns."
- Define **one repository per aggregate root**: "the only channel you should use to update the database should be the repositories". "It's okay to query the database through other channels (as you can do following a CQRS approach)". "You should never create a repository for each table."
- Repository interfaces go "in the domain model layer", and their implementations go in Infrastructure.
- Under the heading **"Repositories shouldn't be mandatory"**, it quotes Jimmy Bogard: "I'm really not a fan of repositories, mainly because they hide the important details of the underlying persistence mechanism… I don't usually want to mock my repositories – I still need to have that integration test with the real thing. Going CQRS meant that we didn't really have a need for repositories any more."
- It concludes: "Repositories might be useful, but they are not critical for your DDD design in the way that the Aggregate pattern and a rich domain model are."

**`infrastructure-persistence-layer-implementation-entity-framework-core.md`** (ms.date 2021-01-13)

- "In cases where you want the simplest code possible, you might want to directly use the DbContext class". Custom repositories "provide several benefits when implementing more complex microservices".
- "The `IUnitOfWork` interface is part of your domain layer, not an EF Core type."

**`ddd-oriented-microservice.md`** (2021) quotes Evans:

- The application layer "is kept thin. It does not contain business rules or knowledge, but only coordinates tasks and delegates work to collaborations of domain objects".
- The domain layer "must completely ignore data persistence details".

**`microservice-application-layer-implementation-web-api.md`**: domain logic belongs "within the aggregate roots…, child entities, or domain services, but not within the command handler".

**`cqrs-microservice-reads.md`** (ms.date 2026-10-19): queries are "independent from the DDD model", may join across aggregates, and may use "any micro ORM, Entity Framework Core, or even plain ADO.NET". For long-lived services it recommends static DTOs over dynamic ones.

EF Core testing docs (`dotnet/EntityFramework.Docs`):

- `testing/choosing-a-testing-strategy.md`: in-memory is "highly discouraged" and SQLite behaves differently from the production database. "If you've decided to write tests which don't involve your production database system, then a repository layer is the only approach allowing the comprehensive and reliable stubbing/mocking… However, that approach has a significant cost". Local database tests are "usually extremely fast", with EF's own 30,000+ SQL Server tests run on every commit as the example.
- `testing/testing-without-the-database.md`: a repository should return `IEnumerable`/`IAsyncEnumerable`, "and not `IQueryable<Blog>`… this would defeat the purpose of having a repository in the first place."
- `testing/testing-with-the-database.md`: recommends Testcontainers. Tests are isolated by wrapping each one in a rolled-back transaction, except tests whose product code manages transactions itself. Those need cleanup and must not run in parallel.

## Reference implementations (main, 2026-11-29)

| Repo                                         | Writes                                                                                                                                                                                                                                 | Reads                                                                                                                                                      | EF Core referenced by                                                     |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **dotnet/eShop**, Ordering                   | `IOrderRepository : IRepository<Order>` in Domain, with `Add`, `Update`, `GetAsync(id)` and an `IUnitOfWork` property. `OrderingContext : DbContext, IUnitOfWork`, whose `SaveEntitiesAsync` dispatches domain events through MediatR. | `OrderQueries(OrderingContext)` in the Api project: EF `Include` plus manual mapping to view models.                                                       | Infrastructure and Api                                                    |
| **dotnet/eShop**, Catalog (CRUD)             | `CatalogContext` used directly in minimal-API endpoints                                                                                                                                                                                | same                                                                                                                                                       | Api                                                                       |
| **jasontaylordev/CleanArchitecture**         | `IApplicationDbContext` in Application exposes `DbSet<TodoList>`, `DbSet<TodoItem>` and `SaveChangesAsync`. Handlers call `_context.TodoItems.Add(...)`.                                                                               | handlers query `DbSet`s directly                                                                                                                           | **Application** (`Microsoft.EntityFrameworkCore` in `Application.csproj`) |
| **ardalis/CleanArchitecture** (`clean-arch`) | Generic `IRepository<T> where T : IAggregateRoot` from Ardalis.SharedKernel/Ardalis.Specification 10.0.0. `EfRepository<T>(AppDbContext) : RepositoryBase<T>` in Infrastructure. `AddAsync` calls `SaveChangesAsync` itself.           | per-use-case ports such as `IListContributorsQueryService` in UseCases, implemented in `Infrastructure/Data/Queries` with EF projection and `AsNoTracking` | Infrastructure only (Core and UseCases have no EF)                        |

Sources:

- https://raw.githubusercontent.com/dotnet/eShop/main/src/Ordering.Domain/AggregatesModel/OrderAggregate/IOrderRepository.cs
- `…/src/Ordering.Infrastructure/OrderingContext.cs`
- `…/src/Ordering.API/Application/Queries/OrderQueries.cs`
- `…/src/Catalog.API/Apis/CatalogApi.cs`
- https://raw.githubusercontent.com/jasontaylordev/CleanArchitecture/main/src/Application/Common/Interfaces/IApplicationDbContext.cs, `…/src/Application/Application.csproj`
- https://raw.githubusercontent.com/ardalis/CleanArchitecture/main/src/Clean.Architecture.Infrastructure/Data/EfRepository.cs, `…/UseCases/Contributors/List/IListContributorsQueryService.cs`, `…/Infrastructure/Data/Queries/ListContributorsQueryService.cs`
- https://raw.githubusercontent.com/ardalis/Specification/main/src/Ardalis.Specification.EntityFrameworkCore/RepositoryBaseOfT.cs

Both of these are **not an outbox**:

- Jason Taylor's `DispatchDomainEventsInterceptor` publishes events through MediatR in `SavingChangesAsync`, before the commit (`…/src/Infrastructure/Data/Interceptors/DispatchDomainEventsInterceptor.cs`).
- eShop's `SaveEntitiesAsync` also dispatches before `SaveChangesAsync`.

Both run handlers inside the transaction that is about to commit. ADR-0001 needs events persisted in the same transaction and dispatched after it.

## Practitioners (secondary, not read in full)

- **Bogard:** prefers no repositories, and integration tests against the real database. This is primary, through his quote in the Microsoft e-book above.
- **Steve Smith (ardalis):**
  - His template uses generic repositories with specifications for writes and query-service ports for reads, and keeps EF in Infrastructure (primary: his repo).
  - The README describes `clean-arch` as "Best for larger, long-lived applications".
- **Milan Jovanović** (search): the repository "keeps EF Core confined to the Infrastructure layer" and suits teams "that need to enforce the Dependency Rule". He also covers when to skip it. https://milanjovanovic.tech/blog/repository-pattern-csharp
- **Khorikov** (not reached, verify): his posts on specifications argue that a specification earns its place only when the same rule is needed both in memory and in a query. Whether that also applies to repositories was not confirmed.

## What each kind of "service" is

- **Application service:** one use case, orchestrated. It loads an aggregate through a repository, calls one method on it, saves, and returns a DTO. It holds no business rules, per Evans as quoted above. In Amber Row this is the one public class per feature, e.g. `Bottles.Finish(bottleId)`. It is also the deep-module interface the tests use.
- **Domain service:** stateless domain logic that belongs to no single aggregate and is named in the Ubiquitous Language. It lives in Domain, takes domain objects, and has no I/O. Amber Row may need none at first. CODING_STANDARDS already flags behaviour that has drifted off the aggregate. A domain service is the exception when the rule spans aggregates (inference).
- **Infrastructure service:** an adapter that implements a port. Examples are repositories, read ports, the Claude Autofill client, the photo storage port (ADR-0002), the clock, the PDF renderer and the outbox dispatcher. The port is public in Domain or Application; the adapter is `internal` in Infrastructure.

## What goes into a repository

- It works on a whole aggregate and nothing else. Loading by identity, adding and removing are the core. Add a lookup only when a write use case needs it, such as an Owner's Autofill Allowance for this month.
- It returns domain objects, never `IQueryable` (EF docs above), and never DTOs. DTOs come from read ports.
- It has no `Update` method. The change tracker detects the changes.
- It does not commit. The application service commits once through a unit-of-work port, the eShop shape. This keeps "one transaction per use case" explicit, and the outbox rows go into that same `SaveChanges`.
- It owns the aggregate's `Include`s. Owner scoping lives in a named query filter or in the method signature, so no caller can forget it.
- **Specification pattern:** with three aggregates and a few lookups each, intention-revealing methods are clearer. Ardalis.Specification would bring a generic repository and composable queries outside Infrastructure, which works against both the deep-module rule and the per-aggregate rule. Revisit only if the same predicate is ever needed both in memory and in SQL.

## Options compared for this repo

|                                    | (a) Ports for reads and writes                                                      | (b) `DbContext` / `IApplicationDbContext` in Application                                                                                          | (c) Hybrid: aggregate repos for writes, read ports with EF projections                                 |
| ---------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| EF in Application                  | no                                                                                  | yes: `Application.csproj` references EF, and `DbSet<T>`, `Include` and `AsNoTracking` spread into use cases                                       | no                                                                                                     |
| Feature isolation (ArchUnitNET)    | each feature sees only its own ports                                                | a single `IApplicationDbContext` hands every feature every `DbSet`. Per-feature interfaces would avoid that, but then they are just repositories. | same as (a)                                                                                            |
| `InternalsVisibleTo` ban           | ports are public in Domain/Application, adapters `internal` in Infrastructure: fine | `DbContext` must be public, or the port must expose EF types                                                                                      | same as (a)                                                                                            |
| Aggregate integrity                | writes can only load whole aggregates                                               | any handler can `Add` a child entity or query half an aggregate                                                                                   | same as (a)                                                                                            |
| Read side                          | read logic squeezed into repositories, or one more port per query                   | very easy, with projections in the handler                                                                                                        | one port per screen with EF `Select`. This is ardalis's query service and Microsoft's "other channels" |
| Outbox                             | interceptor in Infrastructure, works the same everywhere                            | works too                                                                                                                                         | same as (a)                                                                                            |
| Testing (Testcontainers only)      | through the feature class with real adapters. Mocking is possible but not needed.   | through the feature class with the real database. Mocking is impractical: EF docs reject in-memory and SQLite fakes.                              | same as (a)                                                                                            |
| Tests through the module interface | yes: ports are implementation details behind `Bottles`                              | yes                                                                                                                                               | yes                                                                                                    |
| Cost                               | the most code, because reads go through repositories                                | the least code, at the cost of the boundary                                                                                                       | small: about 3 repositories + 1 unit of work + about 4 read ports                                      |

The real advantages of (b) are less code and the full power of EF in every use case, which is Bogard's argument. Its real costs here are three:

- Application depends on EF, so ArchUnitNET's "Application uses no infrastructure" rule is gone.
- The feature boundary is gone, because every `DbSet` is visible everywhere.
- Aggregate rules depend on reviewer discipline instead of the compiler.

The AI factory produces code at volume, and the owner reviews it. That makes "the compiler forbids it" worth more than usual (inference).

## Outbox with a `SaveChangesInterceptor`

- `ISaveChangesInterceptor` has `SavingChangesAsync` (before the database call), `SavedChangesAsync` (after success) and `SaveChangesFailedAsync`. https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/logging-events-diagnostics/interceptors.md
- "All changes in a single call to `SaveChanges` are applied in a transaction." https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/transactions.md
- So in `SavingChangesAsync`: collect and clear the domain events of the tracked aggregates, and add `OutboxMessage` rows to the same context. They commit atomically with the aggregate, with no explicit transaction. In `SavedChangesAsync`: dispatch in-process after the commit, which also matches the "no background poller" finding in `vercel-container-and-neon-constraints.md`. A sweep on a later request retries leftovers.
- Aggregates only need an events list. A small base type in Domain with no EF dependency is enough.

## Testing

- The Application test project composes the feature class with the real Infrastructure (`AddInfrastructure(connectionString)`) against one Postgres Testcontainer per test assembly. Tests call only `Bottles`, `Cabinets` and the other feature classes.
- Ports exist, but tests use no fakes for them. The exceptions are true externals: the Claude client and the clock.
- Isolation: one transaction per test does not work, because the use case commits and the outbox dispatches after the commit. Use a fresh database per test class, cloned from a migrated template database, or reset between tests (for example with Respawn, which Jason Taylor's template uses) (verify for Npgsql).
- Domain tests stay pure unit tests on the aggregates.

## Recommendation for Amber Row

- **Domain.csproj**: no package references. Each feature folder has its aggregate plus its public repository port. `IUnitOfWork` sits in a shared kernel folder.
- **Application.csproj**: references Domain only, **no EF Core**. Each feature folder has the public feature class, its public DTOs and its public read port. Everything else is `internal`.
- **Infrastructure.csproj**:
  - references Application, Domain, `Npgsql.EntityFrameworkCore.PostgreSQL` 10.x (EF 11 is available, verify Npgsql 11) and `Microsoft.AspNetCore.Identity.EntityFrameworkCore` for the Auth feature
  - `Microsoft.EntityFrameworkCore.Design` with `PrivateAssets="all"`, as ardalis does
  - `AmberRowDbContext : IdentityDbContext<…>, IUnitOfWork` is `internal`, in a shared `Persistence` folder
  - per-feature `IEntityTypeConfiguration`, repositories and readers are `internal` in feature folders
  - one public `AddInfrastructure` extension
  - the migration bundle is built from this project
- **Api.csproj**: references Application, plus Infrastructure for composition only.
- **ArchUnitNET rules**:
  - only `*.Infrastructure` may depend on `Microsoft.EntityFrameworkCore`
  - features may not reach into each other's ports
- **Cross-aggregate checks**, e.g. "this Cabinet belongs to the signed-in Owner" when adding a Bottle: either through `Cabinets`' public class, or as a parameter of the Bottle repository method that the adapter enforces with a join.

```csharp
// Domain/Bottles
public interface IBottleRepository
{
    Task<Bottle?> Find(BottleId id, OwnerId owner, CancellationToken ct);
    void Add(Bottle bottle);
}
// Domain/Shared
public interface IUnitOfWork { Task SaveChanges(CancellationToken ct); }

// Application/Menus
public interface IMenuReader { Task<MenuView?> Read(CabinetId cabinet, CancellationToken ct); }
public sealed record MenuView(string CabinetName, IReadOnlyList<MenuSection> Sections);

// Application/Bottles
public sealed class Bottles(IBottleRepository bottles, IUnitOfWork unitOfWork, IBottleReader reader)
{
    public async Task Finish(BottleId id, OwnerId owner, CancellationToken ct)
    {
        var bottle = await bottles.Find(id, owner, ct) ?? throw new BottleNotFound(id);
        bottle.Finish();
        await unitOfWork.SaveChanges(ct);
    }
}

// Infrastructure/Bottles
internal sealed class BottleRepository(AmberRowDbContext db) : IBottleRepository { /* EF */ }
```

This contradicts no ADR. It implements ADR-0001's outbox, and it keeps ADR-0002's storage port as one more infrastructure service.
