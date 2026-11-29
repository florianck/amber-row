---
status: accepted
---

# Operations: encrypted daily dumps, Sentry for errors, production plus per-PR previews

Neon Free restores only the last 6 hours, Vercel Hobby keeps runtime logs for about an hour, and the repo is public. So v1 cannot rely on the platforms alone for backups or for learning about errors, and anything the pipeline stores must be safe to read for any signed-in GitHub user.

## Decisions

- **Backups:** a scheduled GitHub Actions workflow runs `pg_dump --format=custom` against the direct endpoint every night and encrypts the dump with `age` to the Operator's public key before it touches disk outside the runner. The encrypted dump is uploaded as an artifact with 30 days' retention. The private key exists only offline with the Operator. Photos are not backed up: they are in Object Storage (ADR-0013), re-uploadable, and losing one costs a photo, not data.
- **Restore** is a documented `age -d | pg_restore` into a fresh Neon branch, rehearsed once in the walking skeleton.
- **Logging:** the container writes structured JSON to stdout via the console logger. Vercel's runtime logs are only for live debugging. Request bodies, photos, recovery codes, Invitation tokens and passwords are never logged.
- **Errors:** unhandled exceptions in the backend and the PWA go to Sentry's free Developer plan in the EU (Germany) data region, with e-mail alerts to the Operator on a new issue. PII sending is off. Failed scheduled workflows (backup, sweep) alert through GitHub's own failure e-mails.
- **Environments:** `production` (from `main`) and one **preview per PR**. A preview gets its own Neon branch from production, which is created by the PR workflow and deleted when the PR closes. Its bucket branches with it (ADR-0013). Previews have their own `PublicBaseUrl` and an Autofill Budget of 10.
- **Secrets:** deploy credentials (`VERCEL_TOKEN`, `NEON_API_KEY`) are GitHub environment secrets. The `production` environment only accepts `main`. Runtime secrets (connection strings, Claude key, Object Storage keys, bootstrap code, Sentry DSN) are Vercel environment variables, scoped Production or Preview. Only the Operator has access to either.

## Considered options

- **Neon's restore window only** was rejected: 6 hours does not cover a bug noticed the next day.
- **Unencrypted artifacts or a dump in the photo bucket** were rejected: both are readable by strangers (public repo, `public_read` bucket).
- **A log drain to a free log service** was left out: Sentry covers what the Operator must learn about, and nothing else needs history.
- **Production only** was rejected: the owner reviews UI changes on a phone before merging.

## Consequences

- Sentry adds a processor outside Vercel, Neon and Anthropic. That Sentry's Developer plan needs no card is verified in the walking skeleton; if it does, this ADR is reopened before any error reporting is built.
- Neon Free has 10 branches, so at most about eight PRs can have a preview at once.
