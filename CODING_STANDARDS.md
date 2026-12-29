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

## Comments and documentation

The code is the primary source: names, types and tests carry its meaning. Everything else written down is a secondary source that goes stale, so it earns its place only by holding what the code cannot show.

- A comment states a fact from outside the code that the reader needs and cannot derive from it: an external constraint, a third-party quirk, a contract imposed by another system. This applies to doc comments (`///`, JSDoc) too. Findings:
  - a comment that explains or restates the code: rename, extract or restructure until it reads on its own
  - a decision or its rationale: that is an ADR
  - a comment that no longer matches the code
  - a justification for a workaround: fix the cause
- The repo's documentation is ADRs (`docs/adr/`) and `GLOSSARY.md`. Beyond those, a document is a **reference**: the owner's requirements, an external system, the environment, research behind a decision, the owner's notes on how work is run (`docs/wiki/`). A Markdown file that explains the code is a finding: delete it, the agent reads the code. The one exception is `learn/`: explanations written for the owner, deliberately secondary, each naming at its top the commit it was true at.
- Agent-facing documents (`AGENTS.md`, `docs/agents/`, skills) follow the `writing-for-agents` skill: each line changes behaviour, and nothing restates what the code, config or a command already shows.
