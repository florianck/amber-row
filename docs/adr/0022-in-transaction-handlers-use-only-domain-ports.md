---
status: proposed
amends: the handler consequence of ADR-0008
---

# In-transaction handlers use only Domain ports

ADR-0008 lets a handler run before the commit only while it does database work in the same transaction. The architecture test enforced that with a list of three external ports (`ILabelReader`, `IPhotoStore`, `IPrintedMenuRenderer`) plus `System.Net`, so the next out-of-process port, such as a mail sender once Google sign-in or email arrives, would have passed it unnoticed and turned a reaction into a dual write. ADR-0009 already puts the shape we need into the layers: repository ports live in Domain and only touch the database, while every port that leaves the process lives in Application. So an in-transaction handler may depend, within Amber Row, only on Domain types and on `IInTransactionHandler<T>`, never on `IUnitOfWork` (the use case saves once, after every handler ran), and on nothing under `System.Net` or `System.IO`.

## Considered options

- **Keep the list of external ports** was rejected: every new adapter must remember to extend it, and an agent adding a port has no reason to.
- **Mark external ports with an attribute** was rejected: it is the same list, spread over the code.

## Consequences

- A handler that needs an Application port is the trigger for the outbox in ADR-0008, not for loosening this rule.
- The rule cannot see what a Domain port does inside. `IAllowanceAndBudgetRepository.Change` commits in a `DbContext` of its own (ADR-0009), so a handler calling it would commit outside the use case's transaction. Only `RemoveEveryAllowanceOf` is meant for handlers.
