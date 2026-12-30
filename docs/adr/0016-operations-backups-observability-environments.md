---
status: accepted
---

# Operations: encrypted daily dumps, Sentry for errors, production plus per-PR previews

Neon Free restores only the last 6 hours, Vercel Hobby keeps runtime logs for about an hour, and the repo is public. So v1 cannot rely on the platforms alone for backups or for learning about errors, and anything the pipeline stores must be safe to read for any signed-in GitHub user.

## Decisions

- **Backups:** a scheduled GitHub Actions workflow runs `pg_dump --format=custom` against the direct endpoint every night and encrypts the dump with `age` to the Operator's public key before it touches disk outside the runner. The encrypted dump is uploaded as an artifact with 30 days' retention. The private key exists only offline with the Operator. Photos are not backed up: they are in Object Storage (ADR-0013), re-uploadable, and losing one costs a photo, not data.
- **Restore** is a documented `age -d | pg_restore` into a fresh Neon branch, rehearsed once in the walking skeleton.
- **Logging:** the container writes structured JSON to stdout via the console logger. Vercel's runtime logs are only for live debugging. Request bodies, photos, recovery codes, Invitation tokens and passwords are never logged.
- **Errors:** unhandled exceptions in the backend and the PWA go to Sentry's free Developer plan in the EU (Germany) data region, with e-mail alerts to the Operator on a new issue. PII sending is off. The backend and the PWA are separate Sentry projects with their own DSNs (`Sentry__Dsn`, `Sentry__PwaDsn`); the app hands the PWA only the PWA's DSN. Failed scheduled workflows (backup, sweep) alert through GitHub's own failure e-mails.
- **Environments:** `production` (from `main`) and one **preview per PR**. A preview gets its own Neon branch from production, which is created by the PR workflow and deleted when the PR closes. Its bucket branches with it (ADR-0013). Vercel deployments count against the storage quota until deleted, so a preview deploy deletes the pull request's older ones and closing a pull request deletes every preview without an open pull request. Previews have their own `PublicBaseUrl` and an Autofill Budget of 10.
- **Secrets:** deploy credentials (`VERCEL_TOKEN`, `NEON_API_KEY`) are GitHub environment secrets. The `production` environment only accepts `main`. Runtime secrets (connection strings, Claude key, Object Storage keys, bootstrap code, Sentry DSN) are Vercel environment variables, scoped Production or Preview. Only the Operator has access to either. No secret is ever a command-line argument (other processes can read those); secrets travel on stdin or in the environment, and a secret the deploy tooling derives is masked in the job log.
- **Preview credentials:** the `preview` environment accepts every branch, so a pull request's code must never run where its secrets are.
  - The preview workflow builds the pull request's migration bundle in a job with no environment and no secret. The job with the secrets checks out the deploy tooling from the base branch and the pull request only into a subdirectory, which it uploads to Vercel to be built there.
  - The pull request's migration bundle runs in a container that gets nothing but `PGPASSWORD`: a process on the runner could read the job's environment through `/proc`, and the runner user has passwordless `sudo`.
  - A Neon branch inherits its parent's roles with their passwords. Every preview deploy therefore resets the role's password on the preview's branch before it builds a connection string, so production's database password never reaches a preview.
  - The preview `NEON_API_KEY` is a Neon organization key scoped to the project: it cannot reach other projects or delete this one. Vercel has no project-scoped tokens on Hobby, so the preview `VERCEL_TOKEN` can do what the Operator's account can; it expires after 90 days and only the base branch's tooling holds it. `GH_TOKEN` is the job's own token with `contents: read` and `pull-requests: write`.
  - Vercel Authentication is off for the project, so previews open on a phone without a Vercel login. Previews hold a copy of production's data, Owner accounts included, behind the app's own sign-in, as production does.

## Considered options

- **Neon's restore window only** was rejected: 6 hours does not cover a bug noticed the next day.
- **Unencrypted artifacts or a dump in the photo bucket** were rejected: both are readable by strangers (public repo, `public_read` bucket).
- **A log drain to a free log service** was left out: Sentry covers what the Operator must learn about, and nothing else needs history.
- **Production only** was rejected: the owner reviews UI changes on a phone before merging.

## Consequences

- Sentry adds a processor outside Vercel, Neon and Anthropic. That Sentry's Developer plan needs no card is verified in the walking skeleton; if it does, this ADR is reopened before any error reporting is built.
- Neon Free has 10 branches, so at most about eight PRs can have a preview at once.
- A pull request that changes `tools/deploy` is previewed by `main`'s tooling; its own changes take effect after merge.
- A `pull_request` run uses the pull request's own `preview.yml`, so whoever can push a branch can still reach the preview secrets through a workflow change. Only collaborators can push branches; the split above keeps the secrets away from application code, dependencies and build scripts, which get less scrutiny than a workflow change.
- Resetting the password drops the connections of the pull request's previous preview deployment, which the new one replaces anyway.
