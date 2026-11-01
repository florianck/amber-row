# Coding standards

Read by the reviewer, not the implementer. Only judgement calls belong here; anything a linter, analyzer, architecture test or CI job could enforce is built as that check instead (see the `retro` skill).

## Domain model

- Behaviour lives on the aggregate that owns the data. A service, handler or controller that reads an aggregate's state to decide something the aggregate could decide itself is a finding.
- Invariants are enforced inside the aggregate. It is impossible to construct or mutate an aggregate into an invalid state from outside.
- Names in code match `GLOSSARY.md`. A synonym the glossary lists under _Avoid_ is a finding.

## Decoupling

- A side effect that is not part of the aggregate's own consistency boundary (thumbnails, menu regeneration, notifications, …) reacts to a domain event; it is not called directly from the use case that caused it.

## Tests

- Tests describe behaviour through public interfaces, not implementation details. A test that breaks on a pure refactor is a finding.
- Every user-visible flow touched by the PR is covered by a Playwright test that clicks through it.
