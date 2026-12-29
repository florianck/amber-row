# Vercel container starts and the Hobby memory quota (researched 2026-12-28)

Question: why did Amber Row, with a handful of users, use up the 360 GB-h of provisioned memory that Vercel Hobby includes, and what stops it? Led to [ADR-0027](../adr/0027-frontend-on-vercels-cdn-api-in-the-container.md). Builds on `docs/research/vercel-container-and-neon-constraints.md`.

Every finding is marked **measured** (runtime logs, metrics, build logs or an experiment), **documented** (vendor page, URL) or **assumed** (derived or estimated). Except for "After the split", the state described is the one before ADR-0027: one container served the API and the static files.

## Symptoms

- 2026-12-28 13:33 UTC: a production deploy failed with `Your Team exceeded our fair use limits and has been blocked`. At 13:59 the next one went through. **measured**
- 360.4 GB-h used with 47 deploys in the period. **measured**
- One phone session with a reload cost 8.5 GB-h. One production deploy cost about 9 GB-h. **measured**
- The next deploy (14:11 UTC) triggered the same burst again. **measured**

## Causal chain

| Link | Status |
| --- | --- |
| `index.html` carries 61 `modulepreload` links, so a visitor without a cache requests about 60 files at once. | measured |
| The container served the static files too, so every one of those requests was a function request. | measured |
| With no free instance, Vercel started almost one container per waiting request. 4 parallel requests with nothing running gave 4 starts; the asset burst that followed gave about 40. | measured |
| Vercel documents several requests per instance only for Node.js and Python: <https://vercel.com/docs/fluid-compute>. | documented |
| An instance stops after 5 minutes without traffic: <https://vercel.com/docs/functions/runtimes/container>. | documented, measured |
| The idle minutes are metered as memory: 51 instances x 2 GB x 5 min = 8.5 GB-h, the measured usage. Request time including boot would have been about 0.1 GB-h. | measured; **contradicts** <https://vercel.com/docs/functions/usage-and-pricing> and <https://vercel.com/kb/guide/migrate-containers-from-aws-to-vercel>; not confirmed by Vercel |

Hobby cannot change the memory of an instance, and no documented setting caps instances, concurrency or idle time. `elasticConcurrencyEnabled: false` in the project concerns builds only. **documented, assumed**

## What triggered the bursts

The visitors without a cache were not the owner:

- **Google's read-aloud fetcher** (`Google-Read-Aloud`): 1.1 s after the owner reloaded a Cabinet page on the phone, it loaded the same URL from scratch. 85 of the 202 requests of the session were its own, and all 41 starts of the second wave hang on them. **measured** That the phone's visit causes the fetch is **assumed** from time and URL.
- **A headless Chrome after each production deploy**, most likely Vercel's screenshot service: two parallel visits of the protected deployment URL, the first about 1 s after it was ready, 149 requests, 52 starts and 52 stops a good 5 minutes later. **measured**; its owner is **assumed**. That earlier deploys behaved the same is **assumed** (360.4 GB-h / 47 deploys = 7.7 GB-h each).

The phone's service worker update loaded about 18 files one after another and started nothing. Ruled out for the session: health checks, the smoke check (3 requests), a hanging app, other use in the 40 minutes before. **measured**

## Other measurements

- One session: 45 logged starts and 45 stops, plus 6 `prewarmed` instances visible only when they stopped, 51 in all. Computed 9.1 to 10.0 GB-h, metered 8.5. **measured**
- The API alone also bursts: the phone occupied 9 instances (about 2 GB-h), the app fired 3 to 5 calls in parallel at start, and new instances appeared next to more than 40 warm ones. **measured**
- The image is not the cause. Locally (1 CPU, 2 GB, local database) it is ready after about 2 s, answers 60 parallel `/api/status` in 0.12 to 0.41 s, all 200, at about 100 MB; the highest memory seen in production was 359 MB. Almost all assets took 1 to 9 ms there. **measured**
- The runtime log field `functionStartType` is of no use: requests that waited 3 to 5 s for a boot show as `hot` with 2 ms. Unexplained. **measured**
- Warm containers sometimes serve several requests at once, but not reliably. **measured**
- Vercel stopped pushing the built images to its container registry: the build log of 12 December says `Pushing vcr…`, that of 28 December `Using local Buildah image`. The registry is empty of new images, so the pruning step failed although the deploy had gone live. `publishContainerImages` defaults to `false`: <https://vercel.com/docs/functions/runtimes/container>. **measured, documented**
- A similar case, about 30 times the memory after moving an Express app to containers: <https://community.vercel.com/t/1000000337>. A FastAPI one, 10 cold starts for 12 parallel requests: <https://community.vercel.com/t/45293>. Read through search results only. **documented**

