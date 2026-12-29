---
status: accepted, image pruning removed and the frontend split by ADR-0027
---

# Deploy from GitHub Actions after the checks; the hosting assumptions are checked in the walking skeleton

Every commit on `main` is deployed, but only after all checks pass, and the schema is migrated before the new version takes traffic. The only documented way to deploy a container to Vercel is the Vercel CLI, with Vercel building the image. Several Hobby limits around that path are either not documented or only follow from Vercel's source code. Findings: `docs/research/vercel-container-deploy-verification.md` on the never-merged branch `research/vercel-container-deploy`.

## Decisions

- **Pipeline:** a `deploy` job that `needs` the checks runs `vercel deploy --prod --skip-domain`, then the EF Core migration bundle against Neon's direct endpoint, then `vercel promote`. Migrations are expand/contract, because the old version keeps serving until the promote.
- Vercel's own Git deploys are off (`git.deploymentEnabled: false`), and `vercel.json` sets `"regions": ["fra1"]`.

## Unverified, checked in the walking skeleton

Each of these is checked on the first real deploys, before any feature work depends on it. A failed check reopens this ADR.

| Assumption | How it is checked | If it does not hold |
| --- | --- | --- |
| `--skip-domain` and `vercel promote` work on Hobby. | The first production deploy. | Deploy with `vercel deploy --prod` after the migration. The old version then runs against the new schema for a moment, which expand/contract already allows. |
| `regions: ["fra1"]` applies to container functions. | Read the function region of the first deployment. | Accept `iad1` and measure the Menu's latency from Germany. |
| The container's cold start is acceptable for a Guest scanning the QR code. | Time the first request after 5 idle minutes. | A daily cron request keeps production warm. |

All three held on production. The first request after 5 idle minutes took 2.9 seconds.

A fourth check, the cold start after two idle weeks, was dropped by the owner on 2026-12-29 without being measured. It needs two weeks in which nobody opens the app, and since ADR-0027 only the data waits for the container. If a start after a long pause turns out slow, the daily cron request is the remedy.

## Considered options

- **Building the image on the runner (`vercel build` + `--prebuilt`)** was rejected for now: it works in the CLI source but is not documented for containers. It is the fallback if Vercel's build becomes a problem, after a trial run.
- **Pushing an image to VCR and deploying it as a Function** was rejected: undocumented, and it was removed once from the builder.
- **Vercel Deployment Checks on Git deploys** were rejected: migrations would have to run outside that flow.
