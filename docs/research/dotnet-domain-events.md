# Domain events in a .NET 10 / EF Core 10 app (researched 2026-11-29)

Question: is ADR-0001's design the right way to do domain events in a small, long-lived, agent-written ASP.NET Core + EF Core + Neon app that runs as one scale-to-zero container on Vercel? The proposed design: public event records in the raising feature's Domain namespace, internal handlers in the reacting feature's Application folder, an outbox plus dispatcher in Infrastructure, and an ArchUnitNET rule that a feature sees only other features' events and ids. Is it over-engineering? Should we use a library or hand-roll? Which events would v1 actually have?

**Source caveat.** This session's network blocked `learn.microsoft.com`, `jimmybogard.com`, `lostechies.com`, `udidahan.com`, `milanjovanovic.tech`, `event-driven.io`, `dev.to`, `devblogs.microsoft.com` and `dddcommunity.org`. Facts from primary sources were read in full from:

- the Microsoft e-book's Markdown source in `dotnet/docs`
- eShop's source (`dotnet/eShop`, `main`)
- EF Core docs source (`dotnet/EntityFramework.Docs`)
- the Wolverine, CAP and Brighter docs and READMEs on GitHub
- the NuGet API, including `.nuspec` files and the licence files inside the packages

Positions of Bogard, Dahan, Vernon, Jovanović and Dudycz come from search snippets of their own pages, or from quotes in the Microsoft e-book, and are marked (verify) where only a snippet backs them.

## Verdict

1. **Events: yes, but only a few, and pre-commit by default.** In-process domain events are standard practice. Microsoft's e-book and eShop do exactly this, and the code is about 50 lines. That is not over-engineering. Building an **outbox in v1 is premature**: no v1 handler needs post-commit delivery (see "v1 events"). An outbox in v1 would be untested machinery that agents copy without reason.
2. **No library.**
   - MediatR and MassTransit v9 are commercial.
   - Wolverine's durable outbox needs session-level advisory locks, which break on Neon's transaction pooler. It also needs background agents.
   - CAP and Brighter are built around a broker.
   - A source-generated mediator (martinothamar `Mediator`, MIT) would work, but it adds nothing over `IEnumerable<IDomainEventHandler<T>>` from DI.
3. **Where types live: the proposal is right**, with three changes:
   - Events carry ids and values only, never entities.
   - Every event has an explicit, stable event name (`bottles.bottle-finished`), so that rows persisted later do not depend on CLR type names.
   - The dispatcher lives in Infrastructure. Dispatch happens in the DbContext's save path, not in arbitrary use-case code.
