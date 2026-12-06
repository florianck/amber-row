# Domain logic

## Where the rules live

| Option | Shape | Serves | Costs |
| --- | --- | --- | --- |
| **Transaction script** | one procedure per use case reads, decides, writes | simplest code; perfect for CRUD | rules shared by several use cases get duplicated; any code can set any field |
| **Anemic model** | entities with public setters, rules in services | familiar | Fowler: "hardly any behavior on these objects, making them little more than bags of getters and setters", "just a procedural style design" ([AnemicDomainModel](https://martinfowler.com/bliki/AnemicDomainModel.html)) |
| **Rich domain model** | entities and value objects own their rules and state transitions | invariants hold everywhere; rules testable without a database | more design work; needs ORM mapping of private state |
| **Event-sourced domain model** | see [event-sourcing-and-workflows.md](event-sourcing-and-workflows.md) | full history | highest cost |

Fowler's definition of the rich model: "An object model of the domain that incorporates both behavior and data." https://martinfowler.com/eaaCatalog/domainModel.html

Microsoft qualifies the anti-pattern verdict: for a CRUD service the anemic model is "not an anti-pattern"; with many changing business rules it "might be an anti-pattern". "DDD approaches should be applied only if you are implementing complex microservices with significant business rules. Simpler responsibilities, like a CRUD service, can be managed with simpler approaches." [E-book, Domain Model](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model.md), [DDD-oriented microservice](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice.md)

**The answer is per feature.** Rich where there are invariants and state transitions; thin where it is CRUD _(judgement)_. The choice is independent of whether features talk by events or calls.

Khononov's published decision tree (_Learning Domain-Driven Design_, O'Reilly 2021, ch. 10 "Tactical Design Decision Tree"; chapter structure confirmed, branches _(unverified)_, from memory):

```text
Money, audit log required, or deep behaviour analysis?
├─ yes → event-sourced domain model
└─ no
   ├─ complex business logic (rules, invariants, algorithms)? → domain model
   └─ simple
        ├─ complex data structures? → active record
        └─ otherwise                → transaction script
```

**When NOT a rich model:** forms over tables, reference data, admin screens, reports. Forcing aggregates onto CRUD adds mapping and ceremony with no invariant to protect.

## DDD building blocks

From Evans, _Domain-Driven Design_ (2003; book _(unverified)_, quotes via the e-book above):

| Block | What it is |
| --- | --- |
| **Entity** | defined by identity, not values |
| **Value object** | defined by value, immutable, validates itself on creation (`Email`, `OrderId` instead of `Guid`) |
| **Aggregate** | objects that "must be consistent together", loaded and saved as a whole |
| **Aggregate root** | the "only entry point for updates to the aggregate" |
| **Repository** | loads and saves whole aggregates, one per aggregate root (see [persistence.md](persistence.md)) |
| **Domain service** | stateless rule spanning several aggregates; takes them as parameters; no I/O |
| **Domain event** | a fact in the past tense (`OrderPlaced`) |
| **Application service** | the use case; "kept thin. It does not contain business rules or knowledge, but only coordinates tasks and delegates work" |

**Value objects are the cheapest win** _(judgement)_: typed ids and self-validating values cost little and remove whole classes of bugs, even in a CRUD feature.

Strategic DDD in two lines: the **ubiquitous language** (one glossary used by experts and code alike) is worth more than the tactical patterns; a **bounded context** is where a term has exactly one meaning.

## Aggregate rules

1. Access only through the root.
2. Reference other aggregates by id only, never by navigation property. The e-book: "good practice … to disallow direct navigation between aggregates and only having the foreign key (FK) field".
3. Valid after every method; no caller can make it invalid.

What belongs inside: everything that must be consistent _immediately and together_. "Those entities that need to be transactionally consistent are what forms an aggregate." (e-book)

**Keep aggregates small.** Vaughn Vernon, "Effective Aggregate Design" I–III (2011), https://www.dddcommunity.org/library/vernon_2011/: model true invariants in consistency boundaries; design small aggregates; reference others by identity; use eventual consistency outside the boundary. Large aggregates fail on concurrent-user conflicts, performance and scale.

**One aggregate per transaction is a rule of thumb, not a law.**

- Vernon, part I: "a properly designed bounded context modifies only one aggregate instance per transaction in all cases", called "a rule of thumb". Motive: lock contention, performance, scale.
- Vernon, part II, "Reasons To Break the Rules": UI convenience (batch create), missing technical means (no messaging, timers, background threads), mandated global transactions, query performance; but "we don't go in search of excuses".
- Bogard and others "are okay with spanning a single transaction across several aggregates" when the others are side effects of the same command (via the e-book).
- The e-book's warning: if an operation _always_ needs several aggregates atomically, "you might ask whether your aggregate should be larger or wasn't correctly designed".
- In a monolith with one database, several aggregates in one commit are fine; the scaling motive rarely applies _(judgement)_.

## Application service vs aggregate

> The domain model decides; the application service organises.

```text
  Application service                     Aggregate
 ┌───────────────────────────────┐      ┌───────────────────────────────┐
 │ 1. loads                      │      │ checks rules                  │
 │ 2. fetches missing facts      │      │ changes state                 │
 │ 3. asks the aggregate ────────┼────► │ rejects with an error         │
 │ 4. commits                    │      │ records events                │
 │ 5. returns                    │      │                               │
 │ knows: DB, clock, current user│      │ knows: only itself; no I/O    │
 └───────────────────────────────┘      └───────────────────────────────┘
```

The e-book: domain logic belongs "within the aggregate roots…, child entities, or domain services, but not within the command handler". [Application layer](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-application-layer-implementation-web-api.md)

```csharp
// Application service: organises
public async Task<Result> MoveTo(ItemId itemId, FolderId targetId, CancellationToken ct)
{
    var item = await items.Find(itemId, ct);
    var target = await folders.Find(targetId, ct);
    if (item is null || target is null) return Result.NotFound();
    var result = item.MoveTo(target.Id, target.OwnerId);   // aggregate decides
    if (result.IsFailure) return result;
    await unitOfWork.SaveChanges(ct);                      // one commit
    return Result.Ok();
}
```

Three placement questions _(judgement; the split itself is Evans')_:

| Question | Yes | No |
| --- | --- | --- |
| Would a domain expert state it as a rule? | aggregate | service |
| Does it need I/O (DB, clock, HTTP, current user)? | service fetches it and passes it in | aggregate |
| Can it be tested without a database? | aggregate | service |

Grey zones:

- **Uniqueness** ("no owner has two folders with the same name"): the aggregate cannot see the others. The service checks the repository _and_ the database has a unique index; only the index survives two concurrent requests _(judgement; the constraint error on concurrent insert is in the [EF Core concurrency docs](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/concurrency.md))_.
- **Rule across aggregates**: a domain service, aggregates as parameters, no I/O.

## Review signals

- An `if` over an aggregate's fields in a service or handler, followed by a property set: the rule belongs on the aggregate.
- Public setters on entities in a feature with invariants.
- A repository or `DbContext` injected into an entity.
- Navigation properties between aggregates; one aggregate loading another's children.
- `Guid`/`string` ids passed around where typed ids would catch mix-ups.
- Not a smell: a service that only loads, calls one method and saves. That is the target.
- Over-engineering signal: aggregates, value objects and domain events on a feature that only edits rows.
