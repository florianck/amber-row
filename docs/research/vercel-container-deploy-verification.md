# Vercel container deploy and Neon limits: verification (researched 2026-11-29)

Question (issue #18): settle the seven "Open items to verify" in `docs/research/vercel-container-and-neon-constraints.md` against primary sources, above all how GitHub Actions deploys the container only after checks pass.

**Sources.** `vercel.com` and `neon.com` were reachable this time and were read in full as Markdown (`<page>.md`). `learn.microsoft.com` was still blocked. The EF Core docs were read from their source repo, `dotnet/EntityFramework.Docs`, instead. Source code was read at these commits: `vercel/vercel` [`155eacf`](https://github.com/vercel/vercel/tree/155eacfa16840e68ae54bc50ee72fc8e16733857) (2026-11-12), `npgsql/efcore.pg` tag `v10.0.4`, and `dotnet/efcore` branch `release/10.0`. "Source only" marks behaviour that the code shows but Vercel does not document.

## Verdict on ADR-0002

**ADR-0002 still holds.** Nothing found rules out Vercel's container runtime on Hobby with Neon Free. Some facts sharpen its consequences:

- The runtime is still **beta**, and Hobby is limited to **personal or non-commercial use**. Both already appear in the ADR. Vercel's Terms treat beta features as "Previews": as-is, no SLA, and they can be discontinued without notice.
- Deploying only after checks pass is supported and documented: run the Vercel CLI from GitHub Actions. The documented path for a container has **Vercel** build the image, not the runner (item 3).
- New operational limits, none of them blocking:
  - Hobby allows **50 images per VCR repository**, so old images need pruning.
  - Neon Free allows **5 GB egress per project per month**. Photos served from Postgres count toward it.

## Answers

### 1. 4.5 MB body limit on container functions: yes, it applies
- Container images get "the same limits … of Vercel Functions". https://vercel.com/docs/functions/runtimes/container (Limits and pricing)
- The request body limit is 4.5 MB, and responses are 4.5 MB unless streamed. A body over the limit returns 413 `FUNCTION_PAYLOAD_TOO_LARGE`. https://vercel.com/docs/functions/limitations (Request body size)
- The 20 MiB opt-in (Public Beta) covers only the Node.js, Python and Bun runtimes, and it needs the 4 GB memory setting, which is Pro/Enterprise only. It does not help a container on Hobby. https://vercel.com/docs/functions/limitations, https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib
- Vercel's ASP.NET Core guide says it directly: uploads over about 4.5 MB fail with 413 before Kestrel sees them, and raising `MaxRequestBodySize` changes nothing. https://vercel.com/kb/guide/dot-net-asp-net-on-vercel-with-docker (Troubleshooting)

### 2. Cold start and CPU after the response
- **No container cold-start figure is published.** VCR turns each pushed image into a "precompiled snapshot" that is "optimized to run on Fluid Compute", which reduces startup. https://vercel.com/changelog/introducing-vcr-vercel-container-registry, https://vercel.com/kb/guide/docker-on-vercel-vs-render
- Instances scale down after 5 min without traffic in production (30 s in preview). On scale-down they get SIGTERM and 30 s grace. https://vercel.com/docs/functions/runtimes/container (Scale in behavior)
- Functions are archived after two weeks idle in production, which adds at least 1 s to the first call. This comes from Vercel's general cold-start guide. Whether it applies to containers is not stated. https://vercel.com/kb/guide/improve-function-cold-start-performance-on-vercel
- **CPU after the response: do not rely on it.** `waitUntil()` exists only in `@vercel/functions` for Node.js and Edge. https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package
- Vercel's .NET guide says Fluid "pauses [instances] between work". A `BackgroundService`, `Timer` or fire-and-forget `Task.Run()` "survives only as long as the instance, and scale-in can terminate it mid-work". Its fix is Cron or Workflows. https://vercel.com/kb/guide/dot-net-asp-net-on-vercel-with-docker
- Consequence: dispatch the outbox inside the request before the response completes, and keep the daily cron sweep. This confirms the earlier research.

### 3. Deploying from GitHub Actions only after checks pass
What the sources show:

| Path | Status | Source |
|---|---|---|
| **A. `vercel deploy --prod` from Actions** (CLI uploads source, Vercel builds the Dockerfile and pushes the image to VCR) | **Documented.** The container page names the CLI as a deploy method, and "during the build step, the image will be built and pushed to VCR". | https://vercel.com/docs/functions/runtimes/container (Usage) |
| **B. `vercel pull` → `vercel build` → `vercel deploy --prebuilt`** (runner builds the image) | **Source only.** The documented external-pipeline flow is generic. Vercel's Docker guide offers `--prebuilt` only "for a framework app deployed without a custom container image". The CLI code does support it: off Vercel, `@vercel/container` uses the runner's `docker`, logs in to `vcr.vercel.com` with `VERCEL_OIDC_TOKEN` (from `vercel pull`), builds `linux/amd64`, pushes, and writes a digest-pinned image reference into `.vercel/output`. | https://vercel.com/docs/git/external-pipelines, https://vercel.com/kb/guide/docker (Local development), [`engines/index.ts`](https://github.com/vercel/vercel/blob/155eacfa16840e68ae54bc50ee72fc8e16733857/packages/container/src/engines/index.ts), [`util.ts` `isBuildContainer`](https://github.com/vercel/vercel/blob/155eacfa16840e68ae54bc50ee72fc8e16733857/packages/container/src/util.ts#L250), [`oidc.ts`](https://github.com/vercel/vercel/blob/155eacfa16840e68ae54bc50ee72fc8e16733857/packages/container/src/oidc.ts), [`index.ts` output](https://github.com/vercel/vercel/blob/155eacfa16840e68ae54bc50ee72fc8e16733857/packages/container/src/index.ts#L540-L558), [CHANGELOG 0.0.1](https://github.com/vercel/vercel/blob/155eacfa16840e68ae54bc50ee72fc8e16733857/packages/container/CHANGELOG.md) |
| **C. Push an image yourself, then deploy it** | **Push: documented** (`vercel/vcr-action/login@v1` with GitHub OIDC, or `docker login vcr.vercel.com` with a token). **Deploying a Function from a pushed image: not documented.** Vercel lists "direct prebuilt-image deployment" as a reason to choose Render. In the code, a `services` entry with `runtime: "container"` and a non-Dockerfile `entrypoint` is passed through as an image, but this was removed once (`@vercel/container` 0.0.3) and is undocumented. Daemons (not HTTP) document prebuilt VCR images. | https://vercel.com/docs/container-registry/github-actions, https://vercel.com/docs/container-registry, https://vercel.com/kb/guide/docker-on-vercel-vs-render, [`resolve.ts`](https://github.com/vercel/vercel/blob/155eacfa16840e68ae54bc50ee72fc8e16733857/packages/fs-detectors/src/services/resolve.ts#L774-L786), https://vercel.com/docs/build-output-api/daemons |

- **No official Actions example for containers.** The official Actions examples are generic (`pull`/`build`/`deploy --prebuilt`, pinned `actions/checkout`). https://vercel.com/docs/git/external-pipelines, https://vercel.com/docs/git/vercel-for-github#using-github-actions
- Credentials: `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` as secrets, passed as env rather than `--token`. https://vercel.com/docs/git/external-pipelines (Set up credentials)
- Stop Vercel's own Git deploys: `"git": { "deploymentEnabled": false }` in `vercel.json`. https://vercel.com/docs/git/external-pipelines (Turn off automatic Git deployments)
- A root `Dockerfile` is enough when no other framework is detected (since 2026-10-27), so no `Dockerfile.vercel` is needed. https://vercel.com/changelog/deploy-a-container-from-a-plain-dockerfile
- Optional staging step: `vercel --prod --skip-domain`, then `vercel promote <url>`. https://vercel.com/docs/cli/deploying-from-cli (Deploying a staged production build)
- Alternative: Vercel Deployment Checks can hold a Git-integration production deploy until named GitHub Actions checks pass. https://vercel.com/docs/deployment-checks. Migrations would then have to run outside that flow, so path A is simpler.

**Recommended workflow: path A.** It is the only documented container path. Path B is the fallback if building on the runner matters, and it needs one trial run before we rely on it.

```yaml
# .github/workflows/ci.yml (sketch)
on:
  push: { branches: [main] }
  pull_request:
permissions: { contents: read }
jobs:
  checks:                                   # required checks: tests, lint, docker build smoke test,
    runs-on: ubuntu-latest                  # `dotnet ef migrations has-pending-model-changes`
    steps: [...]
  deploy:
    needs: checks                           # runs only when every check passed
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    concurrency: { group: production, cancel-in-progress: false }
    env:
      VERCEL_TOKEN: ${{ secrets.VERCEL_TOKEN }}
      VERCEL_ORG_ID: ${{ secrets.VERCEL_ORG_ID }}
      VERCEL_PROJECT_ID: ${{ secrets.VERCEL_PROJECT_ID }}
    steps:
      - uses: actions/checkout@<sha>
      - uses: actions/setup-dotnet@<sha>
      - run: npm install --global vercel@<pinned>
      # 1. Vercel builds the Dockerfile and pushes to VCR; not yet on the production domain
      - run: vercel deploy --prod --skip-domain --yes > url.txt
      # 2. schema migration against Neon's direct (non -pooler) endpoint
      - run: dotnet ef migrations bundle --self-contained -r linux-x64 -o efbundle
      - run: ./efbundle --connection "${{ secrets.NEON_DIRECT_URL }}"
      # 3. release
      - run: vercel promote "$(cat url.txt)" --yes
```
Path B replaces step 1 with `vercel pull --yes --environment=production`, `vercel build --prod` and `vercel deploy --prebuilt --prod --skip-domain`. The runner's Docker builds the image. The project needs OIDC enabled so that `vercel pull` writes `VERCEL_OIDC_TOKEN`.

Not verified, so check on the first deploy: whether `--skip-domain` and `promote` behave the same on Hobby, and whether `--yes` is needed on `promote`. Migrations must stay expand/contract either way.

### 4. `fra1` for container functions on Hobby: very likely, not stated
- Hobby gets a single function region. The default is `iad1`, and it can be changed in project settings or with `"regions"` in `vercel.json`. https://vercel.com/docs/functions/configuring-functions/region
- Container images are Vercel Functions with the same limits. https://vercel.com/docs/functions/runtimes/container
- The builder applies `functions` config, `regions` included, to container outputs. https://github.com/vercel/vercel/blob/155eacfa16840e68ae54bc50ee72fc8e16733857/packages/container/CHANGELOG.md (8.2.0)
- No page says "containers honour `regions`" in so many words. Set `"regions": ["fra1"]` and confirm the function region on the first deployment.

### 5. Neon Free plan
- **Storage: 1 GB per project**, 20 GB across all projects. Over the cap, writes fail and data is kept. https://neon.com/docs/introduction/plans (updated 2026-11-24)
- **No credit card required**; the plan is permanent. https://neon.com/pricing
- 100 CU-hours per project per month and autoscaling up to 2 CU. Scale to zero after 5 min cannot be disabled. When CU-hours run out, the compute is suspended until the next period. https://neon.com/docs/introduction/plans
- **Egress: 5 GB per project per month.** When it runs out, the compute is suspended. Serving Bottle photos from Postgres uses this allowance, so cache photo responses. https://neon.com/docs/introduction/plans
- **Branches: 10 per project.** https://neon.com/docs/introduction/plans
- **Max connections** are set by compute size: `max_connections = max(100, min(4000, floor(min(max_cu, 8 × min_cu) × 450.61)))`. That gives 112 at a fixed 0.25 CU (105 usable, 7 reserved) and 901 for a 0.25–2 CU range. The pooler accepts 10,000 clients, with a pool size of 90 % of `max_connections`. https://neon.com/docs/connect/connection-pooling, https://neon.com/docs/reference/compatibility
- **Frankfurt (`aws-eu-central-1`) is available** for Postgres. https://neon.com/docs/introduction/regions
- Waking from idle "generally takes a few hundred milliseconds", longer after 7+ days idle. https://neon.com/docs/introduction/compute-lifecycle

### 6. Hobby invocations and container-specific Hobby limits
- **1,000,000 function invocations per month**, plus 4 CPU-hours Active CPU and 360 GB-hours provisioned memory. This settles the 1M vs 100k question. https://vercel.com/docs/plans/hobby, https://vercel.com/docs/limits/fair-use-guidelines
- Functions on Hobby: 2 GB / 1 vCPU, 300 s max duration. https://vercel.com/docs/functions/limitations
- **VCR on Hobby:** 10 repositories per project, **50 images per repository**, 1,000 tags per repository. Layers are capped at 2 GB compressed and 15 GB total, and at 2,000,000 filesystem entries per image (beyond that the image cannot run). Images can be pruned with `vercel vcr image delete`. https://vercel.com/docs/container-registry/limits-and-pricing, https://vercel.com/docs/container-registry/cli-reference
- Hobby builds get 2 vCPUs, 8 GB memory and 64 GB disk. The plan allows 100 deployments per day. https://vercel.com/docs/plans/hobby
- Not documented: what happens at the 50-image cap, and whether VCR storage ($0.10/GB, no Hobby allowance listed) or Hobby's 10 GB Deployment Storage counts container images. https://vercel.com/docs/container-registry/limits-and-pricing, https://vercel.com/changelog/hobby-projects-now-retain-fewer-deployments-to-free-up-storage

### 7. EF Core 10 migration lock: no session needed, still use the direct endpoint
- Since EF Core 9, `Migrate()`, `dotnet ef database update` and **migration bundles** take a database-wide lock. SQL scripts do not. The mechanism is provider-specific. EF also refuses to migrate when the model has pending changes; `dotnet ef migrations has-pending-model-changes` catches this in CI. https://github.com/dotnet/EntityFramework.Docs/blob/main/entity-framework/core/managing-schemas/migrations/applying.md (Migration locking)
- **Npgsql (10.0.4): the lock is `LOCK TABLE "__EFMigrationsHistory" IN ACCESS EXCLUSIVE MODE` with `LockReleaseBehavior.Transaction`**, so it is released at commit or rollback. It is not a session-level advisory lock. https://github.com/npgsql/efcore.pg/blob/v10.0.4/src/EFCore.PG/Migrations/Internal/NpgsqlHistoryRepository.cs, https://github.com/dotnet/efcore/blob/release/10.0/src/EFCore.Relational/Migrations/LockReleaseBehavior.cs
- The migrator opens the transaction and then takes the lock inside it. https://github.com/dotnet/efcore/blob/release/10.0/src/EFCore.Relational/Migrations/Internal/Migrator.cs
- So the lock itself does not need session state. Neon still says to use a **direct** connection for schema migrations. https://neon.com/docs/connect/connection-pooling

## Status and terms
- The Container runtime is "available in Beta on all plans". This was confirmed in the docs and in the 2026-10-27 changelog. It launched 2026-06-30, and no GA entry exists up to 2026-11-25. https://vercel.com/docs/functions/runtimes/container, https://vercel.com/changelog/deploy-a-container-from-a-plain-dockerfile, https://vercel.com/changelog/sitemap.md
- Terms of Service (last updated 2026-10-19), §4 Hobby Plan: "You shall only use the Services under a Hobby plan for your personal or non-commercial use". Vercel may disable Hobby projects at its discretion. A private, non-revenue hobby app fits. https://vercel.com/legal/terms
- Beta features count as "Previews": provided "AS-IS", with no SLA, no support, and they may be discontinued without notice. https://vercel.com/legal/terms (Previews)
- Correction to the earlier research: the container docs (2026-07-07) now say Secure Compute and Static IPs **are** supported, and only BYOC is not. The KB guide (2026-10-29) still says they are not. This does not matter for Amber Row.

## Still unverified
- Path B (`vercel build` + `--prebuilt` for containers) end to end, and path C (deploying a pre-pushed image as a Function).
- The cold-start figure for containers, and whether two-week archiving applies to them.
- An explicit statement that `regions` / `fra1` applies to container functions.
- What happens at the Hobby 50-images-per-repository cap, and how VCR storage counts on Hobby.
- Hobby behaviour of `--skip-domain` / `vercel promote`.
- `learn.microsoft.com` stayed blocked. The EF content comes from its source repo, which may differ slightly from the published page.
