---
status: superseded by ADR-0008
---

# Domain events with a transactional outbox, no event sourcing

"Internally event-based" means: aggregates store their state in Postgres as usual and raise domain events (e.g. a Bottle being added or Finished). The events are written to an outbox table in the same transaction and dispatched to decoupled handlers in-process. We rejected event sourcing (state as an event stream plus projections) as heavy overhead for a few hundred Bottles and hard to reverse. We rejected an external message broker because free hosting has none and a single container doesn't need one.
