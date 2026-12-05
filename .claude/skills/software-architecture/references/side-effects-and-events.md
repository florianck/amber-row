# Side effects: call, event or orchestrator; in transaction or outbox

## Something must happen outside the aggregate

Example: a folder is deleted; its items must go.

```text
 A: direct call          B: domain event                C: orchestrator
 Folders ──► Items       Folders ──raises──► FolderDeleted   FolderRemoval
                                     ▲                         │       │
 cycle if Items                      │ reacts                  ▼       ▼
 already uses Folders        Items: handler               Folders   Items
```

|  | A: direct call | B: event | C: orchestrator |
| --- | --- | --- | --- |
| Flow readable in the use case | high | low | high |
| Coupling | raiser knows target | target knows raiser | neither knows the other |
| Cycle risk | yes | no | no |
| Cost | none | dispatcher, handlers, "who reacts?" searches | one more class, and someone must know it is the entry point |
| Adding a reaction | edit the raiser | add a handler | edit the orchestrator |

The critique of events, Martin Fowler, "What do you mean by 'Event-Driven'?" (2017), https://martinfowler.com/articles/201701-event-driven.html: event notification "implies a low level of coupling, and is pretty simple to set up", but a flow across notifications "can be hard to see … as it's not explicit in any program text. Often the only way to figure out this flow is from monitoring a live system." "The pattern is still very useful, but you have to be careful of the trap."

The counter-position: Microsoft's e-book calls domain events the "preferred way to trigger side effects across multiple aggregates within the same domain", because "side effects can be expressed explicitly". [E-book, domain events](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation.md). Both hold: the event makes the fact explicit and the reaction implicit _(judgement)_.

### The handler-deletion test

