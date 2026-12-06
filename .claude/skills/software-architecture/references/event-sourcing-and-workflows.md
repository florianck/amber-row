# Event sourcing and workflow engines

## History: state, state + journal, or event sourcing

Event sourcing stores _what happened_, not the current state. Loading replays an aggregate's events; lists and searches run on **projections** (read tables derived from events).

```text
 state                                   event sourcing
 orders: id=7 status=Shipped sum=40      1 OrderPlaced {id:7,sum:30}
   UPDATE overwrites the old value       2 ItemAdded   {id:7,+10}
                                         3 OrderPaid   {id:7}
                                         4 OrderShipped{id:7}
                                         state = all events applied in order
```

Sources:

- Martin Fowler, [Event Sourcing](https://martinfowler.com/eaaDev/EventSourcing.html) (2005): complete rebuild, temporal query (state at any time), event replay (fix a wrong event, recompute the consequences).
- Azure Architecture Center, [Event Sourcing pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing): the append-only store is "the system of record"; "a complex pattern that introduces significant trade-offs"; switching in or out is expensive; projections are "eventually consistent"; corrections by "compensating event"; schema changes need versioning or upcasting; long streams need snapshots; delivery "typically at least once"; immutable events collide with personal-data deletion duties. Not for simple CRUD; apply selectively, not all-or-nothing.
- Microsoft e-book: event sourcing "requires you to rearchitect most of your system and introduces many other complexities". [Integration events](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/multi-container-microservice-net-applications/subscribe-events.md)
- Greg Young, [Versioning in an Event Sourced System](https://leanpub.com/esversioning): "The moment you allow a single edit of an event, maintaining a proper audit log becomes impossible." Upcasting, weak schema, copy-and-replace.
- Marten, [events versioning](https://raw.githubusercontent.com/JasperFx/marten/master/docs/events/versioning.md): "it's unavoidable in the living system not to have event schema migrations."

| Gain | Cost |
| --- | --- |
| Complete traceability; history and state cannot diverge | events live forever; old formats must stay readable |
| Reproduce bugs by replaying the exact sequence | no data fix by `UPDATE`; compensating events only |
| New read models built retroactively from old events | projections are extra code and can lag |
| Fits state machines | learning curve for the whole team |

|  | State + journal | Event sourcing |
| --- | --- | --- |
| Truth | the state row | the events |
| History and state can diverge? | yes, if an entry is forgotten | no |
| Rebuild state from history | no | yes |
| Queries | plain SQL | projections |
| Schema change | migration | version events, rebuild projections |

> **Decisive question:** read the history, or derive something from it (rebuild state, new reports retroactively, exact reproduction)? Read → a journal suffices. Derive → event sourcing. _(judgement)_

**Middle way** _(judgement)_: every state transition on the aggregate records a domain event, and exactly those events are stored as the journal. No entry can be forgotten, and a later move to event sourcing stays open.

ES fits better than usual with few aggregate types, few event types and short streams _(judgement)_; Marten: short-lived streams "may reduce the need to keep all event schemas".

**For .NET:** [Marten](https://martendb.io/) (MIT, on PostgreSQL); projections inline (same unit of work, immediate), async (daemon, eventual), or live (computed per request).

**Trigger:** the domain must derive state or analysis from history (money, legally required audit with rebuild, temporal queries), per aggregate. **When NOT:** CRUD; history that is only displayed; personal data that must be erasable and cannot be crypto-shredded; a team without the time to learn versioning.

## Long-running processes: status, saga or workflow engine

**Durable execution** gives a multi-step flow that survives crashes, waits long, retries failed steps and keeps a history. Temporal: it executes workflows "in a resilient manner that automatically handles intermittent failures, and retries failed operations" ([README](https://raw.githubusercontent.com/temporalio/temporal/main/README.md)).

| Product | Hosting | Constraint on workflow code | Licence (2026-11-30) |
| --- | --- | --- | --- |
| Temporal | own Temporal Service (server + stores) or Temporal Cloud; app runs workers | "must be deterministic to support replay"; I/O in activities | server and .NET SDK MIT |
| Durable Task Framework | library in-process; self-run storage or managed scheduler; community-maintained | deterministic (no `DateTime.UtcNow`) | Apache-2.0 |
| Azure Durable Functions / Durable Task SDKs | Functions, sidecar or Durable Task Scheduler | orchestrators "must be deterministic" | MIT |
| Elsa Workflows 3 | library in any .NET app; C#, designer or JSON; EF Core/MongoDB/Dapper persistence | bookmarks; running instances do not migrate automatically ("alterations") | MIT |
| MassTransit saga state machines | over RabbitMQ, Azure Service Bus, SQS | _(unverified)_ | v9 commercial, v8 Apache-2.0 |
| Wolverine sagas | in-process; saga state in the app database | saga = stored state document + message handlers | MIT |

Sources: [Temporal workflow definition](https://raw.githubusercontent.com/temporalio/documentation/main/docs/encyclopedia/workflow/workflow-definition.mdx), [DTFx deterministic constraints](https://raw.githubusercontent.com/Azure/durabletask/main/docs/concepts/deterministic-constraints.md), [Durable Functions code constraints](https://learn.microsoft.com/en-us/azure/azure-functions/durable/durable-functions-code-constraints), [Elsa README](https://raw.githubusercontent.com/elsa-workflows/elsa-core/main/README.md), [Wolverine sagas](https://raw.githubusercontent.com/JasperFx/wolverine/main/docs/guide/durability/sagas.md).

**Replay engines are event sourcing inside.** DTFx "achieves durability through an **event-sourcing** pattern" ([replay and durability](https://raw.githubusercontent.com/Azure/durabletask/main/docs/concepts/replay-and-durability.md)); Temporal replays its event history and fails with a non-determinism error when code no longer matches ([event history](https://raw.githubusercontent.com/temporalio/documentation/main/docs/encyclopedia/event-history/event-history.mdx)). So the versioning cost is the same as event sourcing, except that the _code_ must keep matching old recordings _(judgement)_.

| Option | Serves | Costs |
| --- | --- | --- |
| **Aggregate with a status** (+ outbox for external steps) | one source of truth, plain SQL over all instances, domain language | timers and retries hand-built |
| **Saga in the app database** (Wolverine-style) | message-driven steps, state queryable | message infrastructure |
| **Workflow engine** | durable timers, retries, human steps, visual history | second source of truth; another component to run; determinism and versioning of running flows; technical, not domain, history; querying across isolated instances is awkward |

**Trigger** _(judgement)_: many multi-step processes across several systems, human approvals mid-flow, timers of days or weeks. **When NOT:** one service, a process that is really a state machine on one aggregate, few instances, or scale-to-zero hosting with no worker to run it.

## Review signals

- Event-sourced aggregates whose events are only ever displayed (a journal would do).
- An audit table written by hand beside state changes (divergence risk; the middle way closes it).
- Events edited in place; no versioning strategy; no snapshot plan for long streams.
- A workflow engine orchestrating steps inside one service and one database.
- Status fields toggled from services with no transition rules on the aggregate.
