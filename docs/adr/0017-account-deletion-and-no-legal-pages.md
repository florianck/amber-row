---
status: accepted, account deletion amended by ADR-0022
---

# Owners can delete their account; v1 has no Impressum or privacy page

Amber Row is a private hobby app: the Operator runs it for themselves and a few friends, registration is by Invitation only (ADR-0015), and it is neither advertised nor paid for. The German imprint duty (§ 5 DDG) applies to business-like digital services, not to offers for a personally known circle, so v1 ships without an Impressum and without a Datenschutzerklärung. The owner decided this on 2026-11-29 knowing it is a judgement, not legal advice.

What v1 still owes its Owners costs little: deleting an account removes everything about it.

## Decisions

- An Owner deletes their account on `/account` after typing their username. Deletion is immediate and final, with no grace period and no export.
- It removes the Owner, their login, their Cabinets, Bottles and Bottle texts, their open Invitations and their Autofill usage records. Their photos become unreferenced and the daily sweep (ADR-0013) removes them.
- It runs as one transaction: `Auth` deletes the Owner and raises `OwnerDeleted`; `Cabinets` and `Bottles` remove their data in in-transaction handlers (ADR-0008).
- An Invitation the deleted Owner accepted, or one they sent that someone accepted, keeps no link: the other Owner sees "Gelöschtes Konto".
- Usage already counted against the Autofill Budget stays counted for the month; the money is spent.
- If the last Owner deletes their account, the bootstrap code works again, because it works whenever no Owner exists (ADR-0015).
- The PWA's persisted cache is cleared on deletion, as on logout (ADR-0018).
- Search engines are kept out: every response carries `X-Robots-Tag: noindex`, and `robots.txt` disallows everything.

## Considered options

- **An Impressum and a privacy page** were rejected for v1: they would publish the Operator's home address on a site meant for friends. They come back the day Amber Row is opened to strangers, advertised, or earns money, together with its processors (Vercel, Neon, Anthropic, Sentry) and the US transfers.
- **A data export** was rejected: there is nothing an Owner could import elsewhere, and the Printed Menu already gives them their Bottles on paper.
- **Soft delete with a grace period** was rejected: it needs a scheduler and keeps data the Owner asked to remove.

## Consequences

- Opening registration to strangers, adding ads or donations, or buying a domain for promotion reopens this ADR before it ships.
