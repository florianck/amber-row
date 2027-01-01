# Owner requirements

The owner's standing requirements for Amber Row, captured in the kickoff grilling session (2026-11-01, continued 2026-11-29). These are non-negotiable unless the owner changes them. Decisions refined later live in `docs/adr/` and `GLOSSARY.md`; when one of them supersedes a line here, the ADR says so.

## Product

- Amber Row lets people manage their private home bar. The owner starts with about 20 bottles of spirits (whisky, but also brandies such as Metaxa).
- Anyone with an Invitation from an existing Owner can create an account; there is no open registration (ADR-0015). Expect around 10 accounts. An account can manage **several cabinets** (e.g. home and office); each account sees and edits only its own cabinets (decided 2026-11-29). _Superseded 2026-12-07: a Cabinet is shared by its Members, who all see and edit it ([ADR-0022](adr/0022-cabinets-shared-by-members.md))._
- Spirits only. No wine for now; wine may come later, so don't paint the domain into a whisky-only corner, but don't build for wine either.
- Every bottle gets its own beautiful page: what it is, and a photo of the bottle.
- When guests come, the owner lets them browse a **digital menu** of a cabinet, e.g. via a QR code on their own phone. It is purely for showing off ("look what I've got"): no ordering, no guest interaction (decided 2026-11-29).
- The owner can generate a **printed menu** (PDF) with one simple action: A5 portrait, one bottle per page with photo, plus a cover page with the cabinet's name and QR code. When a bottle is added, the owner can print **just that one page** and insert it into the folder, so pages carry no page numbers (decided 2026-11-29).
- Adding a bottle is AI-assisted from day one: Claude Sonnet fills in the details from a photo of the whole bottle with its label readable, from model knowledge only (no web search), using the operator's Claude API key, with a monthly limit per account and a monthly budget for all accounts together (ADR-0015) (decided 2026-11-29). _Superseded 2026-12-07: a Bottle has up to three photos and Autofill reads them all in one call ([ADR-0023](adr/0023-up-to-three-photos-with-a-main-photo.md))._
- Every value filled in for a Bottle has a proof: the label or a serious web source. What has none stays empty; an AI summary or a reader comment never counts. After the photo the label is read and a web lookup starts by itself, the Owner reads the result and then saves. Members can see the sources, Guests only the values (decided 2027-01-01, [ADR-0031](adr/0031-every-value-needs-a-proof.md), not built yet). Once built, this supersedes "from model knowledge only (no web search)" above.
- When friends visit, an Owner can start a **whisky tasting** from their own cabinet: they choose how many bottles, AI suggests which ones in a sensible order, and a beautiful UI guides them through the evening. Bottles that others bring along come later and must stay possible (requested 2026-12-29, [ADR-0030](adr/0030-claude-suggests-a-tasting-code-orders-it.md)).
- UI in German, built on i18n keys; code and docs in English.
- Amber Row is a private hobby app for the owner and invited friends, not an advertised product: v1 has no Impressum and no privacy page, but an Owner can delete their account with everything in it (decided 2026-11-29, ADR-0017). _Note 2026-12-07: Cabinets they share stay with their other Members; only Cabinets they alone belong to are deleted (ADR-0022)._
- Menus in several languages come later, not in v1, but the data is prepared for them: a Bottle's texts are stored per language, with German as the Source Language in v1 (decided 2026-11-29, ADR-0012).
- Look and feel: amber, classic, refined. A drink in a warm living room, or in Harvey Specter's office after a successful day. App and digital menu dark only; printed menu light for printing. The visual design reference is the HTML prototype on the never-merged branch `prototype/visual-design` (decided 2026-11-29); every UI ticket links to it.

## Tech stack

- Frontend: React, TanStack (server state), Zustand (client state).
- The API client (models and request functions) is always generated from the backend's OpenAPI spec with swagger-typescript-api in modular mode (separate files for http client, data contracts and one route module per tag); never hand-written. The TanStack Query hooks on top are written by hand (decided 2026-11-29, ADR-0006).
- A modern component library, restyled to Amber Row's look.
- The frontend is a PWA.
- Backend: ASP.NET Core, EF Core, PostgreSQL, shipped as a Docker container. On Vercel the frontend is served as static files from the CDN and only `/api` reaches the container; one Docker image with both is kept for local use and a later host move (decided by the owner on 2026-12-28, [ADR-0027](adr/0027-frontend-on-vercels-cdn-api-in-the-container.md)).
- Hosting must be free with **no credit card on file anywhere**: Vercel (container runtime) + Neon (decided 2026-11-29, ADR-0002).
- No own domain in v1: the QR codes point to the project's `*.vercel.app` address, and a host move means printing the Cover Pages again. An own domain comes only if the app is successful (decided 2026-11-29, ADR-0014).

## Architecture and code quality

- Backend follows Clean Architecture with four projects: Domain, Application, Infrastructure, Api.
- Rich domain model, domain-driven design.
- Internally event-based for maximum decoupling and extensibility (ADR-0008, which supersedes ADR-0001).
- Deep modules: small interfaces hiding substantial behaviour (`codebase-design` skill).
- Unit tests run against module interfaces, not internals.
- Strict lint rules, and dependency checks that fail the build when a module references something it must not (e.g. Domain referencing Infrastructure, a feature reaching into another's internals).
- Mutation testing to prove the tests actually catch regressions.
- Every user-visible flow is verified end-to-end with Playwright.
- Longevity matters most: the codebase must stay in optimal shape with no technical debt, continuously, not as an afterthought.

## Software factory

Updated 2026-11-29; supersedes the earlier "no code review, auto-merge" lines.

- The owner talks to a **chief-of-staff** agent in Claude Code cloud sessions.
- The owner's brakes:
  - **Grilling sessions**, so the owner understands every feature conceptually.
  - **Code review** of PRs whenever the owner wants it. An agent merges a PR itself once every required check passes and it judges the owner would be fine with it: the change follows the requirements, the ADRs and the grilled decisions. When in doubt, it leaves the PR open for the owner.
  - **Retro sessions**, run by the owner, which turn findings into harness improvements.
- Everything is developed test-first (TDD).
- New features come from grilling sessions and are recorded as GitHub issues.
- The factory itself is GitHub Actions automation triggered by issue labels: labelling an issue (e.g. `ready-for-agent`) starts an automatic implementation run. Goal: the owner wishes for a feature from their phone and the implementation starts by itself. Building this is its own piece of work, outside the kickoff grilling.
- Every change goes on a `feat/…` or `fix/…` branch, through a PR pipeline that runs all checks.
- Every commit on `main` is deployed automatically.
- Commits and PR titles use Conventional Commits (`feat: …`, `fix: …`, `chore: …`, …).
