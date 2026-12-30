---
status: accepted
amends: the single-container hosting of ADR-0002 and the image handling of ADR-0021
---

# Vercel serves the frontend from its CDN, the container serves only `/api`

The container also served the static files. A cold visitor requests about 60 files at once, Vercel started up to one 2 GB container for every waiting request, and each idled for about 5 minutes on the metered memory. Automatic visitors after every deploy used up Hobby's 360 GB-h (measurements and alternatives: [`docs/research/2026-12-28-vercel-container-memory-quota.md`](../research/2026-12-28-vercel-container-memory-quota.md)). The owner decided on 2026-12-28 to split the two.

## Decisions

- `vercel.json` declares two `services`: `web`, the Vite build served as static files, and `api`, the Dockerfile's `api` stage without the frontend. Only `/api` is rewritten to the container.
- The Dockerfile's default stage stays the full application, API and frontend, for local Docker, the end-to-end tests and another host.
- What a browser sees is the same on both: the SPA fallback for client routes, no app shell for a missing file, `noindex`, `no-cache` for files with a stable name, a year for `/assets`. Each host states these rules in its own configuration, and tests hold both to them.
- Both halves build with the release script or `dotnet publish` from the same `build-version`. The smoke check compares both versions, and the source map upload compares the shipped script with the one the maps belong to.
- Images stay with the deployment (`publishContainerImages` is off), so there is no registry to prune; deployments are pruned (ADR-0016).
- At start and on return to the app one API request is answered before the next one is sent, and the start needs none for the error reporting settings on Vercel: its build writes them into the page. After the first answer everything runs in parallel; a client-side request queue was rejected. [ADR-0028](0028-each-query-states-its-freshness.md) supersedes the one request before the next; the settings written into the page stay.
- The smoke check runs after the promotion. The staged deployment sits behind Vercel Authentication, and the pipeline holds no bypass for it.

## Consequences

- Vercel's services and container runtime are both in beta.
- A burst of parallel API requests can still start several containers: this removes the file bursts, it does not cap the instances.
- A route or header rule changed for Vercel must be changed in the application too, and the other way round.

## Considered options

`maxConcurrency`, strict function affinity and another host for the API were rejected for now. Render is the fallback if the quota still does not suffice (amended by [ADR-0029](0029-stay-on-vercel-with-a-dated-exit.md)). The research document has the reasons.
