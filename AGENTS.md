# AGENTS.md

This repo is worked on exclusively in Claude Code cloud sessions (claude.ai/code). The `gh` CLI there is restricted to search; all other GitHub operations go through the GitHub MCP tools (`mcp__github__*`).

## Agent skills

### Issue tracker

Issues live in GitHub Issues of `florianck/amber-row`, driven via GitHub MCP tools. See `docs/agents/issue-tracker.md`.

### Triage labels

Default canonical vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
