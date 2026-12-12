---
status: accepted, bulk-delete consequence amended by ADR-0022, handler consequence amended by ADR-0024, mandatory reactions amended by ADR-0025
supersedes: ADR-0001
---

# Domain events run inside the transaction; the outbox waits for the first external handler

Aggregates raise domain events and the DbContext's save dispatches them to in-process handlers **before commit, in the same transaction**, so a reaction either commits with the use case or rolls it back. This supersedes ADR-0001, which put every event through an outbox. Every v1 handler is plain database work in the same Postgres, such as `CabinetDeleted` removing the Cabinet's Bottles, so an outbox would be untested machinery that agents copy without reason. The first handler that calls something external or slow (Claude, email, heavy CPU) brings the hand-rolled outbox specified in `docs/research/dotnet-domain-events.md`, as a second kind of handler beside the in-transaction one.

## Considered options

- **No library.** MediatR and MassTransit v9 are commercial. Wolverine's durable outbox needs session-level advisory locks, which break behind Neon's transaction pooler. CAP and Brighter are built around a broker. A source-generated mediator adds nothing over resolving `IEnumerable<IDomainEventHandler<T>>` from DI.
- **Cabinet deletion by database cascade** was rejected. It would delete Bottles without their photos and without their own events.

## Consequences

- An event is a `public sealed record` in `Domain.<Feature>.Events`. It carries ids and values only, never aggregates, and has a stable event name, so persisting it later does not depend on CLR names.
- Removing every Bottle of a deleted Cabinet or Owner is one bulk delete that raises no event per Bottle. No Bottle event exists yet; the first one makes that removal load the Bottles instead.
- A handler is `internal sealed` in the reacting feature's Application folder. Only Infrastructure knows the dispatcher. An in-transaction handler makes no external calls.
