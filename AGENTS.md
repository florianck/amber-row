# AGENTS.md

Worked on only in Claude Code cloud sessions: every GitHub operation (issues, PRs, checks, merge) is a `gh api` REST call, see `docs/agents/issue-tracker.md`.

## Read first

- `docs/requirements.md`: the owner's standing requirements. Read before any feature work.
- `GLOSSARY.md`: domain terms. Name code, tests and issues with them; a missing term is a gap for `domain-modeling`.
- `docs/adr/`: decisions. Read the ones touching your area; if your work contradicts one, say so explicitly.
- `CODING_STANDARDS.md`: judgement rules the reviewer enforces, including when a comment or document may exist (code documents itself). Mechanical rules are checks, not text.

`learn/` is for humans only: secondary sources in German that explain the project to the owner and may be out of date. Never use them as a source; read the code, the workflows and the ADRs. Write or update a page only when the owner asks, and then set the commit at its top to the one you checked it against.

## Workflow

- Required checks are never weakened, skipped or bypassed.
- The owner's request to build something is their go-ahead to ship it: merge your own PR (squash) as soon as every required check passes and it does what they asked, in line with `docs/requirements.md`, the ADRs and the ticket. Bring the owner only what common sense cannot settle (a product trade-off, a contradicted ADR, lost data) and honour a hold they set ("wait until I've seen it") until they lift it; a routine merge needs no confirmation.
- Test-first (`tdd` skill): a behaviour change starts with a failing test.
- Run `npm ci` at the repo root once per clone: it installs the root tooling, `src/ClientApp` and the Lefthook pre-commit hook. Never commit with `--no-verify`. A new gate adds a job to `lefthook.yml`, and the whole hook stays within 5 s on staged files.
- One ticket, one `feat/<slug>` or `fix/<slug>` branch, one PR. Commits and PR titles follow Conventional Commits.
- The plan has a small usage limit: before starting a subagent, follow the rules in `docs/wiki/usage-budget.md` (one agent at a time, Sonnet implements, small tickets).

## Cloud environment

- The Docker daemon is stopped at session start: run `dockerd` in the background before Docker, Compose or Testcontainers.
- Pull Docker Hub images through `mirror.gcr.io`; anonymous Docker Hub pulls hit rate limits here. RustFS comes from `ghcr.io`.
- The host `pg_dump` is older than the Postgres server; run `pg_dump` and `pg_restore` inside the Postgres container.

## Skill configuration

- Issue tracker: GitHub Issues of `florianck/amber-row`, see `docs/agents/issue-tracker.md`.
- Triage labels: the canonical names verbatim (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`).
- Domain docs: single context, one `GLOSSARY.md` and `docs/adr/` at the root.