4. **Dispatch timing:**
   - v1 runs handlers **before commit, in the same transaction and DbContext** (eShop's choice).
   - A second handler kind, **post-commit through a small hand-rolled outbox**, is added only when the first handler appears whose work cannot join the DB transaction. Examples: a Claude call, an email, slow CPU work.
   - Write down the outbox contract now (below) so that step stays mechanical.
5. **ArchUnitNET rules:**
   - Application code of feature A may depend on Domain code of feature B only through `B.Events` and B's id types.
   - Event types are immutable sealed records with no reference to aggregates.
   - Handlers are `internal sealed`.
   - Only Infrastructure references the dispatcher.
6. **This contradicts ADR-0001.** ADR-0001 says events are "written to an outbox table in the same transaction and dispatched … in-process". The recommendation defers the outbox, so a new ADR should supersede or amend ADR-0001 (owner decision). If the owner keeps the outbox in v1, use the minimal design under "Hand-rolled outbox".

## Domain events vs integration events, pre- vs post-commit

- **Domain events** are "just messages pushed to a domain event dispatcher, which could be implemented as an in-memory mediator". **Integration events** "propagate committed transactions … to additional subsystems … they should occur only if the entity is successfully persisted", and "should always be asynchronous". Source: Microsoft e-book, _Domain events: design and implementation_, `dotnet/docs` `docs/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation.md`.
- The e-book on timing: dispatch "right before or right after committing the transaction … it determines whether you will include the side effects as part of the same transaction or in different transactions. In the latter case, you need to deal with eventual consistency". It calls pre-commit "the simplest approach when using EF Core and a relational database … valid in many business cases … the approach used in the ordering microservice in eShop" (same file).
- **eShop today** does exactly that. `OrderingContext.SaveEntitiesAsync` calls `_mediator.DispatchDomainEventsAsync(this)` and then `base.SaveChangesAsync`. Integration events go to an `IntegrationEventLog` table inside the same transaction (`TransactionBehavior`) and are published to the bus **after** `CommitTransactionAsync`. https://github.com/dotnet/eShop/blob/main/src/Ordering.Infrastructure/OrderingContext.cs, `src/Ordering.API/Application/Behaviors/TransactionBehavior.cs`. So eShop runs domain events pre-commit and integration events post-commit through an outbox-style log.
- **Amber Row has one process, one database, no other subsystem.** Strictly speaking it has no integration events. Its "post-commit" need is not about other services. It covers side effects that must not roll back the user's action or cannot take part in the transaction (external API, slow CPU).

When each fits:

|             | Pre-commit (same transaction)                              | Post-commit (outbox)                                                 |
| ----------- | ---------------------------------------------------------- | -------------------------------------------------------------------- |
| Consistency | atomic: handler failure rolls back the use case            | eventual; use case succeeds even if a handler fails                  |
| Right for   | changes to other aggregates in the same DB                 | external calls, slow or CPU work, anything retryable                 |
| Cost        | ~50 LOC, no new tables                                     | table, claim/retry/poison logic, idempotent handlers, drain triggers |
| Risk        | a buggy handler blocks the main action; longer transaction | duplicates, delay, the "has it run yet?" question in tests and UI    |

## Positions of the usual authorities

- **Udi Dahan** (_Domain Events – Salvation_, 2009): a static `DomainEvents.Raise` whose handlers run "on the same thread within the same transaction", so avoid blocking calls like SMTP in them. He said his handlers usually "just send a one-way message … using transactional means". https://udidahan.com/2009/06/14/domain-events-salvation/ (snippet, verify). The e-book rejects the static, immediate dispatch because it makes testing and debugging harder.
- **Jimmy Bogard** (_A better domain events pattern_, 2014): collect events on the entity, dispatch "just before we commit our transaction". "I want the side effects of a domain event to occur within the same logical transaction, but not necessarily in the same scope of raising the domain event." This is quoted in the Microsoft e-book: https://lostechies.com/jimmybogard/2014/05/13/a-better-domain-events-pattern/. His later series _Life Beyond Distributed Transactions_ covers outbox-style dispatching and failure recovery for when work leaves the DB: https://jimmybogard.com/life-beyond-distributed-transactions-an-apostates-implementation-dispatching-example/ (titles only, verify).
- **Vaughn Vernon** (_Effective Aggregate Design_ part II, _IDDD_ ch. 10): "Use eventual consistency outside the boundary". "If executing a command on one Aggregate instance requires that additional business rules execute on one or more other Aggregates, use eventual consistency". He delivers this through domain events published to asynchronous subscribers. https://www.dddcommunity.org/wp-content/uploads/files/pdf_articles/Vernon_2011_2.pdf (snippet, verify). The e-book quotes Evans with the same rule and calls the question "controversial", noting that "both approaches … can be right".
- **Milan Jovanović**:
  - Domain events stay inside a module; integration events cross module boundaries "in separate transactions".
  - The outbox gives at-least-once delivery, so consumers must be idempotent.
  - Outbox rows can be written from a `SaveChangesInterceptor`.
  - Sources (snippets, verify): https://milanjovanovic.tech/blog/event-driven-communication-modules, https://www.milanjovanovic.tech/blog/implementing-the-outbox-pattern
- **Oskar Dudycz**:
  - Separates **internal** events (granular, module scope) from **external** events (enriched summaries for other modules). https://event-driven.io/en/internal_external_events/
  - Explains delivery guarantees and how a careless relay can skip outbox rows. https://event-driven.io/en/Outbox_Inbox_patterns_and_delivery_guarantees_explained/
  - Both snippets only, verify.
- **Synthesis:** everyone agrees on deferred dispatch, meaning events are collected and dispatched at the unit-of-work boundary, never raised-and-handled inline. They disagree on pre- vs post-commit, and it depends on the handler. An outbox is the agreed answer once a side effect leaves the transaction, and then handlers must be idempotent.

## Libraries (versions and licences checked on NuGet, 2026-11-29)

| Package                                             | Latest              | Licence                                                                                         | Fit here                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MediatR                                             | 15.0.0 (2026-11-12) | `LICENSE.md` in the package: Reciprocal Public License 1.5, or Lucky Penny's commercial licence | No. RPL is copyleft, the commercial licence is paid (a free community tier exists: verify terms), and AGENTS rules forbid MediatR.                                                                                                                                                                                                                                                                                                                    |
| MassTransit                                         | 9.3.0 (2026-11-18)  | `licenseUrl` https://massient.com/license (commercial); last v8 is 8.5.12, Apache-2.0           | No: commercial, broker-oriented; v8 is frozen.                                                                                                                                                                                                                                                                                                                                                                                                        |
| Mediator (martinothamar) `Mediator.SourceGenerator` | 3.0.2 (2026-03-22)  | MIT (package `LICENSE`)                                                                         | Possible but unnecessary; adds a dependency for a `foreach` over DI handlers.                                                                                                                                                                                                                                                                                                                                                                         |
| WolverineFx (+ `.EntityFrameworkCore`)              | 6.66.0 (2026-11-27) | MIT                                                                                             | **No.** The durable outbox relies on a `DurabilityAgent` running in the background and on leader election that "holds a **session-level PostgreSQL advisory lock**". Wolverine docs say to "Avoid PgBouncer … in transaction-pooling mode … This _will_ break leader election". Neon's pooler is PgBouncer in transaction mode. https://github.com/JasperFx/wolverine/blob/main/docs/guide/durability/postgresql.md, `docs/guide/durability/index.md` |
| DotNetCore.CAP                                      | 10.0.2 (2026-08-01) | MIT                                                                                             | No. The README lists only broker transports (Kafka, RabbitMQ, ASB, SQS, NATS, Redis Streams, Pulsar). Retries run on a polling schedule (`FailedRetryInterval`, fallback window 4 min), which assumes a live process. https://github.com/dotnetcore/CAP                                                                                                                                                                                               |
| Paramore.Brighter (+ `.Outbox.PostgreSql`)          | 10.8.2 (2026-11-23) | MIT                                                                                             | No. The outbox (`DepositPost`/`ClearOutbox`) targets an external broker; its in-memory transport is "for testing". https://github.com/BrighterCommand/Brighter                                                                                                                                                                                                                                                                                        |

All the durable options assume an always-on process (a poller, sweeper or durability agent). Amber Row has none (`docs/research/vercel-container-and-neon-constraints.md`). A library would fight the hosting model and add a large dependency for a handful of events. **Hand-roll.**

Supporting packages: `TngTech.ArchUnitNET` 0.13.5 (2026-10-26, Apache-2.0), `Testcontainers.PostgreSql` 4.17.0 (2026-11-16, MIT). EF Core 10.0.15 is the newest 10.x patch. EF Core 11.0.0 is also on NuGet (STS); stay on 10 LTS.

## v1 events, honestly

From `docs/requirements.md` and `GLOSSARY.md`. The CODING_STANDARDS examples don't hold up in v1:

- Thumbnails: photos are downscaled in the browser, per the Vercel research.
- Menu regeneration: the Menu is a query, and the Printed Menu renders on request.
- Notifications: there is no email.

Candidates that would actually exist:

| Event (raiser)                                         | Handler (reactor)                                                               | Kind                                                                                                                           |
| ------------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `CabinetDeleted` (Cabinets)                            | Bottles: remove or Finish the Cabinet's Bottles, delete their photos            | pre-commit; or no event at all if the Cabinet invariant is "only empty Cabinets can be deleted" (domain decision for grilling) |
| `OwnerRegistered` (Auth)                               | Cabinets: create a first Cabinet; Autofill: open the Owner's Autofill Allowance | pre-commit (or lazy creation, which needs no event)                                                                            |
| `OwnerDeleted` (Auth), if account deletion is in scope | Cabinets, Bottles, Autofill: delete the Owner's data                            | pre-commit                                                                                                                     |
| `BottleAdded` / `BottleFinished` (Bottles)             | none in v1; future: "print this Menu Page" prompt, cache invalidation, stats    | none yet                                                                                                                       |

So v1 has **0 to 3 handlers, all pure database work on other aggregates in the same Postgres**. None needs post-commit delivery. Autofill consumes the Allowance inside its own use case, because the allowance check must be atomic with the call. This changes the recommendation: keep the event seam for extensibility, which is the owner's explicit requirement, but **don't build the outbox until a handler needs it**.

## Pre-commit dispatch in EF Core 10

- Aggregates record events in a protected list and expose them read-only. Infrastructure reads `ChangeTracker.Entries<IHasDomainEvents>()`, clears the lists and dispatches, **looping** until no new events appear (handlers may raise more), with a depth cap. eShop's `MediatorExtension.DispatchDomainEventsAsync` is the template, minus MediatR.
- Do it in the DbContext's `SaveChangesAsync` override, which is eShop's place. `ISaveChangesInterceptor.SavingChangesAsync` is the alternative (EF docs, `entity-framework/core/logging-events-diagnostics/interceptors.md`). Whether EF re-runs `DetectChanges` after the interceptor for entities a handler modified is not confirmed (verify); the override avoids the question.
- Wrap the use case in one execution-strategy scope. EF docs: manual transactions "are incompatible with implicitly invoked retrying execution strategies", and `EnableRetryOnFailure` is planned for Neon wake-ups (`entity-framework/core/saving/transactions.md`).
- Handler contract: `internal sealed class X : IDomainEventHandler<BottleFinished>`. It changes tracked aggregates only and never calls `SaveChanges` or external I/O. That last rule is the line between pre-commit and post-commit handlers, so an ArchUnitNET rule can enforce it: pre-commit handlers must not depend on HTTP clients or ports to external services.

## Hand-rolled outbox: the minimal correct version (when needed)

This is what "small but correct" means here, about 200–300 LOC plus tests (estimate). Each point is a standard outbox property from the sources above.

- **Write:** in the same `SaveChanges`, one row per event for each post-commit handler kind. Columns: `id uuid` (v7), `event_name`, `payload jsonb`, `occurred_at`, `attempts`, `next_attempt_at`, `processed_at`, `last_error`. Serialize by the explicit event name, not the CLR name, so renames and refactors don't orphan rows.
- **Claim:** `UPDATE … SET next_attempt_at = now() + lease WHERE id IN (SELECT id … WHERE processed_at IS NULL AND next_attempt_at <= now() ORDER BY occurred_at LIMIT n FOR UPDATE SKIP LOCKED) RETURNING *`. Row locks are transaction-scoped and work through Neon's pooler. Advisory locks and `LISTEN/NOTIFY` do not (Vercel/Neon research).
- **Drain triggers** (no always-on worker):
  1. after commit, inside the same request, before the response
  2. on later requests: a cheap "any due rows?" check
  3. Vercel's daily cron hitting a protected endpoint

  Whether a .NET container keeps CPU after the response is flushed is unknown (verify), so don't rely on `Response.OnCompleted`.

- **Idempotency:** delivery is at-least-once, because a crash between handler success and `processed_at` replays the row. Either each handler is naturally idempotent, or a `processed_messages(message_id, handler)` row is written in the handler's own transaction.
- **Retries:** exponential backoff in `next_attempt_at`, with a small attempt cap (e.g. 5).
- **Poison:** after the cap, set `failed_at` and keep the row. Report it through logs and a health or admin query, and never block other rows.
- **Ordering:** only per aggregate, via `occurred_at`. No global order is promised, and handlers must not depend on one. A skipped-row bug in a relay is Dudycz's warning; claiming with `SKIP LOCKED` per row avoids gap-based cursors.
- **Retention:** delete processed rows older than N days in the daily cron (Neon storage is small).

## Testing through module interfaces with Testcontainers

- Test the behaviour, not the dispatcher. Example: call the Cabinets feature's public class to delete a Cabinet, then assert through the Bottles feature's public class that its Bottles are gone. This works with internal handlers and no `InternalsVisibleTo`, and survives a refactor from pre-commit to outbox.
- Use real Postgres: `Testcontainers.PostgreSql` (MIT) with the production migrations, because `SKIP LOCKED`, `jsonb` and transaction behaviour are what matter. One container per test assembly, with data reset between tests.
- With an outbox, the test fixture calls the same public "drain due outbox" entry point that the cron uses before asserting. Jovanović's integration-testing article handles the delay in the same spirit (snippet, verify). There are extra tests for duplicate delivery, a handler failing N times ending as poison, and a failure not rolling back the use case.
- Domain unit tests assert that an aggregate method recorded the event (`bottle.DomainEvents` contains `BottleFinished`). That is the aggregate's public contract.

## Fit for an AI software factory

- The pattern is mechanical: one record, one handler class, no registration code (assembly scan). Agents reproduce it reliably, and ArchUnitNET turns mistakes into failing builds instead of review findings.
- The main factory risk is agents inventing events with no consumer, or putting core logic in handlers. Those are review rules: an event exists only with a handler or a GLOSSARY-named domain fact, and a decision the aggregate could make stays in the aggregate (CODING_STANDARDS).
- Two dispatch modes are one more choice per handler. Making pre-commit the default, and post-commit an explicit, rule-checked opt-in, keeps the choice narrow.

## Recommendation for this repo

1. Keep domain events. Use a hand-rolled `IDomainEvent`, `IDomainEventHandler<T>` and dispatcher, with no library.
2. Event types: `public sealed record` in `AmberRow.Domain.<Feature>.Events`, carrying ids and primitives, each with a stable event name. Handlers: `internal sealed` in `AmberRow.Application.<ReactingFeature>`.
3. Dispatch before commit, in the DbContext save path, looping with a depth cap, inside one execution-strategy transaction.
4. Don't build the outbox in v1. Add it, as specified above, with the first handler that does external, slow or must-not-roll-back work. **This supersedes the outbox part of ADR-0001.** Record it as a new ADR if the owner agrees, or keep ADR-0001 and build the minimal outbox now.
5. ArchUnitNET rules:
   - `Application.<A>` depends on `Domain.<B>` only via `Domain.<B>.Events` and B's id types.
   - Event types are sealed records with no aggregate or entity references.
   - Handlers are internal and sealed.
   - Pre-commit handlers don't depend on external-I/O ports.
   - Only Infrastructure references the dispatcher.
6. Glossary: add any event names that become domain facts (e.g. Cabinet deleted) via `domain-modeling`. Grill whether deleting a non-empty Cabinet is allowed at all, because that decides the only real v1 event.
