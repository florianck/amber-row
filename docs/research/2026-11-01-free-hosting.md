# Free hosting options (researched 2026-11-01)

Goal: host one ASP.NET Core container (serving the PWA too), Postgres and ~100 bottle photos for free, permanently, deployed from GitHub Actions.

Caveat: the research session's network blocked most vendor domains, so figures come from search snippets of vendor pages and from 2026 third-party summaries. "(verify)" = not confirmed from a primary source.

## Containers

| Provider             | Free forever                                                   | Card    | Sleep / cold start                      | RAM          | EU                    | GH Actions                                     |
| -------------------- | -------------------------------------------------------------- | ------- | --------------------------------------- | ------------ | --------------------- | ---------------------------------------------- |
| Google Cloud Run     | yes: 2M req, 180k vCPU-s, 360k GiB-s / month (request billing) | yes     | scale-to-zero, ~1–3 s .NET cold start   | 512 MiB fine | europe-west1 (Tier 1) | official action + Workload Identity Federation |
| Azure Container Apps | yes, same-size monthly grant                                   | yes     | scale-to-zero                           | 0.5 GiB+     | Germany West Central  | official action                                |
| Koyeb                | 1 free web service (acquired by Mistral 2026-02; may change)   | unclear | sleeps after 1 h idle, ~1–5 s wake      | 512 MB       | Frankfurt             | registry push / API                            |
| Render               | 750 h / month                                                  | no      | sleeps after 15 min, 30–60 s cold start | 512 MB       | Frankfurt             | deploy hook                                    |
| Fly.io               | no (2 h / 7-day trial only)                                    | —       | —                                       | —            | —                     | —                                              |
| Oracle Always Free   | yes, but reduced 2026, idle reclaim, capacity errors           | yes     | always on (self-managed VM)             | 12 GB        | Frankfurt             | SSH                                            |
| Railway              | $1/month credit, not enough for 24/7                           | no      | —                                       | —            | —                     | —                                              |

## Postgres

- **Neon**: no card; 0.5 GB storage, 100 CU-h/month per project, 10 branches, scale-to-zero after 5 min (~0.5 s wake), Frankfurt (verify). Branching enables per-PR preview DBs.
- Supabase: pauses after 7 idle days (manual restore). Bad fit for a low-traffic app.
- Xata: hosted free tier reportedly retired 2026-04.

## Photos

- **Cloudflare R2**: 10 GB, 1M writes / 10M reads per month, no egress fees; needs a payment method (verify).
- Backblaze B2: 10 GB free.
- Postgres bytea: only viable with aggressive downscaling (~200–400 KB per photo) because of Neon's 0.5 GB cap.

## Recommendation

- Primary: **Cloud Run (europe-west1) + Neon (Frankfurt) + Cloudflare R2**. Card on file at Google and Cloudflare; set a GCP budget alert.
- Fallback: Koyeb Frankfurt + Neon.
- No card anywhere: Render + Neon + photos in Postgres (accepts 30–60 s cold start).

## Sources

- https://cloud.google.com/run/pricing
- https://docs.cloud.google.com/run/docs/locations
- https://azure.microsoft.com/en-us/pricing/details/container-apps/
- https://www.koyeb.com/docs/faq/pricing
- https://render.com/docs/free
- https://fly.io/docs/about/discontinued-plans/
- https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm
- https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/
- https://neon.com/faqs/free-plan-limits-and-quotas
- https://neon.com/pricing
- https://developers.cloudflare.com/r2/pricing/
- https://upstash.com/blog/backblaze-b2-pricing-explained-2026.md

## Update 2026-11-29: no credit card allowed

The owner rules out any credit card. Findings (web search only; vercel.com was not reachable from the session):

- **Koyeb** now requires a card ($29 pre-authorization hold) since 2026-02. Out. https://www.koyeb.com/docs/faqs/pricing
- **Cloud Run, Azure, Cloudflare R2** need a card or billing account. Out.
- **Vercel** has a **Container Runtime (beta, all plans incl. Hobby)** that runs a plain Dockerfile on Vercel Functions, with an official ASP.NET Core (.NET 10) guide. Gotcha: the app must bind to `PORT` (default 80), not .NET's default 8080. Hobby (no card, non-commercial) is reported at roughly 1M invocations, 4 active-CPU hours, 2 GB memory / 1 vCPU, 300 s max duration per month/request; on exceeding an allowance, features pause (no overage billing). Cold start and container-specific limits are unverified. https://vercel.com/kb/guide/dot-net-asp-net-on-vercel-with-docker, https://vercel.com/docs/functions/runtimes/container, https://dev.to/abhijais1/is-vercel-free-what-the-hobby-plan-covers-in-2026-2ke
- **Render** free web services can deploy a prebuilt image from GHCR (redeploy triggered via deploy hook/API; image-backed services don't auto-deploy). Sleeps after 15 min idle. https://render.com/docs/deploying-an-image
- **Neon** needs no card and stays the database.
- Photos: with no card, store them downscaled (WebP, a few hundred KB) in Postgres behind a storage port so they can move later.
