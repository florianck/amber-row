---
status: accepted, the last shown Dram in `localStorage` added by ADR-0030
---

# No useState, useReducer or useEffect; client state lives in reducer stores

React's local state and effect hooks can be used in many ways, and most of them are bad. Agents reproduce the bad ones. So the frontend bans `useState`, `useReducer` and `useEffect`, and gives each kind of state exactly one place. Only a vendored shadcn file that needs them may be exempted, by its file name in `.oxlintrc.json`; hand-written code in `components/` is not exempt.

| State | Place |
| --- | --- |
| Server data | TanStack Query `queryOptions` (ADR-0006) |
| Selection, filters, tabs, the open detail | URL: typed router params and validated search params |
| Forms | TanStack Form |
| A dialog, popover or toggle open or closed | Base UI uncontrolled, or the URL when it should be linkable |
| A client flow, such as Autofill reading a photo | a reducer store in the owning feature |

A reducer store is made only by `createReducerStore(reducer, initial)` from `src/state/`, the one place allowed to call Zustand's `create`.

- Its state is a discriminated union, so impossible states cannot be expressed.
- Its reducer is a pure, exhaustively switched root file of the feature, so it is tested directly as a function.
- Every store is reset after each test and when its owning route is left.
- A subscription to a browser API, such as online status, goes through `useSyncExternalStore`. A resource tied to an element, such as the camera stream of a `<video>`, is opened in a ref callback that returns its cleanup.

The model is Lauren Tan's practice of banning React hooks that agents misuse, and turning repeated mistakes into checks.
