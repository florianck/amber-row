import type { QueryClient } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext } from "@tanstack/react-router";

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Shell,
});

function Shell() {
  return (
    <>
      <header>
        <h1>Amber Row</h1>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}
