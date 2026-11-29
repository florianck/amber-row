# TanStack Router, not React Router

The frontend routes with TanStack Router v1 using file-based routes and `autoCodeSplitting`, without TanStack Start, since there is no Node server. The owner has always used React Router, so the reasons are recorded here:

- In a software factory, a wrong link, path param or search param should fail `tsgo`, not the running app. React Router never types search params, and it types links only in framework mode.
- Its loaders use `queryClient.query(...)` exactly as ADR-0006 describes.
- React Router's framework mode needs a default export per route, which the lint rules forbid.
- React Router now ships a major version every year. TanStack Router has been on v1 since December 2023.

The research behind this is `docs/research/react-router-choice.md`.

## Consequences

- A route file holds the URL contract and the loader, and renders one feature page with plain props. It exports nothing but `Route`, because an exported `component` silently disables code splitting.
- `routeTree.gen.ts` is generated with `routeTreeFileHeader: []`, so it carries no suppression comments. It is committed and drift-checked like the API client.
- The Guest Menu route `menu.$cabinetId` is public and gets its own chunk, so the QR code opens fast.
