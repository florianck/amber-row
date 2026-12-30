import { onlineManager } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { reportCaughtError } from "../features/errorReporting/errorReporting";
import { NotLoadedOffline } from "../features/offline/NotLoadedOffline";
import { watchHeldData } from "./heldData";
import { queryClient } from "./queryClient";
import { routeTree } from "./routeTree.gen";

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
  scrollRestoration: ({ location }) => !location.pathname.endsWith("/guide"),
  defaultErrorComponent: NotLoadedOffline,
  defaultOnCatch: (error) => {
    if (onlineManager.isOnline()) {
      reportCaughtError(error);
    }
  },
});

watchHeldData(queryClient, () => void router.invalidate());

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
