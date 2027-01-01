---
status: accepted, eval extended to Tasting Suggestions by ADR-0030 and to Lookups by ADR-0031
---

# Autofill quality is measured by a manual eval, never by a PR gate

The Autofill prompt decides how much typing Autofill saves, and a prompt change can silently make it worse. So the repo holds a fixed eval set: a handful of photos of the owner's own Bottles (at least 5; the owner lowered this from about 10 on 2026-12-29), each with the expected fields. A `workflow_dispatch` job sends them through the real Autofill adapter and reports, per field, whether the answer matches, is marked "Ergänzt", or is "Nicht erkannt". The eval runs before a PR that changes the prompt or the model is approved, and once before the first Autofill PR is merged.

## Considered options

- **An eval as a required PR check** was rejected: every run costs money from the Autofill Budget's key, and the answers are nondeterministic, so a red check would not mean a regression.
- **No eval in v1** was rejected: without one, nobody notices a prompt change that makes Autofill worse.

## Consequences

- The eval uses its own Claude Console workspace key, so its spend never counts against the Autofill Budget.
- Unit and Playwright tests use a fake Claude adapter; only the eval talks to Claude.
