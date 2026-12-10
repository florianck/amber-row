---
status: proposed
---

# Rule variants are tested on the aggregate; the feature class is tested on the real database once per rule

The rules live on the aggregates, as `CODING_STANDARDS.md` requires, but most of their variants are tested through the feature class against Testcontainers Postgres: `A_Bottle_that_breaks_a_rule_is_refused_and_not_stored` runs every length, range and category case of `Bottle` through `Bottles.Add`, while `AmberRow.Domain.Tests` holds 2 Bottle tests. Domain mutation testing therefore lists `AmberRow.Application.Tests` as a test project, so every Domain mutant waits for the database suite. The research (`docs/research/backend-architecture-cheat-sheet.md`, section 10) tests rules on the aggregate without a database, because variants are cheap there and expensive through the database, and orchestration and persistence through the public interface against the real database. So each rule's variants move to a test of the aggregate's public method in `AmberRow.Domain.Tests`, and the feature class keeps one test per rule that proves the refusal reaches the caller and nothing is stored. Domain mutation testing then runs `AmberRow.Domain.Tests` only.

## Considered options

- **Every rule variant through the feature class**, today's practice, reads `docs/requirements.md`'s "unit tests run against module interfaces" as "the feature class only". It survives the most refactorings, but it puts the database under every variant and under every Domain mutant. This ADR reads an aggregate's public methods as a module interface too.

## Consequences

- A rule moved from one aggregate to another breaks its variant tests, which is the refactoring cost the research accepts for locating a failing rule exactly.
- If almost every new test still needs the database, a rule has probably landed in a service.
