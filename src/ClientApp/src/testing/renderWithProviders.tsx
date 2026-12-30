import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  type AnyRoute,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { type ReactNode, Suspense } from "react";
import { I18nextProvider } from "react-i18next";
import { i18n } from "../app/i18n";
import { createTestQueryClient } from "./createTestQueryClient";

interface RenderOptions {
  queryClient?: QueryClient;
  path?: string;
}

export function renderRoutes(
  routeTree: AnyRoute,
  { queryClient = createTestQueryClient(), path = "/" }: RenderOptions = {},
) {
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
  render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </I18nextProvider>,
  );
  return { queryClient, router, person: userEvent.setup() };
}

export function renderWithProviders(ui: ReactNode, options?: RenderOptions) {
  return renderRoutes(createRootRoute({ component: () => <Suspense>{ui}</Suspense> }), options);
}
