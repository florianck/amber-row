---
status: accepted
amends: the account deletion of ADR-0017, ownership as authorization and single resources under their own id in ADR-0005, the bulk-delete consequence of ADR-0008, the cross-feature reads of ADR-0009, and the Invitation of ADR-0015
---

# Cabinets are shared by Members with equal rights

A whisky club, a shared flat or a couple keeps one physical bar together, but a Cabinet belonged to exactly one Owner, so only one of them could maintain it. A Cabinet is now shared by one or more **Members**, and anyone joins by a **Cabinet Invitation**. The owner and the chief of staff decided this on 2026-12-07 (spec #130). It supersedes the requirements line "each account sees and edits only its own cabinets (decided 2026-11-29)" and user story 22 of the v1 spec (#32).

## Decisions

- **Equal rights, no roles.** Every Member adds, edits, moves, Finishes and deletes Bottles, renames the Cabinet, shows and prints the Menu, invites, removes a Member and deletes the Cabinet. Who may touch a Bottle follows from the Members of its Cabinet; a Bottle has no Owner.
- **The `Cabinet` aggregate holds its Members.** It always has at least one: creating a Cabinet makes the creator its sole Member. Only a Member adds a Member, ends a membership or deletes the Cabinet. Adding an Owner who is already a Member changes nothing. Ending a membership raises `MembershipEnded`.
- **Leaving and removing are one operation**, `DELETE /api/cabinets/{id}/members/{ownerId}`. Any Member may leave or remove another. The last Member cannot (`cabinets.last-member`, 409): leaving means deleting the Cabinet, with the existing typed-name confirmation, which the API therefore cannot let a client skip. Deleting a shared Cabinet outright is allowed to any Member; its confirmation names the other Members. With equal rights a Member could remove everyone and delete anyway, so forbidding it would protect nothing.
- **A Cabinet Invitation is one kind of Invitation**, an `Invitation` in `Auth` that carries a `CabinetId`. It shares the 7-day lifetime, single use, the hashed 128-bit token, withdrawal and the sender's limit of 3 open Invitations. Any Member creates one with `POST /api/auth/invitations?cabinetId=…`. An existing Owner accepts it with `POST /api/auth/invitations/acceptance`; an Owner who is already a Member gets the Cabinet without using the link up. Someone without an account registers through it, which satisfies ADR-0015's invitation-only rule. Anyone holding the link looks it up anonymously with `POST /api/auth/invitations/lookup`, the token in the body, never in a URL.
- **Features meet through events, in the transaction (ADR-0008).** Accepting raises `InvitationAccepted`, and `Cabinets` adds the accepter as a Member. `Auth` withdraws a Member's open Cabinet Invitations for a Cabinet on `MembershipEnded`, and all of a Cabinet's on `CabinetDeleted`.
- **Account deletion keeps shared Cabinets.** `Cabinets` handles `OwnerDeleted`: it ends the deleted Owner's memberships and deletes, raising `CabinetDeleted`, every Cabinet left without Members. `Bottles` removes those Cabinets' Bottles through its `CabinetDeleted` handler and no longer reacts to `OwnerDeleted`, because removing by Owner would empty a shared Cabinet of the Bottles the deleted Owner added.
- **The Autofill Allowance stays per Owner** who runs the Autofill, whichever Cabinet the Bottle goes into, so sharing a Cabinet does not use up a friend's Allowance.
- **Members see each other's usernames** in the Cabinet's settings. Guests see nothing about Members: the Menu, its URL and the QR code on the Cover Page stay the same when Members change (ADR-0005, ADR-0014).
- **Last write wins.** The codebase has no optimistic concurrency, and two Members editing one Bottle at once is rare among a few friends. Membership changes are the exception: they lock the Cabinet's row (`FOR UPDATE`), so concurrent leaves, removals and account deletions cannot leave a Cabinet without Members. An account deletion locks all the Owner's Cabinets in id order, so two at once wait for each other instead of deadlocking, and deletes the Owner's row only after the reactions to `OwnerDeleted` are saved. Accepting locks the presented Invitation's row, so two concurrent acceptances cannot both use it.
- **Migration.** One migration creates `cabinet_members` (Cabinet id and Owner id, unique pair, both keys cascading), makes each Cabinet's `owner_id` its sole Member, drops `owner_id` from `cabinets` and `bottles`, and adds the optional `cabinet_id` to `invitations`, set to null when its Cabinet is deleted: `Auth` has withdrawn the open ones by then, and used ones keep their row for the sender's list. Rolling back gives each Cabinet the Member whose id sorts first as its Owner. No data is lost: a Bottle's Owner was always its Cabinet's Owner. Unlike ADR-0021's expand/contract, the columns are dropped in the same release, so the old version fails requests that touch Cabinets for the moment between the migration and the promote. No write is lost, and the spec asked for one migration. The owner accepted this on 2026-12-08: a short error window during the deploy is acceptable at about 10 accounts.

## Considered options

- **A separate limit per Cabinet** for Cabinet Invitations was rejected: Cabinets are free to create, so open registration links would be unbounded and undo ADR-0015's protection.
- **Replacing the Invitation** by the Cabinet Invitation was rejected: a plain Invitation still lets a friend become an Owner without sharing a Cabinet.
- **A reusable link per Cabinet** was rejected: a forwarded link would keep working for anyone.
- **Roles** (admin, read-only), an activity feed, "added by" on Bottles and notifications are out of scope.

## Consequences

- **ADR-0005:** membership, not ownership, is authorization. A membership has no id of its own, so it is addressed by its Cabinet and Owner, `/api/cabinets/{id}/members/{ownerId}`, an exception to "single resources live under their own id".
- **ADR-0008:** the bulk delete of Bottles covers deleted Cabinets only. An in-transaction handler may raise further events, as `Cabinets` does with `CabinetDeleted` when it handles `OwnerDeleted`.
- **ADR-0009:** `Bottles` and `Menus` read whether an Owner is a Member of a Cabinet instead of who owns it. `Auth` reads the same fact before sending or accepting a Cabinet Invitation, and reads a Cabinet's name for the lookup and the Invitation list. `Cabinets` reads its Members' usernames from the Owner accounts.
- **ADR-0015:** extended, not overturned. An Invitation can carry a Cabinet and can be accepted by an existing Owner.
- **ADR-0017:** account deletion ends memberships and deletes only the Cabinets left without Members, with their Bottles.
- An offline Member's persisted cache (ADR-0018) can show a Cabinet they were removed from until it reconnects; it is read-only and their own device.
