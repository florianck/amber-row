# Owner requirements

The owner's standing requirements for Amber Row, captured from the kickoff grilling session on 2026-11-01. These are non-negotiable unless the owner changes them. Decisions refined later live in `docs/adr/` and `GLOSSARY.md`; when one of them supersedes a line here, the ADR says so.

## Product

- Amber Row manages the owner's private home bar: about 20 bottles of spirits today (whisky, but also brandies such as Metaxa).
- Spirits only. No wine for now; wine may come later, so don't paint the domain into a whisky-only corner, but don't build for wine either.
- Every bottle gets its own beautiful page: what it is, and a photo of the bottle.
- When guests come, the owner hands them a **digital menu** they can browse.
- The owner can generate a **printed menu** (e.g. PDF) with one simple action whenever the collection changes, and print it.
- Look and feel: amber, classic, refined. A drink in a warm living room, or in Harvey Specter's office after a successful day.

## Tech stack

- Frontend: React, TanStack (server state), Zustand (client state).
- The API client is always generated from the backend's OpenAPI spec. Never hand-written.
- A modern component library, restyled to Amber Row's look.
- The frontend is a PWA.
- Backend: ASP.NET Core, EF Core, PostgreSQL (e.g. Neon), shipped as one Docker container that also serves the frontend.
- Hosting must be free: one free container host + one free Postgres. Research result and choice: see `docs/adr/`.

## Architecture

- Backend follows Clean Architecture with four projects: Domain, Application, Infrastructure, Api.
- Rich domain model, domain-driven design.
- Internally event-based for maximum decoupling and extensibility.
- Follow established best practice everywhere.
- Longevity matters most: the codebase must stay in optimal shape with no technical debt, continuously, not as an afterthought.

## Software factory

- The owner talks only to a **chief-of-staff** agent running in Claude Code cloud sessions. It implements every feature.
- The owner does no code review. Every PR must therefore meet every requirement and be tested every way the owner would test it. The harness enforces this, not good intentions.
- Comprehensive tests: unit tests plus Playwright end-to-end tests that click through the UI.
- Everything is developed test-first (TDD).
- New features come from grilling sessions and are recorded as GitHub issues; the chief of staff implements them.
- Every change goes on a `feat/…` or `fix/…` branch, through a PR pipeline that runs all checks; when the pipeline is green, the PR is merged automatically.
- Every commit on `main` is deployed automatically.
- Commits and PR titles use Conventional Commits (`feat: …`, `fix: …`, `chore: …`, …).
- Session efficiency matters: run the `retro` skill regularly, decide which harness improvements are worth it, and implement them.
- Mobile-first workflow: in the gym, the owner opens a cloud session on their phone, describes and discusses a feature, starts the implementation from there, and gets notified when it ships.
