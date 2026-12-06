# Worked example: a small, long-lived, agent-written app

Calibration, not a template. One real project's drivers and how they tipped each decision. Its answers are right for its drivers only.

The project is Amber Row (`florianck/amber-row`), the repo whose research these references distil. When reviewing Amber Row itself, this file is the system's own answer: comparing the code with it is circular. Judge against the drivers and the references instead.

## Context

A private app for about 10 invited users managing a personal collection: items in containers, a public read-only page per container reached by QR code, a printable PDF, and AI-assisted data entry calling an external LLM API. ASP.NET Core + EF Core + PostgreSQL in one container that also serves a React PWA. Code written by agents, reviewed by one owner.

## Utility tree (top drivers)

- (H,H) **Longevity / modifiability**: no technical debt for years; an agent adds a feature touching one feature module; a wrong dependency fails the build.
- (H,H) **Cost**: free hosting with no credit card; the container scales to zero; the database sits behind a transaction-mode pooler; no always-on worker.
- (H,M) **Extensibility**: reactions to domain facts added without editing the raiser (owner requirement).
- (H,M) **Correctness**: AI budget reservations never leak; invariants impossible to bypass.
- (M,L) **Offline reading** at the bar with poor reception.
- (L) Performance and scale: 10 users.

## Decisions and the driver that tipped each

| Decision | Choice | Tipped by | Rejected, because |
| --- | --- | --- | --- |
| Structure | Clean Architecture (4 projects) cut into 5 feature modules, isolated by architecture tests | longevity, agents | one project per feature and layer: ~20 projects for 5 small features |
| Feature interface | one public application class per feature, no mediator | depth, navigability | MediatR: commercial licence, indirection |
| Domain logic | rich model on aggregates with rules; the public menu is a read view, not an aggregate | correctness | anemic model: rules drift into services |
| Persistence | hybrid: repository per aggregate for writes, read port per feature with EF projections; `DbContext` internal to Infrastructure | feature isolation | `IApplicationDbContext`: hands every feature every table |
| Ports | allowed with one adapter only where they guard the dependency rule or an ADR; fakes only for the LLM and the clock | testability through the real database | ports for mocking |
| Commits | one per use case; two named exceptions committing alone (budget reservation around the LLM call, identity framework saves) | correctness | a transaction held open over a slow HTTP call |
| Events | domain events dispatched in the transaction, hand-rolled dispatcher | extensibility vs cost | an outbox from day one (first decided, then superseded): every handler was database work, so it would be untested machinery agents copy; libraries need advisory locks or a background agent that break on the pooler and scale-to-zero |
| Outbox | deferred; trigger = first handler doing external or slow work; minimal design written down in advance | cost | — |
| Event sourcing, workflow engine | no | no history derivation, no multi-system processes | — |
| Frontend slicing | feature modules mirroring the backend features; cross-feature only into query factories | longevity | FSD: barrels banned, entities/features split |
| State | Query for server data, URL for view state, form library for forms, reducer stores for client flows; `useState`/`useEffect` banned | agents reproduce bad hook patterns | free-form hooks |
| API client | generated transport only; hand-written query factories | caching decisions belong in reviewed code | generator-made hooks (Orval), though the research recommended it |
| Router | TanStack Router, file-based | agents: wrong links must fail the type check | React Router: owner's familiarity did not outweigh untyped search params and yearly majors |
| Offline | read-only from a persisted Query cache; no mutation queue | offline reading | service-worker API cache: a second cache that goes stale differently |
| Testing | rules on aggregates without DB; features through the public class on Testcontainers Postgres; Playwright per flow; mutation testing | longevity | in-memory provider |

## Lessons for calibration

- A cost or hosting constraint (scale-to-zero, transaction pooler) removed every outbox library before any design preference was weighed. Ask about hosting early.
- "Agents write the code" moved several decisions towards compile-time and lint enforcement that a small human team might skip.
- The first outbox decision was reversed once the actual handler list was written down. Before deciding on delivery mechanics, list the real handlers.
- The owner overruled the research on the generator and his own habit on the router. The ranking of drivers is the user's; the decision log records why each answer went the way it did.
