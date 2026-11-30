import { useIsRestoring } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { RouterProvider } from "@tanstack/react-router";
import { I18nextProvider } from "react-i18next";
import { Toasts } from "../components/toast";
import { offlineCache } from "../state/offlineCache";
import { i18n } from "./i18n";
import { queryClient } from "./queryClient";
import { router } from "./router";

function Routes() {
  return useIsRestoring() ? null : <RouterProvider router={router} />;
}

export function App() {
  return (
    <I18nextProvider i18n={i18n}>
      <PersistQueryClientProvider client={queryClient} persistOptions={offlineCache.persistOptions}>
        <Routes />
        <Toasts />
      </PersistQueryClientProvider>
    </I18nextProvider>
  );
}
