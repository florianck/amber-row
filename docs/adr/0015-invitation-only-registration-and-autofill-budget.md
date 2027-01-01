---
status: accepted, Invitation extended by Cabinet Invitations in ADR-0022, total spend amended by a Tasting Budget in ADR-0030 and by a Lookup Budget and smaller Autofill limits in ADR-0031
amends: the open registration of ADR-0004 and the spend bound of ADR-0003
---

# Registration by Invitation only, spend bounded by an Autofill Budget

The repo is public, registration needs no email (ADR-0004), and every Owner gets an Autofill Allowance on the Operator's key (ADR-0003). A script creating accounts could therefore spend without bound. So nobody becomes an Owner without an Invitation from an existing Owner, and all Autofills together are capped by a monthly Autofill Budget. The Budget, not the Invitations, is what bounds the money; Invitations keep strangers from using it up for the Operator's friends.

## Considered options

- **Open registration with only the Autofill Budget** was rejected: a stranger could exhaust the Budget for everyone and fill the free storage.
- **One shared sign-up code** was rejected: a leaked code opens registration to everyone until it is rotated.
- **Accounts approved by the Operator** was rejected: it needs an admin role, and without email nobody learns of the approval.
- **Rate limits on registration and login** were left out: with Invitations and the Budget they protect nothing that costs money.

## Consequences

- An Invitation is single-use, expires after 7 days and is stored only as a hash of a 128-bit random token. An Owner has at most 3 open Invitations, can withdraw them and sees who accepted one. Invitations belong to the `Auth` feature.
- The first Owner registers with a bootstrap code from configuration, which works only while no Owner exists.
- The Autofill Budget is configured as a number of Autofills, sized to about €10 a month. Budget and Allowance are reserved atomically before Claude is called and released when the call fails. The month for both runs in Europe/Berlin.
- When the Budget refuses an Autofill, the Owner sees its own message, distinct from the Allowance's, and adds the Bottle by hand.
- The key lives in its own Claude Console workspace with a spend limit of about €15 a month as a backstop. A call refused by that limit (HTTP 400, `invalid_request_error`) is a failed Autofill and does not count.
