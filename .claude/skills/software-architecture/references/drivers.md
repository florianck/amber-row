# Drivers: scenarios and the utility tree

The procedure is a lightweight adaptation of the SEI's **Architecture Tradeoff Analysis Method** (ATAM): Rick Kazman, Mark Klein, Paul Clements, _ATAM: Method for Architecture Evaluation_, CMU/SEI-2000-TR-004 (2000), https://www.sei.cmu.edu/library/atam-method-for-architecture-evaluation (structure confirmed from the report's front matter; step details _(unverified)_, from the method as commonly taught). A full ATAM takes days with many stakeholders; here it is one conversation. Kept: scenarios, the utility tree, trade-off and sensitivity points, risks. Dropped: the evaluation team and the stakeholder workshops.

## Scenario

A driver is written as a concrete **scenario**, never as an adjective. "Maintainable" decides nothing; "a new developer adds a field to an existing feature, touching one feature folder, in under an hour" decides a lot.

Six parts _(unverified: Bass, Clements, Kazman, Software Architecture in Practice, the quality-attribute scenario)_:

| Part | Example |
| --- | --- |
| Source | an agent writing code |
| Stimulus | adds a new reaction to "Order cancelled" |
| Artifact | the Ordering and Billing features |
| Environment | normal development, CI on every PR |
| Response | no change to the Ordering use case; a wrong dependency fails the build |
| Response measure | one new handler class; zero edits in Ordering |

Short form is fine in conversation: _stimulus → response, measured by X_. The measure is what makes the scenario usable for scoring options.

## What to elicit

Ask for these; offer an inferred answer for each so the user corrects rather than invents.

| Area | Questions | Decisions it tips |
| --- | --- | --- |
| Domain complexity per feature | Rules, invariants, state transitions, money? Or forms over tables? | domain logic, aggregates, event sourcing |
| Lifespan and change rate | Prototype, years, decade? How often will features be added? | structure, enforcement, test investment |
| Who writes the code | Team size and seniority; humans or agents; turnover | how much the compiler and fitness functions must enforce |
| Scale and load | Users, requests, data volume, concurrency on the same records | aggregate size, concurrency, read side, deployment unit |
| Consistency | What must be immediately consistent; what may lag | in-transaction events vs outbox |
| Integrations | External APIs, email, payment, other services; their failure modes | outbox, idempotency, workflows |
| History and audit | Read history only, or derive state from it; legal retention or deletion duties | journal vs event sourcing |
| Long-running processes | Human approvals, timers of days, multi-system steps | workflow engine |
| Hosting and operations | Always-on process or scale-to-zero; database pooler; budget; who operates it | background workers, outbox library choice, broker |
| Constraints | Mandated stack, licences (commercial libraries), compliance, offline use | library choices, PWA, deployment |
| Frontend | Offline need, public vs authenticated pages, SEO, typed links, design system | routing, state, component library |

## Utility tree

Group scenarios under quality attributes, then rate each scenario twice:

- **Importance** to the product: H, M, L.
- **Difficulty**, the architectural risk of achieving it: H, M, L.

```text
Utility
├─ Modifiability
│   ├─ (H,H) agent adds a reaction to a domain fact without touching the raiser
│   └─ (M,L) rename a field end to end in one PR, the client regenerated
├─ Correctness
│   └─ (H,M) a failed email never undoes or duplicates a registration
├─ Cost
│   └─ (H,H) runs on a free tier that scales to zero, no always-on worker
└─ Performance
    └─ (L,L) list pages answer in < 300 ms for 1,000 rows
```

(H,H) scenarios are the **top drivers**; options are scored against them first. Keep the top list short (about 3–7). Anything with Importance L is noted and then ignored when weighing. Confirm the ranked tree with the user before any decision; the ranking is theirs.

## Analysis words

Use these terms while weighing options and in the decision log:

- **Trade-off point**: a choice that helps one driver and hurts another (an outbox buys failure isolation with eventual consistency and operational parts).
- **Sensitivity point**: a parameter the outcome hinges on ("in-transaction events are right only while every handler is database work in the same database"). It becomes the decision's reopening trigger.
- **Risk**: a decision that costs a top driver, or a top driver no decision serves.
- **Non-risk**: a decision that is sound for the drivers; say so, so it is not reopened.

## Defaults when drivers are thin

When the user cannot say more, these defaults hold for a single ASP.NET Core service with one relational database and a React SPA _(judgement)_; state that they are defaults and what would change them:

- Modular monolith, one deployable, one database.
- Clean Architecture layers for dependency direction, cut into feature modules for ownership.
- Rich domain model where a feature has rules; thin model where it is CRUD.
- One commit per write use case.
- Direct call by default; domain events for dependency inversion and optional reactions; in-transaction dispatch.
- Outbox with the first external or slow handler, not before.
- No event sourcing, no workflow engine, no separate read store.
- Frontend: feature modules, server state in TanStack Query, view state in the URL, generated transport client.
- Rules tested on aggregates without a database; use cases tested through the module interface against a real database.
