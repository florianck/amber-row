---
status: accepted, open registration amended by ADR-0015
---

# Username and password now, Google sign-in later

v1 signs Owners in with username and password via ASP.NET Core Identity. There is no email verification, and a one-time recovery code shown at registration lets an Owner reset their password. We chose this deliberately to keep the prototype simple. Google sign-in needs a Google Cloud OAuth client, and email-based password reset needs a sending domain we don't have (free providers such as Resend send to arbitrary recipients only from a verified domain).

## Consequences

- Google sign-in is meant to **replace** username/password later, not sit beside it. Owners are therefore identified by an internal id, never by their username. Login methods attach to that identity (Identity's external-login model), so the switch is: existing Owners link their Google account, then password login is removed. No schema change to Cabinets or Bottles.
