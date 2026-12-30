---
status: accepted, cross-feature reads amended by ADR-0022, a sixth feature `Tastings` and a second eval console added by ADR-0030
---

# Five feature modules cut across the layers, each behind one public class

The features `Auth`, `Cabinets`, `Bottles`, `Autofill` and `Menus` have the same name everywhere: a namespace in each of the four backend projects, the first OpenAPI tag, a frontend folder, and the query root key. The Printed Menu is part of `Menus`. Layers are separated by csproj references and features by ArchUnitNET rules, so there are 12 csproj (including the `tools/autofill-eval` console) and not one per feature and layer. `Cabinet`, `Bottle`, `Autofill Allowance` and `Autofill Budget` are separate aggregates. The Menu is a read view, not an aggregate.

## Backend

- **Interface:** each Application feature exposes one public concrete class (`Bottles` with `Add`, `Finish`, `MoveTo`, …). It orchestrates and holds no rules; rules live on the aggregates. Everything else is `internal`. There is no mediator and no `IBottles`.
- **Persistence:** writes go through one repository port per aggregate, defined in Domain, which loads and stores whole aggregates. There is no generic `IRepository<T>` and no `IQueryable` crossing the port. A use case commits once through `IUnitOfWork`. Reads go through a read port per feature (`IMenuReader`), implemented as an EF projection.
- **Commits outside the unit of work:** two kinds of write commit on their own, each in its own transaction, never as part of a use case's `IUnitOfWork`:
  - Autofill reserves before Claude is called and releases after the call failed. The reservation must hold while the call runs and be given back even when the request is cancelled, so each change runs in a `DbContext` of its own and never commits the request's other pending changes. Reserving and releasing change an Allowance and the month's Budget together; they lock the Allowance row before the Budget row, so two changes cannot deadlock, and the month's rows are created on first use.
  - `Auth` (`OwnerAccounts`, `Invitations`) goes through ASP.NET Core Identity, whose `UserManager` saves on its own, and locks rows (`FOR UPDATE`) so that concurrent registrations with one token and concurrent sends cannot pass a check together.
- **Reading another feature's table:** a feature that needs a fact from another feature's table reads that row with SQL instead of loading the other aggregate, so it stays free of it: Bottles reads only who owns a Cabinet, and the Menu reads Cabinet and Bottle rows.
- **EF Core only in Infrastructure, with an internal `DbContext`.** EF Core will never be replaced, so this is not about swapping it. An `IApplicationDbContext` would hand every feature the tables of all the others and leave feature isolation to review. The ports are not there for mocking: tests drive the feature class with the real Infrastructure on Testcontainers Postgres, and fake only Claude (`ILabelReader`) and the clock (`TimeProvider`).
- **A port with a single adapter** is allowed only when it guards the dependency rule or an ADR: repositories, readers, `IUnitOfWork`, `ICurrentOwner`, `IPhotoStore` (ADR-0002) and `IPrintedMenuRenderer`.
- **Errors:** an expected rule violation is a returned `Result`, mapped to RFC 9457 `ProblemDetails` at the endpoint. Exceptions are for bugs and outages.
- **Platform:** .NET 10 LTS and EF Core 10, not .NET 11 (STS).

## Frontend

- `src/ClientApp/src/` holds `app` (shell, providers), `routes` (thin TanStack Router files), `features/*`, and the shared modules `components` (shadcn), `i18n`, `state` and `apiClient`. Dependencies point that way only.
- A feature may import another feature only through its `*Queries.ts`, for cache invalidation. UI from two features is combined in a route.
- Beside the five features, the frontend has features without a backend Application feature: `offline` (banner, not-loaded page), `newVersion` (update prompt), `status` (build version, API tag `Status`) and `errorReporting` (Sentry, API tag `ErrorReporting`). They follow the same rules.
- `apiClient/generated/` is generator output only, so the drift check stays exact. The hand-written instance and error mapping sit at the root of `apiClient/`. Type-only imports of `generated/data-contracts.ts` are allowed everywhere; runtime imports of `generated/` only from `apiClient/`.
- There are no wrapper hooks such as `useBottles`. A `queryOptions` object works in both a component and a route loader, which a hook cannot.

## Considered options

- **Feature-Sliced Design** was rejected. Its public API is an `index.ts` barrel, which the repo bans, and it would split Bottle and Cabinet across two slices each.
- **One csproj per feature and layer** was rejected as about 20 projects for five small features.
