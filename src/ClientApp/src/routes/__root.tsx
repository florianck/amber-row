import type { QueryClient } from "@tanstack/react-query";
import { Outlet, createRootRouteWithContext, useLocation, useRouterState } from "@tanstack/react-router";
import { NavigationProgress } from "../components/navigation-progress";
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
  const loading = useRouterState({ select: (state) => state.status === "pending" });
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md">
      <NavigationProgress pending={loading} />
      <NewVersionPrompt />
      {onTheGuestMenu ? null : <OfflineBanner />}
      <Outlet />
    </main>
  );
}
