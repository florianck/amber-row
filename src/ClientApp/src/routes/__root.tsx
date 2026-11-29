import type { QueryClient } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext } from "@tanstack/react-router";

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Shell,
});

function Shell() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md">
      <Outlet />
    </main>
  );
}
