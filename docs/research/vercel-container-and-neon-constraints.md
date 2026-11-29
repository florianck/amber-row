# Vercel container runtime and Neon constraints (researched 2026-11-29)

Question (issue #5): which constraints of Vercel's container runtime (Hobby) and Neon's free plan must Amber Row's single ASP.NET Core (.NET 10) container design around? Builds on `docs/research/2026-11-01-free-hosting.md` and ADR-0002.

**Source caveat.** This session's network blocked `vercel.com`, `neon.com` and `learn.microsoft.com` (DNS refused), so no primary page could be opened. Every claim below comes from web-search snippets of those vendors' own pages (URLs listed per claim); none was read in full. "(verify)" marks claims that rest on a single snippet, a third-party source, inference, or that contradict another source. Re-check against the linked pages before an ADR depends on them.

## Design-shaping summary

| Topic           | Constraint                                                                                                                | Design consequence                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Background work | Request-driven: instances scale down after ~5 min without traffic (prod), SIGTERM with ~30 s grace. No always-on process. | No `BackgroundService` outbox poller. Dispatch the outbox **inline after commit** within the request (or `waitUntil`-style tail), and sweep leftovers on the next request / daily cron. |
| Request body    | 4.5 MB max request (and non-streamed response) body; larger returns 413 `FUNCTION_PAYLOAD_TOO_LARGE`.                     | Downscale photos **in the browser** before upload (WebP, well under 4.5 MB; target a few hundred KB anyway for Neon storage). Set Kestrel/form limits to match.                         |
| Migrations      | Running `Database.Migrate()` at startup races across instances and slows cold start.                                      | Build an EF Core **migration bundle** in GitHub Actions and run it against Neon's **direct** (non-pooler) endpoint **before** deploying the new image.                                  |
| Cold start      | No published figure for container cold start (verify). Neon wake adds a few hundred ms.                                   | Expect a noticeable first request after idle (container + Neon wake stacked). Keep the image small, consider ReadyToRun/trimmed publish; measure after first deploy.                    |

## Vercel container runtime (Hobby)

### Status and model

- Container runtime is **beta on all plans**, Hobby included. Vercel runs the Dockerfile image as a **Vercel Function on Fluid compute** (request-driven, one instance can serve concurrent requests). https://vercel.com/kb/guide/docker-on-vercel-vs-render, https://vercel.com/docs/functions/runtimes/container, https://vercel.com/kb/guide/docker-monolith-workers-vercel
- Containers must serve HTTP, be stateless, scale down when idle. Scheduled "run-to-completion" containers are not a fit; durable storage attached to a container has not shipped. https://vercel.com/kb/guide/docker-on-vercel-vs-render
- Secure Compute and Static IPs are not supported with custom container images (verify). https://vercel.com/kb/guide/docker

### PORT binding

- Vercel routes to **port 80** unless `PORT` is overridden in project settings; bind `0.0.0.0`. https://vercel.com/kb/guide/dot-net-asp-net-on-vercel-with-docker, https://vercel.com/kb/guide/docker-on-vercel-vs-render
- .NET 8+ images set `ASPNETCORE_HTTP_PORTS=8080`, so the app listens on the wrong port by default. Fix: bind to `PORT` in code, or set `ASPNETCORE_HTTP_PORTS` equal to `PORT` in the Dockerfile. https://vercel.com/kb/guide/dot-net-asp-net-on-vercel-with-docker, https://learn.microsoft.com/en-us/dotnet/core/compatibility/containers/8.0/aspnet-port
- Recommended host-agnostic choice: read `PORT` with a fallback (keeps ADR-0002's "plain Dockerfile" consequence).

### Dockerfile detection

- A file named `Dockerfile.vercel` / `Containerfile.vercel` takes precedence for container detection; the project uses the "Container" preset. https://vercel.com/docs/functions/runtimes/container (verify exact naming rules)
- Implication: keep the generic `Dockerfile`; only add `Dockerfile.vercel` if detection needs it.

### Hobby allowances and overage

- Hobby includes about **4 h Active CPU**, **360 GB-h provisioned memory**, ~1M invocations per month; Active CPU is not billed while waiting on I/O, memory is billed while a request is in flight. https://vercel.com/docs/functions/usage-and-pricing, https://vercel.com/docs/fluid-compute/pricing (1M invocations: verify; a community thread mentions 100k vs 1M discrepancy, https://community.vercel.com/t/vercel-hobby-plan-function-invocation-limit-discrepancy-1-million-vs-100k-notification/32767)
- Exceeding a Hobby limit **pauses the feature** (generally until the 30-day window resets; some shorter); no overage billing. https://vercel.com/docs/accounts/plans/hobby-plan
- Hobby is non-commercial (already in ADR-0002).
- For ~10 accounts this is ample, but CPU-heavy work in the container (server-side image resizing, PDF rendering for the Printed Menu) eats Active CPU. Prefer client-side resizing.

### Memory, CPU, duration

- Hobby functions: up to **2 GB memory / 1 vCPU**; max duration **300 s** (default = max on Fluid). https://vercel.com/docs/functions/limitations
- Fine for ASP.NET Core; set `DOTNET_GCHeapHardLimit` or rely on container limits (verify that cgroup limits are exposed to .NET).

### Image size

- Vercel Container Registry: **2 GB per compressed layer, 15 GB total**; images beyond that fail optimization and cannot run as Functions. https://vercel.com/docs/container-registry/limits-and-pricing
- Large Functions beta: container images **up to 5 GB uncompressed** on Fluid. https://vercel.com/kb/guide/vercel-docker-python-apps (verify whether this cap applies by default)
- A .NET 10 `aspnet` image plus app is ~250 MB; no concern. Smaller is still better for cold start (images are reportedly streamed on demand from snapshots, verify: https://cloudnativenow.com/features/vercel-now-lets-you-deploy-any-dockerfile-straight-to-production/).

### Cold start and scale-down

- Instances scale down after **5 min without traffic in production** (30 s in preview); on shutdown the container gets **SIGTERM and ~30 s** to clean up. https://vercel.com/kb/guide/docker-on-vercel-vs-render (third-party coverage agrees; verify)
- No published cold-start latency for containers. Vercel's "99.37% of requests see zero cold starts" is a platform-wide, self-reported figure, not container-specific. (verify)
- A Guest scanning the QR after idle will hit a cold container **and** a suspended Neon compute. Measure once deployed; mitigations: small image, ReadyToRun, lazy work out of startup, no migrations at startup.

### Region

- Hobby gets **one function region**, selectable; default `iad1` (Washington, D.C.). Set **`fra1` (Frankfurt)** via project settings or `"regions": ["fra1"]` in `vercel.json`. https://vercel.com/docs/functions/configuring-functions/region, https://vercel.com/changelog/hobby-customers-can-now-select-their-preferred-region-for-serverless
- Whether container functions honour the region setting the same way is not confirmed. (verify)
- Put Neon in AWS Frankfurt (`aws-eu-central-1`) to match. (verify region availability on free plan)

### Request body limit (photo upload)

- Max request body **4.5 MB**, response body 4.5 MB unless streamed; overflow returns 413 `FUNCTION_PAYLOAD_TOO_LARGE`. Not configurable. https://vercel.com/docs/functions/limitations, https://vercel.com/docs/errors/function_payload_too_large
- Whether this applies identically to container functions is **not confirmed**, but assume it does. (verify)
- Vercel's workaround (client upload to Vercel Blob) is out of scope while photos live in Postgres. https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions
- Also relevant: generated **PDF responses** (Printed Menu) over 4.5 MB must be **streamed**. A many-page PDF with photos can exceed that.
- The Autofill label photo goes through the same limit (resize before sending; Claude also caps image size).

### Filesystem

- Filesystem is **ephemeral**; `/tmp` usable as scratch, never a system of record. https://vercel.com/kb/guide/docker (Memos guide example; exact writable paths not confirmed, verify)
- ASP.NET Core Data Protection keys must therefore **persist in Postgres** (`PersistKeysToDbContext`), or cookies/antiforgery tokens break on every new instance.

### Background work between requests (outbox)

- No always-on worker in the container: it is request-driven and scales to zero. Vercel's own guide for Docker monoliths moves workers to **Vercel Queues / Workflows** (beta) or **Vercel Daemons** (beta, production only, no autoscaling). https://vercel.com/kb/guide/docker-monolith-workers-vercel, https://vercel.com/kb/guide/vercel-daemons, https://vercel.com/kb/guide/background-workers-on-vercel
- `waitUntil` (keeps the invocation alive after the response, within max duration) is documented for Node.js and Rust; **no .NET equivalent documented**. Whether a .NET container keeps CPU after the response is flushed is unknown. (verify)
- **Cron Jobs on Hobby: at most once per day, ±59 min precision**; up to 100 per project. https://vercel.com/docs/cron-jobs/usage-and-pricing, https://vercel.com/changelog/cron-jobs-now-support-100-per-project-on-every-plan
- Consequence for ADR-0001: dispatch outbox messages **in-request after the transaction commits** (handlers are in-process anyway), mark them processed, and let a cheap "drain pending outbox" step run at the start of later requests plus a daily cron as a safety net. Handlers must be idempotent and short. A `BackgroundService` poller would only run while a request keeps the instance alive.

### GitHub Actions deploy flow

- Vercel's Git integration can build on push, but the factory wants checks first. Documented CLI flow: `vercel pull` -> `vercel build` -> `vercel deploy --prebuilt [--prod]`, authenticated with a `VERCEL_TOKEN` and `VERCEL_ORG_ID`/`VERCEL_PROJECT_ID`. Prebuilt uploads `.vercel/output` only. https://vercel.com/docs/functions/runtimes/container, https://vercel.com/docs/deployment-types/docker
- For containers, Vercel builds the image at deploy time and pushes it to the **Vercel Container Registry**. Whether `vercel build` builds the image locally in the runner, or whether a pre-pushed image can be deployed, is not confirmed. (verify)
- No official GitHub Actions example for containers was found. (verify)
- Proposed order on `main`: tests -> build image -> run migration bundle against Neon direct endpoint -> `vercel deploy --prebuilt --prod`. Migrations must stay backward compatible with the still-running old version (expand/contract).

## Neon (free plan)

### Plan limits

- No card. **100 CU-hours per project per month**; suspended compute accrues none. Autoscaling up to 2 CU. https://neon.com/docs/introduction/plans, https://neon.com/faqs/free-plan-limits-and-quotas
- Storage: earlier research recorded **0.5 GB per project**; a 2026 snippet says **1 GB per project (20 GB across projects)**. Contradictory: (verify). Plan photo storage for 0.5 GB to be safe. https://neon.com/docs/introduction/plans
- Max connections for the free compute size not found. (verify)

### Scale to zero and wake

- Compute suspends after **5 min idle; cannot be disabled on free**. Wake "generally a few hundred ms", longer after >7 days idle; buffers are cold afterwards so first queries are slower. https://neon.com/docs/introduction/compute-lifecycle, https://neon.com/docs/connect/connection-latency
- A community report mentions 3-5 s cold starts in EU regions (undated, verify).
- Set Npgsql `Timeout` (connect) to ~15-30 s and enable EF Core retry (`EnableRetryOnFailure`) so a wake does not surface as an error. (recommendation, from Neon's connection-latency guidance; verify values)

### Connection pooling

- Pooled endpoint = hostname with `-pooler`; PgBouncer in **transaction mode**, up to 10,000 client connections. https://neon.com/docs/connect/connection-pooling
- Transaction mode breaks session state: `SET`, `LISTEN/NOTIFY`, `WITH HOLD` cursors, SQL `PREPARE`, **session-level advisory locks**. Protocol-level prepared statements work (PgBouncer 1.22+, up to 1,000 per connection). https://neon.com/faqs/best-postgres-services-connection-pooling, https://neon.com/faqs/postgres-services-built-in-connection-pooling
- Use the **pooled** string for the app; the **direct** string for migrations and admin. https://neon.com/docs/connect/connection-pooling
- Npgsql specifics (not in any source found, from general knowledge, verify): keep Npgsql's own pool small (`Maximum Pool Size` ~10), avoid `Multiplexing`, and if "prepared statement already exists" errors appear set `Max Auto Prepare=0` or `No Reset On Close=true` as Npgsql's PgBouncer guidance suggests.
- Do not use Postgres advisory locks or `LISTEN/NOTIFY` for outbox coordination through the pooler.

### Branching

- Free plan includes branches, usable for per-PR preview databases (from earlier research; count verify).

## EF Core migrations on deploy

- Microsoft recommends generating SQL scripts or **migration bundles** (`dotnet ef migrations bundle --self-contained -r linux-x64` -> `efbundle`) for production, and applying them in the pipeline, not via `Database.Migrate()` at startup. https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying, https://devblogs.microsoft.com/dotnet/introducing-devops-friendly-ef-core-migration-bundles/
- Reasons that bite here: several Fluid instances could race at startup; migrations lengthen every cold start; a failed migration would take the app down.
- EF Core 9+ takes a database-wide migration lock and refuses to migrate when the model has pending changes not covered by a migration. (third-party, verify against EF 9 "what's new")
- The lock is session-scoped, so run the bundle against the **direct** endpoint, never the pooler. (inference from pooling limits, verify)
- Run: `./efbundle --connection "$NEON_DIRECT_URL"` in GitHub Actions before `vercel deploy`.

## Open items to verify once vercel.com / neon.com / learn.microsoft.com are reachable

1. 4.5 MB body limit applies to container functions.
2. Container cold-start latency; whether CPU continues after the response in a .NET container.
3. Whether `vercel build` builds the Docker image in CI, and an official GitHub Actions example for containers.
4. `fra1` honoured for container functions on Hobby.
5. Neon free storage (0.5 GB vs 1 GB), max connections, Frankfurt availability.
6. Hobby invocation allowance (1M vs 100k).
7. EF Core 9 migration lock details.

## Sources

- https://vercel.com/docs/functions/runtimes/container
- https://vercel.com/kb/guide/dot-net-asp-net-on-vercel-with-docker
- https://vercel.com/kb/guide/docker-on-vercel-vs-render
- https://vercel.com/kb/guide/docker
- https://vercel.com/kb/guide/docker-monolith-workers-vercel
- https://vercel.com/kb/guide/vercel-daemons
- https://vercel.com/kb/guide/background-workers-on-vercel
- https://vercel.com/kb/guide/vercel-docker-python-apps
- https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions
- https://vercel.com/docs/functions/limitations
- https://vercel.com/docs/errors/function_payload_too_large
- https://vercel.com/docs/functions/usage-and-pricing
- https://vercel.com/docs/fluid-compute/pricing
- https://vercel.com/docs/accounts/plans/hobby-plan
- https://vercel.com/docs/container-registry/limits-and-pricing
- https://vercel.com/docs/functions/configuring-functions/region
- https://vercel.com/changelog/hobby-customers-can-now-select-their-preferred-region-for-serverless
- https://vercel.com/docs/cron-jobs/usage-and-pricing
- https://vercel.com/changelog/cron-jobs-now-support-100-per-project-on-every-plan
- https://vercel.com/docs/deployment-types/docker
- https://community.vercel.com/t/vercel-hobby-plan-function-invocation-limit-discrepancy-1-million-vs-100k-notification/32767
- https://cloudnativenow.com/features/vercel-now-lets-you-deploy-any-dockerfile-straight-to-production/
- https://neon.com/docs/introduction/plans
- https://neon.com/faqs/free-plan-limits-and-quotas
- https://neon.com/docs/introduction/compute-lifecycle
- https://neon.com/docs/connect/connection-latency
- https://neon.com/docs/connect/connection-pooling
- https://neon.com/faqs/best-postgres-services-connection-pooling
- https://neon.com/faqs/postgres-services-built-in-connection-pooling
- https://learn.microsoft.com/en-us/dotnet/core/compatibility/containers/8.0/aspnet-port
- https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/applying
- https://devblogs.microsoft.com/dotnet/introducing-devops-friendly-ef-core-migration-bundles/
