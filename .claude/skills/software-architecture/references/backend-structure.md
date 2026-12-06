# Backend structure

## Deployment unit: modular monolith or services

What a message broker between separately deployed services buys, and whether it survives inside one process _(judgement; logical derivation, no source)_:

| A broker between services buys               | Inside one process?  |
| -------------------------------------------- | -------------------- |
| Independent deployment                       | no                   |
| Team autonomy                                | no                   |
| Fault isolation (B down, A keeps running)    | no                   |
| Buffering and replay                         | no, unless an outbox |
| Inverting a dependency's direction           | **yes**              |
| Adding reactions without touching the raiser | **yes**              |

| Option | Serves | Costs |
| --- | --- | --- |
| **Modular monolith**: one deployable, one database, modules with enforced boundaries | simplicity, one transaction, one call stack, cheap hosting | no independent deployment or scaling |
| **Services**: several deployables, each with its own data | team autonomy, independent deploy and scale, fault isolation | distributed transactions are off the table (Helland's _Life beyond Distributed Transactions_, 2007: "the performance costs and fragility make them impractical", [abstract](https://learn.microsoft.com/en-us/archive/blogs/pathelland/presentation-of-life-beyond-distributed-transactions-an-apostates-opinion-at-teched-emea-at-barcelona)); every cross-service effect needs messaging, outbox, idempotency |

**Trigger for services:** several teams that must deploy independently, or parts with radically different scaling or availability needs. **When NOT:** one team, one database, or "for decoupling": modules with enforced boundaries give the decoupling without the network.

## Code structure

Three sources supply the vocabulary _(sources read in full)_:

- Robert C. Martin, "The Clean Architecture" (2012): "source code dependencies can only point inwards." "Nothing in an inner circle can know anything at all about something in an outer circle." https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html
- Jimmy Bogard, "Vertical Slice Architecture" (2018): "Minimize coupling between slices, and maximize coupling in a slice." Then no shared layer abstractions "like repositories, services, controllers" are needed. https://www.jimmybogard.com/vertical-slice-architecture/
- Microsoft's e-book: what matters is "organizing the code so it is aligned to the business problems, and using the same business terms". [DDD-oriented microservice](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice.md)

```text
            dependencies point inwards
  ┌──────────────────────────────────────────────────┐
  │ Api / Infrastructure   (HTTP, EF Core, mail, …)  │
  │   ┌──────────────────────────────────────────┐   │
  │   │ Application   (use cases, ports)         │   │
  │   │   ┌──────────────────────────────────┐   │   │
  │   │   │ Domain   (aggregates, rules)     │   │   │
  │   │   └──────────────────────────────────┘   │   │
  │   └──────────────────────────────────────────┘   │
  └──────────────────────────────────────────────────┘
```

| Option | Shape | Serves | Costs |
| --- | --- | --- | --- |
| **Clean Architecture, layer-first** | Domain, Application, Infrastructure, Api projects; folders by technical kind | dependency rule checked by csproj references; domain free of EF and HTTP | one feature is spread over four projects and many folders; nothing stops feature A reaching into feature B |
| **Vertical slices** | one folder per request/use case, each free to use EF directly | locality per use case, little ceremony, each slice picks its own style | shared rules drift into duplicated slices unless a domain model is kept; dependency direction is convention |
| **Feature modules across layers** | Clean Architecture projects, each cut into the same feature namespaces; features isolated by architecture tests | dependency direction _and_ feature ownership, both checkable | needs fitness functions to be real; more structure than a CRUD app needs |
| **One project per feature and layer** | `Ordering.Domain`, `Ordering.Application`, … | compiler-enforced feature isolation | project count multiplies (5 features × 4 layers = 20 projects) |

The "sweet spot" for one service with real rules _(judgement)_: layers for dependency direction, features for ownership. Vertical slices fit better when most features are CRUD and the team values speed over a shared domain model.

**Tipping drivers.** Many writers or agents and a long lifespan favour checkable boundaries (feature modules + fitness functions). A small CRUD app with a short lifespan favours vertical slices or plain layers. Domain rules shared by several use cases favour keeping a domain layer, whatever the slicing.

## Feature interface: one class or a mediator

| Option | Serves | Costs |
| --- | --- | --- |
| **One public application class per feature** (`Orders.Place`, `Orders.Cancel`), everything else internal | a deep module: small interface, navigable by "go to definition", tests drive the same interface | the class grows with the feature; split by sub-feature when it does |
| **Mediator** (request objects + handlers, pipeline behaviours) | cross-cutting behaviours in one pipeline; one file per use case | indirection hides the call graph; MediatR is commercial since 2025: version 15 ships under Reciprocal Public License 1.5 or a paid licence (NuGet package `LICENSE.md`, checked 2026-11-29) |
| **Controllers/endpoints call handlers directly** | minimal ceremony | each endpoint picks its own pattern unless reviewed |

**When NOT a mediator:** the pipeline holds only logging and validation that ASP.NET Core middleware or endpoint filters already do. A source-generated mediator (`Mediator` by martinothamar, MIT) avoids the licence but not the indirection.

## Errors

| Option | Serves | Costs |
| --- | --- | --- |
| **Expected rule violations as returned results** (`Result`), mapped to RFC 9457 Problem Details at the endpoint; exceptions for bugs and outages | the signature shows what can fail; no exception for control flow | every caller handles the result |
| **Exceptions for everything**, mapped by middleware | less code at call sites | failure modes invisible in the interface |

_(judgement; RFC 9457: https://www.rfc-editor.org/rfc/rfc9457)_

## Review signals

- Project references: does Domain reference EF Core, ASP.NET Core or Infrastructure? (dependency rule broken)
- `using` of another feature's internal namespace; `public` types that only one feature uses.
- One feature's change touching many folders across projects (locality lost) vs one folder (slices).
- `IMediator.Send` everywhere with handlers holding business rules (rules belong on aggregates, see [domain-logic.md](domain-logic.md)).
- Several deployables sharing one database: services in name, a distributed monolith in fact.
- Is there any fitness function at all? See [testing-and-enforcement.md](testing-and-enforcement.md).