## Experiment: can instances be bundled?

A throwaway project with a minimal .NET 10 container (3 s boot delay, 2 GB, 1 vCPU), 20 parallel requests per run. **measured**

| Variant | Containers cold | warm | max parallel per instance | Median/max cold | Median/max warm | Errors |
| --- | --- | --- | --- | --- | --- | --- |
| A: plain container | 20 started, 11 used | 3 | 6 | 4.4/4.4 s | 0.6/0.7 s | 0 |
| A2: the same as a service (control) | 20 started, 8 used | 4 | 5 | 4.5/4.5 s | 0.65/0.8 s | 0 |
| B: `maxConcurrency: 100`; D: B and affinity | build refused |  |  |  |  |  |
| C: strict affinity, ID set by a `routes` transform | 0 |  |  |  |  | 20 x 403 |
| C3: strict affinity behind a Node gateway, preview (2 cold runs) | 1 (+18 and 15 gateways) | 1 | 14 | 5.2/5.75 s | 0.75/0.95 s | 0 |
| C3: production (1 cold run) | 1 (+17 gateways) | 1 | 15 | 4.8/5.2 s | 0.65/0.8 s | 0 |

A 10 s request did not block: in A, A2 and C3 five short requests ran next to it on the same instance (0.2 to 0.4 s).

Exact errors:

- `functions` without `services`: `The pattern "Dockerfile" defined in functions doesn't match any Serverless Functions inside the api directory.`
- B: `The maxConcurrency function setting is a beta feature and is subject to different pricing. To opt in, set VERCEL_BETA_MAX_CONCURRENCY=1 in your project environment variables and redeploy.`
- C: `FUNCTION_AFFINITY_FORBIDDEN`
- A request without an ID: `FUNCTION_AFFINITY_ID_MISSING` (400)

Under steady load (1 request every 2 s) every C3 container whose SIGTERM was captured ended after about 305 s, probably the 300 s limit (**assumed**). Both switches measured under load gave 3 x `503` and then a cold start of about 4 s. A2 ran more than 6 minutes without an error.

Variant A ran in `iad1` although `vercel.json` had `"regions": ["fra1"]`. The region applied only once it was set on the service's `functions` entry.

## `affinity` and `maxConcurrency`: why neither is used

Both are in the schema at <https://openapi.vercel.sh/vercel.json> and in the source of `@vercel/container`, not in the documentation.

- **`affinity: {"mode": "strict"}`** routes requests with the same `x-vercel-affinity-id` to one instance. The ID cannot be added by a route transform (`FUNCTION_AFFINITY_FORBIDDEN`; a header sent by the client was not tried), so it needs a gateway function in front. That gateway is metered while it waits (the same test cost 6 to 7 times as much as A2, about 0.05 against 0.008 GB-h), and the one container is replaced every 5 minutes with seconds of `503`. **measured**
- **`maxConcurrency`** (1 to 8192 requests per instance) is an upper limit per instance, not a packing target, and does not help. It needs an opt-in to a beta with different, unpublished pricing. **measured, documented**

### `maxConcurrency` test, 2026-12-29

Throwaway project, preview deployments only, `fra1`, the .NET probe image of the experiment above, opted in with `VERCEL_BETA_MAX_CONCURRENCY=1`. The control is the same service without the setting. "Started" counts the start log lines. **measured**

