# Vercel containers: comparable cases and hosting alternatives (searched 2026-12-29)

Continues [`2026-12-28-vercel-container-memory-quota.md`](2026-12-28-vercel-container-memory-quota.md): do others have the same problem, what does Vercel state, and where else could the API run? Findings are marked **documented** (public page, URL) or **assumed** (derived or estimated); figures from public cases are their authors' own.

## Public cases

A web search of Vercel's forum, GitHub, Hacker News and Stack Overflow, about 65 pages opened. Figures are the authors' own; forum and GitHub pages were read through a tool that summarises with quotes. Reddit and X could not be read. Few hits do not show the problem is rare: the runtime is in beta since June 2026 and Hobby shows little detail. **documented**

**No proven fix on the container runtime was found.** Nobody reports lowering the number of instances by a setting, or leaving Vercel containers and doing better.

| Case | Setup and figures | Outcome |
| --- | --- | --- |
| [Container runtime increased spending 20x](https://community.vercel.com/t/moving-to-the-new-container-runtime-increased-our-spending-20x/1000000337) | Express moved from Node.js to a container: memory from about 0.2 to 6-8 h per hour, independent of traffic; CPU about 10x | No staff answer. Suggestions (back to Node.js, less memory), no result reported |
| [Concurrent requests spawn cold instances](https://community.vercel.com/t/45293) | FastAPI container, Pro: 12 parallel requests, 10 cold starts; one after another 8/8 warm | Support closed three tickets pointing to the beta and the forum; unsolved |
| [order-management-app](https://github.com/Thomas7899/order-management-app/blob/main/docs/DEPLOYMENT.md) | Spring Boot container on Hobby with Neon: five containers at once, 9-11 s cold start | Lives with it; a faster start and a hint in the UI, not fewer containers |
| [Scales down after 30 seconds](https://community.vercel.com/t/container-runtime-beta-production-deployment-scales-down-after-30-seconds-docs-say-5-minutes/51916) | NestJS container in production: warm after 25 s, mostly cold after 30 s | Staff: 5 minutes is a maximum, no guaranteed warm time |

- Other reports of exhausted memory on Hobby, on ordinary functions, mostly come from requests or streams that really stay open, or from `waitUntil`, where memory is billed as documented ([hibana](https://github.com/hsincode/hibana/issues/27), [job-os](https://github.com/hemnaath04/job-os/pull/154), [thingtime](https://github.com/lopugit/thingtime/pull/1563)). Our case and the Express one have no request open. **documented, assumed**
- Cloud Run and Azure Container Apps offer both a cap on instances and a settable concurrency; Vercel containers offer neither reliably ([Cloud Run](https://docs.cloud.google.com/run/docs/configuring/max-instances-limits), [Azure](https://learn.microsoft.com/en-us/azure/container-apps/scale-app)). **documented**

## What Vercel states

- "Neither CPU nor memory is billed between requests, including the idle period before the HTTP instance scales down." ([AWS migration guide](https://vercel.com/kb/guide/migrate-containers-from-aws-to-vercel); similar on the [pricing page](https://vercel.com/docs/functions/usage-and-pricing)). Our measurements contradict it, and no staff member has commented. **documented**
- Instances without traffic scale down after 5 minutes in production, 30 seconds in preview ([container runtime](https://vercel.com/docs/functions/runtimes/container)). **documented**
- Contradictory on concurrency: [Fluid compute](https://vercel.com/docs/fluid-compute) names Node.js and Python, the [ASP.NET guide](https://vercel.com/kb/guide/dot-net-asp-net-on-vercel-with-docker) promises shared instances. **documented**
- Hobby memory is fixed at 2 GB ([memory](https://vercel.com/docs/functions/configuring-functions/memory)); containers require fluid compute. **documented**
- No announcement of an instance cap, scaling controls or container pricing was found. **documented**
- [Pro](https://vercel.com/docs/plans/pro-plan) costs 20 USD a month including 20 USD credit, which would cover 360 GB-h (about 5.50 USD in `fra1`). It lifts the pause, not the cause. **documented, assumed**

## Not tried

Both would lower the cost per container, not their number, and neither is confirmed by anyone: serving production from a preview deployment for the 30 s scale-down, and a container that stops itself when idle. **assumed**

## Hosting alternatives

One container with about 512 MB, prices without tax, vendor pages of 2026-12-29. **documented** unless marked.

| Host | Price | Limits and sleep | Card | EU | At most 1 instance |
| --- | --- | --- | --- | --- | --- |
| [Render Free](https://render.com/docs/free) | 0 | 512 MB, 750 h/month, 0.1 CPU (third-party); sleeps after 15 min, about a minute to wake | no | [Frankfurt](https://render.com/docs/regions) | yes |
| [Render smallest paid](https://render.com/pricing) | 7 USD | 512 MB, no sleep | yes | Frankfurt | manual |
| [Railway Free](https://docs.railway.com/pricing/free-trial) | 0, with 5 USD credit | 0.5 GB; sleeps after 5-10 min without outbound traffic | no | region not selectable | yes |
| [Railway Hobby](https://docs.railway.com/reference/pricing/plans) | 5 USD incl. use | sleep optional | yes | [Amsterdam](https://docs.railway.com/reference/regions) | configurable |
| [Cloud Run](https://cloud.google.com/run/pricing) | likely about 0 (**assumed**) | free tier 180,000 vCPU-s, 360,000 GiB-s, 2 million requests; scales to zero; egress from the EU costs | [yes](https://docs.cloud.google.com/free/docs/free-cloud-features) | yes | yes, briefly exceedable |
| [Azure Container Apps](https://azure.microsoft.com/en-us/pricing/details/container-apps/) | likely about 0 (**assumed**) | similar free tier; scales down after 300 s | yes (third-party) | yes | yes |
| [Fly.io](https://docs.fly.io/about/pricing) | about 4 USD in Frankfurt (**assumed**) | machines can be stopped | yes | yes | by machine count (**assumed**) |
| [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) | 0 | own server; idle instances may be reclaimed | not checked | home region | yes |
| [Hetzner](https://www.hetzner.com/cloud/) | from 5.49 EUR | own server to run and update | not checked | yes | yes |

- Koyeb could not be checked (`403`; third-party sources disagree).
- Only Render Free is free, without a card, in the EU and limited to one instance. **documented**
- Render Free can be much slower than a minute: a Spring Boot app took [3.5-5 min](https://github.com/Thomas7899/order-management-app/pull/23). Ours was not measured there.
- [Neon Free](https://neon.com/docs/introduction/plans) has 100 CU-h per project, so a permanently running container must not keep the database awake with background queries (720 h x 0.25 CU = 180 CU-h). **documented, assumed**
