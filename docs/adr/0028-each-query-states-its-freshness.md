---
status: accepted
amends: one decision of ADR-0027 (one API request first), registration and the Cabinet detail in ADR-0006, the removal of the persisted cache in ADR-0018
---

# Each query states how long it is fresh, and a deliberate tap asks again

Online data was stale at once, and every guard, loader and preload asked again. Four minutes of use by one person sent 246 API requests. The owner asked for data that shows at once and is refreshed when someone deliberately opens something, by means that suit an ordinary, permanently running container.

## Decisions

- **Every query states its `staleTime`**, chosen by who changes the data and how soon others need to see it. Offline everything is fresh; data restored from the device is stale but shown.
- **A tap that opens something refreshes the one query its screen is about**, behind the cached data, unless it was answered in the last 5 seconds. Preloads, guards, re-mounts and the way back follow the `staleTime`. The control that is tapped asks, because a loader cannot tell a tap from the back button.
- **An own change is never shown old.** A mutation cancels running refreshes, writes its response and marks what else it touched. Marked data is awaited.
- **The edit form opens only on a Bottle answered in the last 5 seconds**, because saving sends every field and the last write wins (ADR-0022).
- **`me` decides about the session.** It is trusted for 5 minutes. A 401 on any request asks it again, and when it names nobody or someone else, memory and device are cleared.
- **A 404 for data on screen removes it** and reloads the route.
- **A Cabinet is read from the list of Cabinets**; the app does not request a single one.
- **On return to the app only the queries that opt in are refreshed**, if stale: those that others change and the screen is about. This replaces ADR-0027's "one API request before the next": no request of the frontend waits because of the host.

## Considered options

- **One `staleTime` for everything** was rejected: a Bottle and the signed-in Owner age differently.
- **Invalidating on a tap** was rejected: invalidated data is awaited, so the tap would wait.
- **Server push, polling, ETags and a batch endpoint** were rejected for a handful of people.

## Consequences

- A forgotten invalidation is now visible for up to the `staleTime`. Tests cover what every mutation marks.
- Another Member's change appears on the next tap, on return, or after at most a minute on the way back, and for Cabinet names after five minutes. A screen left untouched does not change.
- The number of requests falls; how many containers a host starts for the remaining ones is not decided here.