Hohpe and Woolf, _Enterprise Integration Patterns_ (2003): a [Command Message](https://www.enterpriseintegrationpatterns.com/patterns/messaging/CommandMessage.html) invokes a procedure, an [Event Message](https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventMessage.html) notifies. Bogard: "If I cared enough to have the side effects occur, I would instead just couple myself directly to that other service" ([A better domain events pattern](https://lostechies.com/jimmybogard/2014/05/13/a-better-domain-events-pattern/)).

> **Delete the handler. Is the use case still correct?** No → it is a command: part of the use case, make it visible. Yes → a real event.

| Raiser → reaction | Correct without the handler? | So |
| --- | --- | --- |
| folder deleted → remove its items | no, orphans | command, part of the use case |
| item consumed → bump a statistic | yes | event |
| user registered → welcome email | yes | event, external → outbox |
| item added → check whether the folder is full | no, the check is the rule | inside the use case |

### Decision _(judgement)_

| Situation | Means |
| --- | --- |
| Everything inside one aggregate | application service + aggregate |
| Mandatory part of the use case, no cycle | direct call |
| Mandatory, but a call would create a cycle | event in the transaction, or orchestrator |
| Optional reaction, database work only | event in the transaction |
| Optional reaction, external or slow | event through an outbox |

Default: the direct call; the event is the justified exception. Decoupling costs traceability. When the drivers include "add reactions without touching the raiser" (extensibility ranked high), events move up, and the handler-deletion test still keeps mandatory steps visible.

## In the transaction or through an outbox

Both answer: **does the handler run before or after the commit?**

|  | In the transaction | Outbox |
| --- | --- | --- |
| Timing | before commit | after commit |
| Handler fails | use case fails | use case stands, handler retried |
| Consistency | immediate | eventual |
| Allowed work | same database only | anything, external and slow |
| Idempotent handlers | not needed | mandatory (at-least-once) |
| Extra parts | dispatcher (~50 lines) | table, claim, retry, poison handling, clean-up, alert |
| Debugging | one call stack | spread over time |

Rule of thumb: **should a failure in the reaction prevent the use case?** Yes → in the transaction. No → outbox _(judgement; the e-book frames the same switch as "same transaction or … different transactions")_.

Sources on dispatch timing: the e-book collects events and dispatches "right before or right after committing", calling pre-commit "the simplest approach when using EF Core and a relational database … valid in many business cases" and eShop's choice. Bogard (2014): dispatch "just before we commit our transaction". Udi Dahan, [Domain Events – Salvation](https://udidahan.com/2009/06/14/domain-events-salvation/) (2009): handlers run in the same thread and transaction, so avoid blocking calls like SMTP there. Everyone agrees on **deferred dispatch**: collect on the aggregate, dispatch at the unit-of-work boundary, never raise-and-handle inline.

An external effect inside the transaction is the failure this prevents:

```text
 BEGIN
   create user
   └─ handler: send email   ✉ sent
 COMMIT ✗ fails             user does not exist, email does
```

### The outbox is a named pattern, not a hack

The problem is the **dual write**: two systems must change together without a shared transaction. Commit first and crash → data without effect ("zombie record"); send first and crash → effect without data ("ghost message", [NServiceBus outbox](https://raw.githubusercontent.com/Particular/docs.particular.net/master/nservicebus/outbox/index.md)).

- Chris Richardson, [Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html): "2PC is not an option"; messages go out iff the transaction commits; the relay "might publish a message more than once".
- [AWS Prescriptive Guidance](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) and [Azure Architecture Center](https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos): at-least-once, idempotent consumers, ordering costs effort.
- Alternatives: two-phase commit (an email server or foreign API does not take part); hoping nothing crashes; event sourcing (same idea, rebuilds the whole system).

Honest costs: duplicates are normal (NServiceBus: the outbox "is _expected_ to generate duplicate messages from time to time"); ordering is realistic per aggregate, not globally _(judgement)_; delay that tests and UI must handle; operations (clean-up, poison rows, alerts). For irreversible external effects (charging a card), the receiving side must deduplicate by a key you send; your own idempotency is not enough _(judgement)_.

**Trigger:** the first handler whose work cannot join the database transaction (external API, email, slow CPU) or must not roll back the user's action. **When NOT:** every handler is database work in the same database; an outbox then is untested machinery that gets copied without reason.

### Minimal hand-rolled outbox (when triggered)

About 200–300 lines plus tests _(estimate)_:

- **Write** one row per event in the same `SaveChanges` (a `SaveChangesInterceptor` or `SaveChangesAsync` override): `id`, stable `event_name` (not the CLR type name), `payload`, `occurred_at`, `attempts`, `next_attempt_at`, `processed_at`, `last_error`.
- **Claim** with `FOR UPDATE SKIP LOCKED` and a lease; row locks work through transaction-mode poolers, advisory locks and `LISTEN/NOTIFY` do not.
- **Drain** after commit in the request, on later requests, and from a scheduled job; on scale-to-zero hosting there is no always-on worker.
- **Idempotency**: naturally idempotent handlers, or a `processed_messages(message_id, handler)` row in the handler's transaction.
- **Retries** with backoff and a cap; **poison** rows kept, flagged and alerted, never blocking others; **retention** clean-up.

### Libraries (NuGet, checked 2026-11-29)

| Package | Licence | Note |
| --- | --- | --- |
| MediatR 15 | RPL 1.5 or commercial | in-process dispatch only |
| MassTransit 9 | commercial (v8 Apache-2.0, frozen) | broker-oriented |
| Wolverine | MIT | durable outbox needs a background agent and session-level advisory locks: "Avoid PgBouncer … in transaction-pooling mode" ([docs](https://github.com/JasperFx/wolverine/blob/main/docs/guide/durability/postgresql.md)) |
| DotNetCore.CAP | MIT | broker transports; polling retries assume a live process |
| Paramore.Brighter | MIT | outbox targets an external broker |
| NServiceBus | RPL 1.5 or commercial | full messaging platform |

In-process dispatch needs no library: resolve `IEnumerable<IDomainEventHandler<T>>` from DI. **Tipping drivers:** a broker or always-on host favours a library; scale-to-zero, a transaction pooler or a licence constraint favours hand-rolling.

## Event design rules _(judgement)_

- Events carry ids and values, never entities; each has a stable name.
- Handlers live in the reacting feature, internal; only Infrastructure knows the dispatcher.
- In-transaction handlers change tracked aggregates only: no `SaveChanges`, no external I/O. That line is checkable by a fitness function.
- An event exists only with a handler or as a named domain fact; core logic stays out of handlers.

## Review signals

- Email, HTTP or file writes inside a transaction or an in-transaction handler (High: dual write).
- An outbox with no external handler (over-engineering) or external handlers with no outbox.
- Handlers that would fail the deletion test: mandatory steps hidden behind events.
- Events raised and handled inline instead of deferred; events carrying entities; CLR type names persisted.
- Non-idempotent outbox handlers; no poison handling; no alert.
