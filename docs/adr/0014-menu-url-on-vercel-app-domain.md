---
status: accepted
amends: the host-move consequence of ADR-0002
---

# The Menu URL lives on the project's vercel.app domain

The QR code on the Cover Page points to `https://amber-row.vercel.app/menu/{cabinetId}`, or whatever `*.vercel.app` name Vercel assigns when the project is created. v1 buys no domain. Amber Row stays on Vercel, and if it ever moves, the printed QR codes stop working and every Cover Page is printed again. We accept that, because a host move is unlikely and a Cover Page is one sheet per Cabinet.

## Considered options

- **An own domain** (a `.de` is about €5 a year, payable by PayPal or SEPA without a card) was postponed, not rejected. It would make the printed codes survive a host move. It comes only if Amber Row outgrows a hobby app, and then the Cover Pages are printed once more.
- **Free persistent-URL and subdomain services** (w3id.org, eu.org, is-a.dev) were rejected. They are volunteer-run, built for other purposes, or no longer reliably accept new names.

## Consequences

- ADR-0002's "moving to another host is a pipeline change, not a code change" no longer covers printed QR codes: a host move also means printing the Cover Pages again.
- The Vercel project is never renamed or deleted. A deleted project's `*.vercel.app` name returns to a public pool, and a stranger who claims it receives every printed QR code. On a move, the old project stays as a redirect-only project until every Cover Page has been printed again.
- The host is configuration (`PublicBaseUrl`, one per environment), never read from the request and never stored per Cabinet. Domain and Application know the Cabinet id only. Infrastructure builds the absolute Menu URL. A request's host would be a short-lived preview URL on preview deployments.
