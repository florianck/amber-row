# AGENTS.md

This repo is worked on exclusively in Claude Code cloud sessions (claude.ai/code). The `gh` CLI there is restricted to search; all other GitHub operations go through the GitHub MCP tools (`mcp__github__*`).

## Start here

- `docs/requirements.md`: the owner's standing requirements (product, stack, architecture, factory). Read before any feature work.
- `GLOSSARY.md` and `docs/adr/`: domain language and decisions (see **Domain docs** below).
- `CODING_STANDARDS.md`: judgement-call rules the reviewer enforces. Mechanical rules live in automated checks, not there.

## Workflow rules

- The owner does not review code. A PR merges automatically once every required check is green, so the checks and the automated review are the only brakes: never weaken, skip or bypass them.
- Work test-first (`tdd` skill). A behaviour change without a failing test first is not done.
- One `feat/<slug>` or `fix/<slug>` branch and one PR per ticket. Commits and PR titles follow Conventional Commits.

## Agent skills

### Issue tracker

Issues live in GitHub Issues of `florianck/amber-row`, driven via GitHub MCP tools. See `docs/agents/issue-tracker.md`.

### Triage labels

Default canonical vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
