---
status: proposed
amends: ADR-0008
---

# A mandatory reaction is an event only where a direct call would close a cycle, and has a test across both features

The research behind ADR-0008 (`docs/research/backend-architecture-transactions-and-events.md`, "Der Handler-Lösch-Test") makes the direct call the default and an event the justified exception: if the use case is wrong without the handler, the reaction is a command and belongs visibly in the use case. Its own example is ours, "Cabinet deleted → remove its Bottles". Amber Row nevertheless raises `CabinetDeleted` and `OwnerDeleted` for exactly such mandatory reactions, and `CODING_STANDARDS.md` asks for an event for every side effect outside the aggregate. Both are right for today's handlers, for a reason no ADR states: every feature already depends on the one that raises the event (Bottles on `CabinetId`, and Cabinets, Bottles and Autofill on `OwnerId`), so a direct call from the raiser would close a cycle between features, which the research's own decision tree answers with an event or an orchestrator. So a mandatory reaction goes through an event only when a direct call would close such a cycle, and each one has a test that drives the raising feature's public class and asserts through the reacting feature's, as `CabinetDeletionTests` and the account-deletion tests already do. An optional reaction is an event whenever the owner's extensibility requirement asks for one.

## Considered options

- **The research's default, a direct call for every mandatory reaction**, was rejected for these handlers: each call would point from Cabinets to Bottles or from Auth to three features, against the existing dependency direction.
- **An orchestrator per deletion** (`CabinetRemoval`, `AccountRemoval`) was rejected for now: it makes the steps readable in one place, but it is one more public class per deletion and someone has to know it is the entry point. It becomes the better option once the reactions to one deletion must run in an order that the deferred foreign key `fk_bottles_cabinets_cabinet_id` cannot absorb: the dispatcher guarantees none.

## Consequences

- `CODING_STANDARDS.md`'s decoupling rule then covers optional reactions only; a mandatory reaction without a cycle is a direct call from the use case. This narrows the owner's rule and takes effect only with the owner's yes.
- A reviewer who finds a mandatory reaction behind an event checks the cycle and the cross-feature test. Without the test it is a finding.
