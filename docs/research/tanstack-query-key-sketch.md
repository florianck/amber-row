# TanStack Query key patterns: recommended sketch (researched 2026-11-29)

The code sketch behind the verdict in `tanstack-query-key-patterns.md`.

The generated method names below (`cabinetsBottlesList`, `bottlesDetail`, ...) are placeholders. Use whatever swagger-typescript-api emits for our `operationId`s.

```ts
// src/api/client.ts: the only place the generated classes are instantiated
import { HttpClient } from './generated/http-client'
import { Bottles } from './generated/Bottles'
import { Cabinets } from './generated/Cabinets'
import { Auth } from './generated/Auth'

const http = new HttpClient({ baseUrl: '', baseApiParams: { credentials: 'include' } })
export const api = { bottles: new Bottles(http), cabinets: new Cabinets(http), auth: new Auth(http) } // with --single-http-client
```

```ts
// src/features/bottles/queries.ts
import { queryOptions, mutationOptions, skipToken } from '@tanstack/react-query'
import { api } from '../../api/client'
import type { BottleCreate, BottleUpdate } from '../../api/generated/data-contracts'
import { menuQueries } from '../menu/queries'

export type BottleListFilters = { includeFinished?: boolean; category?: string }

export const bottleQueries = {
  all: () => ['bottles'] as const,
  lists: () => [...bottleQueries.all(), 'list'] as const,
  cabinetLists: (cabinetId: string) => [...bottleQueries.lists(), cabinetId] as const,
  list: (cabinetId: string, filters: BottleListFilters = {}) =>
    queryOptions({
      queryKey: [...bottleQueries.cabinetLists(cabinetId), filters],
      queryFn: ({ signal }) =>
        api.bottles.cabinetsBottlesList(cabinetId, filters, { signal }).then((r) => r.data),
    }),
  details: () => [...bottleQueries.all(), 'detail'] as const,
  detail: (bottleId: string | undefined) =>
    queryOptions({
      queryKey: [...bottleQueries.details(), bottleId],
      queryFn: bottleId
        ? ({ signal }) => api.bottles.bottlesDetail(bottleId, { signal }).then((r) => r.data)
        : skipToken,
    }),
}

export const bottleMutations = {
  create: (cabinetId: string) =>
    mutationOptions({
      mutationKey: ['bottles', 'create', cabinetId],
      mutationFn: (body: BottleCreate) =>
        api.bottles.cabinetsBottlesCreate(cabinetId, body).then((r) => r.data),
      onSuccess: (bottle, _vars, _onMutateResult, { client }) => {
        client.setQueryData(bottleQueries.detail(bottle.id).queryKey, bottle)
        return Promise.all([
          client.invalidateQueries({ queryKey: bottleQueries.cabinetLists(cabinetId) }),
          client.invalidateQueries({ queryKey: menuQueries.detail(cabinetId).queryKey }),
        ])
      },
    }),
  update: () =>
    mutationOptions({
      mutationKey: ['bottles', 'update'],
      mutationFn: ({ id, body }: { id: string; body: BottleUpdate }) =>
        api.bottles.bottlesUpdate(id, body).then((r) => r.data),
      onSuccess: (bottle, _vars, _onMutateResult, { client }) => {
        client.setQueryData(bottleQueries.detail(bottle.id).queryKey, bottle)
        // a move changes two Cabinets: hit all lists and all menus
        return Promise.all([
          client.invalidateQueries({ queryKey: bottleQueries.lists() }),
          client.invalidateQueries({ queryKey: menuQueries.all() }),
        ])
      },
    }),
}

// usage
// const { data } = useQuery(bottleQueries.list(cabinetId, { includeFinished: false }))
// const bottle = useQuery({ ...bottleQueries.detail(id), select: (b) => b.name })
// await queryClient.query(bottleQueries.detail(id))          // route loader / prefetch
// const create = useMutation(bottleMutations.create(cabinetId))
```

```ts
// src/features/menu/queries.ts: Guest-facing, public
export const menuQueries = {
  all: () => ['menus'] as const,
  detail: (cabinetId: string) =>
    queryOptions({
      queryKey: [...menuQueries.all(), cabinetId],
      queryFn: ({ signal }) => api.menus.menusDetail(cabinetId, { signal }).then((r) => r.data),
    }),
}
```

```ts
// src/features/auth/queries.ts: one real query, the rest are plain mutations
export const authQueries = {
  me: () =>
    queryOptions({
      queryKey: ['auth', 'me'],
      queryFn: ({ signal }) => api.auth.meList({ signal }).then((r) => r.data), // 401 → treat as signed out (map in one place)
      staleTime: 5 * 60_000,
      retry: false,
    }),
}

export const authMutations = {
  login: () =>
    mutationOptions({
      mutationKey: ['auth', 'login'],
      mutationFn: (body: LoginRequest) => api.auth.loginCreate(body).then((r) => r.data),
      onSuccess: (_d, _v, _r, { client }) => {
        // drop queries left from a previous Owner; removeQueries, not clear(),
        // because clear() also empties the mutation cache this mutation lives in
        client.removeQueries()
        return client.invalidateQueries({ queryKey: authQueries.me().queryKey })
      },
    }),
  register: () =>
    mutationOptions({
      mutationKey: ['auth', 'register'],
      mutationFn: (body: RegisterRequest) => api.auth.registerCreate(body).then((r) => r.data),
      // the response holds the one-time recovery code: read it from mutation.data, never cache it
      onSuccess: (_d, _v, _r, { client }) => client.invalidateQueries({ queryKey: authQueries.me().queryKey }),
    }),
  logout: () =>
    mutationOptions({
      mutationKey: ['auth', 'logout'],
      mutationFn: () => api.auth.logoutCreate(),
      onSettled: (_d, _e, _v, _r, { client }) => client.clear(),
    }),
  resetPassword: () =>
    mutationOptions({
      mutationKey: ['auth', 'reset-password'],
      mutationFn: (body: RecoveryResetRequest) => api.auth.recoveryResetCreate(body),
    }),
}
```

Two design notes on this sketch:
- The detail and list entries stay non-configurable, per "Creating Query Abstractions". Callers spread and override, rather than passing an options parameter.
- Thin hooks (`useBottle(id)`) are optional sugar on top. They are not the abstraction.

