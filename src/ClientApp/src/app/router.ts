import { createRouter } from "@tanstack/react-router";
import { reportCaughtError } from "../features/errorReporting/errorReporting";
import { queryClient } from "./queryClient";
import { routeTree } from "./routeTree.gen";

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreloadStaleTime: 0,
  defaultOnCatch: reportCaughtError,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
