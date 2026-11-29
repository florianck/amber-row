---
status: accepted
---

# Deploy from GitHub Actions after the checks; the hosting assumptions are checked in the walking skeleton

Every commit on `main` is deployed, but only after all checks pass, and the schema is migrated before the new version takes traffic. The only documented way to deploy a container to Vercel is the Vercel CLI, with Vercel building the image and pushing it to the Vercel Container Registry (VCR). Several Hobby limits around that path are either not documented or only follow from Vercel's source code. Findings: `docs/research/vercel-container-deploy-verification.md` on the never-merged branch `research/vercel-container-deploy`.

## Decisions

- **Pipeline:** a `deploy` job that `needs` the checks runs `vercel deploy --prod --skip-domain`, then the EF Core migration bundle against Neon's direct endpoint, then `vercel promote`. Migrations are expand/contract, because the old version keeps serving until the promote.
- Vercel's own Git deploys are off (`git.deploymentEnabled: false`), and `vercel.json` sets `"regions": ["fra1"]`.
- **VCR pruning:** Hobby allows 50 images per VCR repository, and with a preview per PR (ADR-0016) every push adds one. So the deploy workflow prunes after every deploy, and the PR-close workflow prunes along with the Neon branch. It keeps the images of the current and the previous production deployment (for rollback) and the newest image of each open PR, and deletes everything else with `vercel vcr image delete`. The prune step fails the workflow when more than 40 images are left after pruning, so the cap is noticed before it blocks a deploy.

## Unverified, checked in the walking skeleton

Each of these is checked on the first real deploys, before any feature work depends on it. A failed check reopens this ADR.

| Assumption                                                                                                          | How it is checked                                                                                         | If it does not hold                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Each deploy adds one image to one VCR repository, and the deploy token can list and delete images on Hobby.         | Deploy twice, list the images, delete the older one.                                                      | Pruning is done by hand in the VCR dashboard, and the preview per PR in ADR-0016 is reopened.                                                                |
| Deleting the image of an old deployment does not break a deployment that is still served.                           | Delete the image of a superseded preview and call that preview.                                           | Pruning keeps every image a live deployment still uses. Hobby's deployment retention decides which ones that is.                                             |
| What happens at the 50-image cap, and whether VCR storage or the 10 GB Hobby deployment storage counts the images.  | Not provoked. Pruning keeps the count far below it. Read the usage page after the first week of previews. | If storage is charged, ADR-0002 is reopened, because the hosting must stay free.                                                                             |
| `--skip-domain` and `vercel promote` work on Hobby.                                                                 | The first production deploy.                                                                              | Deploy with `vercel deploy --prod` after the migration. The old version then runs against the new schema for a moment, which expand/contract already allows. |
| `regions: ["fra1"]` applies to container functions.                                                                 | Read the function region of the first deployment.                                                         | Accept `iad1` and measure the Menu's latency from Germany.                                                                                                   |
| The container's cold start is acceptable for a Guest scanning the QR code, also after two idle weeks in production. | Time the first request after 5 minutes and after two weeks without traffic.                               | A daily cron request keeps production warm.                                                                                                                  |

## Considered options

- **Building the image on the runner (`vercel build` + `--prebuilt`)** was rejected for now: it works in the CLI source but is not documented for containers. It is the fallback if Vercel's build becomes a problem, after a trial run.
- **Pushing an image to VCR and deploying it as a Function** was rejected: undocumented, and it was removed once from the builder.
- **Vercel Deployment Checks on Git deploys** were rejected: migrations would have to run outside that flow.
