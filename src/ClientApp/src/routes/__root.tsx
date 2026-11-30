import type { QueryClient } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, useLocation } from "@tanstack/react-router";
import { NewVersionPrompt } from "../features/newVersion/NewVersionPrompt";
import { OfflineBanner } from "../features/offline/OfflineBanner";

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: Shell,
});

function Shell() {
  const onTheGuestMenu = useLocation({ select: (location) => location.pathname.startsWith("/menu/") });
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md">
      <NewVersionPrompt />
      {onTheGuestMenu ? null : <OfflineBanner />}
      <Outlet />
    </main>
  );
}
