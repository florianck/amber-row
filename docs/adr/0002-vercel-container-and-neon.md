---
status: accepted, photo storage superseded by ADR-0013, host move amended by ADR-0014, deploy pipeline in ADR-0021, frontend moved out of the container on Vercel by ADR-0027
---

# Host on Vercel's container runtime with Neon Postgres

Hosting must be free with no credit card on file anywhere, which rules out Cloud Run, Azure, Koyeb and Cloudflare R2 (see `docs/research/2026-11-01-free-hosting.md`). We run the single ASP.NET Core container (API + PWA) on Vercel's container runtime (Hobby plan) and the database on Neon's free plan. Render was the alternative but sleeps after 15 idle minutes with a 30–60 s cold start, which spoils a Guest scanning the QR code. Bottle photos are stored downscaled in Postgres behind a storage port, because the free object stores need a card.

## Consequences

- The container must stay a plain, host-agnostic Dockerfile that binds to `PORT`, so moving to another host is a pipeline change, not a code change.
- Vercel's container runtime is in beta and Hobby is non-commercial; Amber Row is a private hobby app.
