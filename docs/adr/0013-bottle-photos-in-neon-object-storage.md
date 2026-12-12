---
status: accepted, replacing a photo and the referenced keys amended by ADR-0023
supersedes: the photo storage in ADR-0002
---

# Bottle photos live in Neon Object Storage

ADR-0002 put Bottle photos into Postgres only because every free object store needed a card. Neon's Free plan now includes Object Storage (5 GB per project, no card, S3-compatible), next to only 1 GB for Postgres. So photos move into one Neon bucket, behind the same storage port. The bucket is `public_read` and every photo gets a random, never-reused key, so browsers, the PWA and Guests load photos straight from the bucket without the container in the request path.

## Considered options

- **Postgres `bytea`** was rejected. Photos would take a large share of the 1 GB, and every photo view would cost a Vercel invocation plus Active CPU and memory, and would wake the container.
- **Private bucket with presigned GET URLs** was rejected. URLs expire after at most 7 days, which defeats caching, and the photos are meant to be shown anyway: the Menu is public behind a random URL (ADR-0005).

## Consequences

- The Neon project runs in AWS Europe (Frankfurt). If Object Storage is not offered for it, this ADR is reopened instead of moving the project to the US.
- The adapter uses the AWS SDK for .NET with path-style addressing, in Infrastructure only. Domain and Application know a photo key, never a URL or a bucket.
- A key is immutable: replacing a photo writes a new key, so responses carry `Cache-Control: public, max-age=31536000, immutable`. This keeps the 5 GB monthly transfer, which Postgres and Object Storage share, in budget.
- Photo deletion is not an in-transaction domain event handler, because it is an external call (ADR-0008). Instead, a daily cron deletes objects that no Bottle references and that are older than a day. The same sweep removes uploads whose Bottle was never saved. It touches only objects named like a photo key, so anything else put into the bucket stays.
- Adding a Bottle with a photo, or replacing its photo, takes only a key that is in the bucket and, for a replacement, not the Bottle's current one. A form held past the sweep therefore fails with `photos.not-found` instead of saving a dead key.
- Buckets branch copy-on-write with the database, so a per-PR Neon branch sees the photos its rows reference.
