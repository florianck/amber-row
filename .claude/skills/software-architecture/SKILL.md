---
name: software-architecture
description: Trade-off-driven architecture for ASP.NET Core + React applications. Use when the user wants an existing codebase's architecture reviewed, a new application's architecture designed, or a building block explained (layering, domain model, repositories, domain events, outbox, event sourcing, CQRS, workflow engines, server vs client state, routing, generated API client, testing strategy).
---

# Software architecture

Architecture is a set of **trade-offs** made against ranked **drivers**. No source proves a "best" architecture; the building blocks and their costs are documented, the weighting between them is judgement. So every recommendation names the driver it serves and the driver it costs.

Three rules hold in every mode:

- **Drivers first.** A trade-off without ranked drivers is taste. Elicit, infer or confirm them before weighing options ([drivers.md](references/drivers.md)).
- **Every heavy pattern has a trigger.** Outbox, event sourcing, workflow engine, CQRS read store, microservices, mediator libraries: each reference names the trigger that earns the pattern and its _when NOT_ cases. No trigger, no pattern; recommend the lighter option and name the trigger that would change the answer.
- **Keep the confidence marker.** References mark each claim: a link (source read in full), _(unverified)_, or _(judgement)_. Carry the marker into what you tell the user, and cite links.

## Modes

Pick the mode from the request; say which one you took. A request can move between them: an Explain question that turns into "so what should we do?" becomes Design for that one decision.

- **Review**: an existing codebase, "is our architecture good?", "what's wrong with X?".
- **Design**: a new application or a new major part, "which architecture fits?".
- **Explain**: a knowledge question, "outbox or not?", "what is a vertical slice?".

## Building blocks

Each decision below is a node of the design tree. The reference holds its options, trade-offs, triggers, _when NOT_, review signals and sources.

| Decision | Reference |
| --- | --- |
| Deployment unit (modular monolith vs services); code structure (Clean Architecture layers, vertical slices, feature modules across layers); feature interface (one class vs mediator); errors | [backend-structure.md](references/backend-structure.md) |
| Domain logic per feature (transaction script vs rich domain model); aggregate boundaries; application service vs aggregate | [domain-logic.md](references/domain-logic.md) |
| Persistence (repository per aggregate vs `DbContext` directly vs hybrid); read side and CQRS; commit per use case; concurrency | [persistence.md](references/persistence.md) |
| Effects outside the aggregate (direct call vs domain event vs orchestrator); event delivery (in transaction vs outbox); library vs hand-rolled | [side-effects-and-events.md](references/side-effects-and-events.md) |
| History (state, state + journal, event sourcing); long-running processes (status on the aggregate vs saga vs workflow engine) | [event-sourcing-and-workflows.md](references/event-sourcing-and-workflows.md) |
| Frontend slicing (feature modules vs FSD vs route colocation); state placement (server, URL, form, local, client store) | [frontend-structure-and-state.md](references/frontend-structure-and-state.md) |
| Query layer; generated API client; routing; component library | [frontend-data-and-routing.md](references/frontend-data-and-routing.md) |
| Testing strategy; fitness functions that enforce the architecture | [testing-and-enforcement.md](references/testing-and-enforcement.md) |

Read only the references the current decision needs. For calibration (how drivers tipped each decision in one real small app), read [worked-example.md](references/worked-example.md).

## Design

1. **Frame.** What is being built, for whom, and which repo docs already constrain it (requirements, ADRs, `GLOSSARY.md`). Finding facts is your job: read the repo, or dispatch a sub-agent for a large one; ask the user only for decisions and for knowledge no file holds.
2. **Drivers.** Elicit quality-attribute **scenarios** and constraints, rank them in a **utility tree**, and get the user's confirmation, as [drivers.md](references/drivers.md) prescribes. Done when the user has confirmed a ranked list whose top entries each have a measurable response.
3. **Domain map.** List the features or areas and, for each, whether it has rules or state transitions or is CRUD. Several decisions are answered per feature, not per system.
4. **Decision tree.** From the building-block table, list the decisions this system faces in dependency order: deployment and structure, then domain logic, persistence, side effects, history and processes, frontend, testing and enforcement. A decision whose trigger is absent is settled as an explicit **no**, with the trigger that would reopen it; put those in one batch for the user to confirm.
5. **Walk the tree, one decision per turn.** This is `grilling`'s design tree and frontier, but one question at a time, because each carries a trade-off table and several tables in one turn bury the comparison. For the decision:
   - 2–4 options in a table, each row scored against the top drivers (`+`, `0`, `−`, with a few words of reason).
   - The **trade-off point** (the driver the choice buys with another) and any **sensitivity point** (the parameter the outcome hinges on, e.g. "only while every handler is database work").
   - _When NOT_ for the heavy option.
   - Your recommendation, worded so "yes" accepts it. Then wait.
6. **Record** each answer in a running decision log: decision, choice, drivers served, drivers costed, reopening trigger. Mark it an **ADR candidate** when it passes `domain-modeling`'s bar (hard to reverse, surprising without context, a real trade-off). A choice that costs a top driver goes on the **risk** list.
7. **Close.** Done when every node is decided or explicitly declined. Deliver: the architecture sketch (backend projects and modules, frontend tree), the decision log, risks, ADR candidates. Offer to write the ADR candidates with `domain-modeling`, and the module interfaces with `codebase-design`.

## Review

1. **Scope.** The whole system, or the area the user named. Read requirements, ADRs and `GLOSSARY.md` first: an ADR is a decision to respect, reopened only when the friction it causes is real.
2. **Infer the drivers** from docs, hosting, team signals and the code itself, rank them as a utility tree, and ask the user once to confirm or correct. If they want no dialogue, proceed and state the assumed drivers at the top of the report.
3. **Map the as-is.** For every building block, name the option the code embodies, with `file:line` evidence, using the _review signals_ in its reference. Dispatch a sub-agent to walk a large codebase. Done when every block is mapped with evidence or marked absent or not applicable.
4. **Judge** against the drivers. A finding is one of: an option that fights a top driver; a heavy pattern without its trigger (over-engineering); a missing pattern whose trigger is present (e.g. an email sent inside the transaction); an option applied inconsistently without a reason; code that contradicts its own ADR.
5. **Report** findings ordered by severity:
   - **High**: costs a top-ranked driver, or risks data correctness (dual writes, lost updates, invariants enforceable from outside).
   - **Medium**: costs a lower driver, or will cost a top one at the next foreseeable change.
   - **Low**: inconsistency or friction with no driver at stake yet.

   Each finding: title; severity; evidence `file:line`; building block and current option; the trade-off at stake (which driver loses, which one the current option serves); recommendation (target option and the smallest first step); ADR conflict, if any. After the findings, list the deliberate choices worth keeping, each with the driver it serves.

6. **Offer** to take any finding through Design step 5 as a single decision, and module-level deepening through `codebase-design`.

## Explain

Answer from the references: the options, their trade-offs, the trigger and _when NOT_ for heavy ones, the sources with their markers. If the user's context is known (repo, earlier drivers), end with what it means for them; otherwise name the drivers that would tip the answer.

## Language

Use `codebase-design`'s vocabulary (**module**, **interface**, **seam**, **adapter**, **depth**) for module shape, and the project's `GLOSSARY.md` for domain names. A term the glossary lacks goes to `domain-modeling`.
