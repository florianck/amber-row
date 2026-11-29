# Owner requirements

The owner's standing requirements for Amber Row, captured from the kickoff grilling session on 2026-11-01. These are non-negotiable unless the owner changes them. Decisions refined later live in `docs/adr/` and `GLOSSARY.md`; when one of them supersedes a line here, the ADR says so.

## Product

- Amber Row lets people manage their private home bar. The owner starts with about 20 bottles of spirits (whisky, but also brandies such as Metaxa).
- Anyone can create an account and manage their own cabinet. Expect around 10 accounts; each sees and edits only their own cabinet (decided 2026-11-29).
- Spirits only. No wine for now; wine may come later, so don't paint the domain into a whisky-only corner, but don't build for wine either.
- Every bottle gets its own beautiful page: what it is, and a photo of the bottle.
- When guests come, the owner lets them browse a **digital menu**, e.g. via a QR code on their own phone. It is purely for showing off ("look what I've got"): no ordering, no guest interaction (decided 2026-11-29).
- The owner can generate a **printed menu** (e.g. PDF) with one simple action, including bottle photos. When a bottle is added, the owner can print **just that one page** and insert it into the existing printed menu, so pages carry no page numbers (decided 2026-11-29).
- Adding a bottle is AI-assisted from day one: Claude fills in the details from a photo, using the owner's Claude API key (decided 2026-11-29).
- UI in German, built on i18n keys; code and docs in English.
- Look and feel: amber, classic, refined. A drink in a warm living room, or in Harvey Specter's office after a successful day.

## Tech stack

- Frontend: React, TanStack (server state), Zustand (client state).
- The API client is always generated from the backend's OpenAPI spec. Never hand-written.
- A modern component library, restyled to Amber Row's look.
- The frontend is a PWA.
- Backend: ASP.NET Core, EF Core, PostgreSQL (e.g. Neon), shipped as one Docker container that also serves the frontend.
- Hosting must be free: one free container host + one free Postgres. **No credit card on file anywhere** (decided 2026-11-29). Research: `docs/research/`; choice: `docs/adr/`.

## Architecture

- Backend follows Clean Architecture with four projects: Domain, Application, Infrastructure, Api.
- Rich domain model, domain-driven design.
- Internally event-based for maximum decoupling and extensibility.
- Follow established best practice everywhere.
- Longevity matters most: the codebase must stay in optimal shape with no technical debt, continuously, not as an afterthought.

## Software factory

- The owner talks only to a **chief-of-staff** agent running in Claude Code cloud sessions. It implements every feature.
- The owner does no code review. Every PR must therefore meet every requirement and be tested every way the owner would test it. The harness enforces this, not good intentions.
- The owner's own brake: grilling the tickets of features they consider important, and occasional spot checks of the codebase (decided 2026-11-29).
- Comprehensive tests: unit tests plus Playwright end-to-end tests that click through the UI.
- Everything is developed test-first (TDD).
- New features come from grilling sessions and are recorded as GitHub issues; the chief of staff implements them.
- Every change goes on a `feat/…` or `fix/…` branch, through a PR pipeline that runs all checks; when the pipeline is green, the PR is merged automatically.
- Every commit on `main` is deployed automatically.
- Commits and PR titles use Conventional Commits (`feat: …`, `fix: …`, `chore: …`, …).
- Session efficiency matters: run the `retro` skill regularly, decide which harness improvements are worth it, and implement them.
- Mobile-first workflow: in the gym, the owner opens a cloud session on their phone, describes and discusses a feature, starts the implementation from there, and gets notified when it ships.
