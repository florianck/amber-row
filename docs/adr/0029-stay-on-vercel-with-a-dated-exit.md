---
status: accepted
amends: the fallback host in ADR-0027
---

# The app stays on Vercel, with a dated trigger for moving the API

One person clicking through the app started 5 containers, and by our measurements Vercel meters their idle time as well (measurements: [`docs/research/2026-12-28-vercel-container-memory-quota.md`](../research/2026-12-28-vercel-container-memory-quota.md)). Hobby offers no setting that caps the instances. The owner decided on 2026-12-29 to stay anyway: the app has 5 to 6 users, and Vercel may improve the container runtime, which is in beta, before there are more. No fix has been announced, so the decision does not depend on one.

## Decisions

- Frontend and API stay on Vercel's Hobby plan. The API requests are reduced by caching in the frontend, which helps on any host.
- The budget is the included 360 GB-h in 30 days, 12 GB-h a day. The target is at most 2 containers and 0.6 GB-h for a short session, which allows about 20 sessions a day. It is a target until a test in production confirms it.
- The daily usage check stays and fails from 50 % of the included amount.
- The trend is reviewed around 2027-01-15. The temporarily raised limit ends on 2027-01-27, and by then the use must be below 100 % of the included amount.
- If the review shows that this will not be reached, only the API moves to another host; the frontend stays on Vercel's CDN. The candidates are Cloud Run limited to one instance and Render. The host is chosen then, with the prices of that day.
- Nothing is built for the move in advance, and nothing in the application is built for Vercel's container runtime alone.

## Consequences

- Until the old use has left the 30-day window, the usage check fails every day. That is expected and no reason to weaken it.
- Six users with three short sessions a day each would use about 11 of the 12 GB-h. More users or longer sessions call for a new review, whatever the date.
- Exceeding the limit pauses the app, as it did in December 2026.

## Considered options

- **Moving the API now:** more certain, but work and a second host before the caching has been measured.
- **Vercel Pro:** costs money every month and does not stop the extra containers.
- **`maxConcurrency`:** tested on 2026-12-29 and rejected. It is only an upper limit per instance: with 100, a cold burst of 20 requests still started 20 containers, and a click pattern started as many as without it. It is also a beta without a published price.