| Run | `maxConcurrency: 100` | Control |
| --- | --- | --- |
| 20 parallel requests, cold | 20 started, 7 used, median 4.2 s | 20 started, 8 used (run of 2026-12-28; that day's control was still warm, so not comparable) |
| 20 parallel, warm | 3 used, peak 6 per instance | 3 used, peak 7 (3 requests blocked) |
| Click pattern 1 (84 requests, 45 s, 1.8/s) | 3 started | 3 started (5 requests blocked) |
| Click pattern 2 (77 requests, 40 s, 1.9/s) | 4 started | 3 started (19 requests blocked) |

- The setting is applied: beside one 8 s request on a warm instance, 4 short requests shared that instance with `100`; with `1`, the two that got through went to two new instances. **measured**
- The default is not 1: without the setting, short requests ran beside a slow one too. **measured**
- Vercel starts further containers although a running one has room. **measured**
- Limits: few runs. Vercel's bot check (`403`, "Security Checkpoint") blocked some requests, more on the control than with `100`, so the control had slightly less load. The price was not seen. The test's own use is estimated at under 1.5 GB-h. **measured, assumed**

## Quota calculation

Memory per idle instance: I = 2 GB x 5.5 min / 60 = 0.183 GB-h.

Month = sessions x (2 x (minutes + 5) / 60 + extra instances x I) + (scans x n + deploys x n + bot visits x n) x I

| GB-h per month (quota 360) | One container for everything | Frontend on the CDN | Also one API request at start |
| --- | --- | --- | --- |
| Expected | 868 | 210 | 92 |
| Bad | 2190 | 998 | 433 |

All inputs are **assumed**:

- Expected: 6 users x 1 session a day x 5 min, 40 Guest scans, 47 deploys, 4 bot visits.
- Bad: 3 sessions a day x 10 min, 200 scans, 60 deploys, 30 bot visits.
- Extra instances per session (expected/bad): one container 8/10, CDN 3/6, also one request at start 0.2/1.
- n instances per scan/deploy/bot visit: one container 9/52/41, CDN 2/4/3, one request at start 1/2/1.
- The column "Also one API request at start" is a forecast for behaviour that [ADR-0028](../adr/0028-each-query-states-its-freshness.md) replaced with caching.
- A warm instance takes 3 to 5 parallel requests. If it does not, the result stays close to "Frontend on the CDN".
- At 2 instead of 3 sessions a day the bad case with one request at start is 310.
- Active CPU (quota 4 h), at 5 s per start: about 6 h before, 0.5 h at the end (bad case 2 h).

Quota in other words: 360 GB-h are 180 hours of a single 2 GB instance.

## Rejected alternatives

- **Faster start or Kestrel tuning:** does not change how requests are assigned.
- **Keeping an instance warm:** about 1440 GB-h a month.
- **Vercel Daemons:** a fixed number of instances, but not reachable from outside, and running all the time exceeds the quota.
- **.NET behind a Node.js function:** instances are shared as documented, but nothing caps them, and it is a detour around the single container.
- **Rewriting the backend in Node.js or Python:** a rewrite.
- **Cloud Run, Azure, Koyeb:** need a card (`2026-11-01-free-hosting.md`).
- **Caching the Guest Menu on the CDN, a bot rule, the `nopagereadaloud` opt-out:** save little once the files are off the container; kept in reserve.

**Render is the fallback** for the API, with the frontend and the address staying on Vercel through a rewrite. It is the only option here with a hard cap, if a free service indeed runs a single instance. Against it: 0.1 CPU, 512 MB, sleep after 15 idle minutes, up to about a minute to wake, which is why ADR-0002 rejected it. Sources disagree on whether it wants a card; the November research says no. None of this was checked on Render's own pages. **assumed** Since [ADR-0029](../adr/0029-stay-on-vercel-with-a-dated-exit.md) it is one of two candidates for the API; newer figures are in [2026-12-29-vercel-container-cases-and-alternatives.md](2026-12-29-vercel-container-cases-and-alternatives.md).

## Open

- Whether boot and idle time count against the quota by design: the measurements say they are metered, the pricing page says otherwise. Worth a support ticket with these numbers.
- What `maxConcurrency` costs.
- How many requests a warm instance takes at most.
- Whether a warm instance takes the requests that follow the first answer, or more containers start for them.
- A paused team does not resume by itself. **assumed**

## After the split

First production deploy with the frontend on the CDN, 2026-12-28. **measured**

- The automatic visitor after the deploy started **6 containers**, one for each `/api` request of its two visits (`status`, `auth/me`, `error-reporting`), where the burst before started about 50. All stopped after 5 idle minutes. At I = 0.183 GB-h that is about 1.1 GB-h (**assumed**, not read from the usage page).
- No static path appears in the runtime logs. `/api` runs in `fra1`.
- The CDN names scripts `application/javascript`, where Kestrel says `text/javascript`. It also adds `ETag`, a `Last-Modified` of the response time, and `access-control-allow-origin: *` on the app shell. A request for `/sw.js` with an outdated `ETag` is answered 200 even with a later `If-Modified-Since`.
- The six API requests arrived in parallel, one container each. The next deploy (19:56 UTC, only CI changed) did the same: 6 `Application started` lines within 0.1 s. **measured**
- From then until ADR-0028 the app had one API request answered before it sent the next, at start and on return (ADR-0027); the start still asks `auth/me` first. The end-to-end tests hold the order. Production has no `Sentry__PwaDsn`, and its build tells the app so, so a signed-out visit asks `auth/me` and then `status`, and a Guest Menu only the menu. **measured** (production answers `dsn: null`).
- The automatic visitor after the deploy of that change (21:10 UTC) started **2 containers**, one for the `auth/me` of each of its two visits; the `status` that followed started none. A signed-out visit at least 6 minutes after the last traffic sent `auth/me` (3.3 s, cold), then `status` (0.3 s), and started **1 container**. **measured**
- Vercel's default firewall answered the asset requests of a headless Chrome in a data centre with `403` and `x-vercel-mitigated: challenge`, after some of its visits and not others. No custom rule is configured and no attack was reported; a module script cannot solve a challenge, so such a visit stays blank. `curl` fetched all 63 assets. **measured**; whether a person's browser can meet this is **assumed** unlikely.

### Phone tests

| Test | API requests | Container starts |
| --- | --- | --- |
| 1, about 4 min | 246 | 5: 3 cold at opening, 2 prewarmed later |
| 2, about 100 s, current version | 87 | 5: 1 cold at opening, 4 prewarmed within the next 9 s at 1 to 5 requests per second |

- Every start line had its own timestamp, and Vercel's start types gave the same 5. **measured**
- Test 1 still requested `/api/error-reporting` at opening, so it apparently ran a cached older version of the app. **measured**; the cause is **assumed**.

## Early warning

- `GET /v1/billing/charges` answers `404 costs_not_found` for this team, which the vendor documents as normal for Hobby without billing: <https://vercel.com/docs/platforms/multi-project-platforms/team-per-tenant>. **measured, documented**
- `vercel billing usage` reads Hobby differently: the included amounts from `/v1/billing/pricing`, the used ones from `/v1/usage-metrics/query`, over the last 30 days. CLI 68.1.0 has this, 68.0.0 does not. **measured** in the CLI's code.
- The pipeline's token may read it: the first run of `.github/workflows/usage.yml` reported 36 % of the limit on 2026-12-28, the day 360.4 GB-h had been used. It runs daily and fails from 50 % and 75 % of the included amount, not of the limit, and when it cannot read the usage. **measured**
- The first run that logged both percentages reported 107 % of the included amount and 36 % of the limit. **measured**
- Vercel can raise the limit that pauses a team for a while (`hobbyBlockThresholdModifier` in the CLI's code), which would explain the gap. **assumed**
- Fallback: Vercel's own usage e-mails.

## How to measure again

1. Note the time, then do one thing: a deploy, or a 5 minute session on a phone followed by 10 minutes of silence.
2. Within the hour (Hobby keeps runtime logs that long), count the `Application started` lines of the container and see which request paths they belong to. No static path may appear.
3. The same day, read provisioned memory on the usage page. Hobby shows detailed observability for only a short window, and older data and billing data were refused through the API.
4. Target for a session: at most 2 instances and 0.6 GB-h. For a deploy: at most 1 instance.

## Others with the same problem

No proven fix on the container runtime was found. Comparable cases, Vercel's statements and hosting alternatives: [2026-12-29-vercel-container-cases-and-alternatives.md](2026-12-29-vercel-container-cases-and-alternatives.md).
