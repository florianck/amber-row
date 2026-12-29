---
status: accepted, persisted root keys extended by `tastings` in ADR-0030
---

# The PWA works read-only offline from a persisted Query cache

Owners open Amber Row at the bar, sometimes in a cellar with poor reception. They need to look at their Bottles there, not edit them. Guests scan a QR code in the Owner's home and are online by definition.

## Decisions

- The service worker is generated with `vite-plugin-pwa` (Workbox). It precaches the app shell and the static fonts and icons. It caches Bottle photos at runtime **cache-first** with an expiry of 300 entries, which is safe because photo keys are immutable (ADR-0013). It never caches `/api/*`. The photo bucket allows `GET` from the app's origins with CORS, and every Bottle photo is loaded with `crossorigin="anonymous"`, so the cache holds only real `200` responses. An opaque response would hide its status, so a failed photo could be cached for good under its immutable key. The setup wizard sets that CORS rule on the production bucket; compose sets it on the local one.
- Server data is persisted by TanStack Query's `PersistQueryClientProvider` into IndexedDB. Only the `cabinets` and `bottles` root keys are dehydrated; `auth`, `menus` and every mutation are not. The persisted cache lives at most 7 days, and its `buster` is the build version.
- Offline, the Owner reads Cabinets and Bottles and sees a banner "Offline – Stand vom {date}". Every action that writes is disabled with "Nur mit Verbindung möglich". Mutations are never queued.
- The Guest Menu has no offline mode.
- A new version waits until the Owner confirms a toast "Neue Version verfügbar · Neu laden" (`registerType: 'prompt'`). A silent `skipWaiting` could reload a Bottle form being filled in.
- The persisted cache is removed on logout, account deletion, and when another Owner signs in (ADR-0006).
- "Installable" means a manifest (`lang: de`, `display: standalone`, `background_color` and `theme_color` both the dark page background so the system bars blend into the app, 192/512 and maskable icons, `apple-touch-icon`) and a passing Lighthouse installability check. There is no custom install button.

## Considered options

- **Caching API responses in the service worker** was rejected: two caches of the same data go stale differently, and the Query cache already knows what is per Owner.
- **Offline writes with a mutation queue** were rejected: conflicts between devices, and photos and Autofill need the network anyway.

## Consequences

- The recovery code is never persisted: it comes from a mutation, and mutations are not dehydrated.
