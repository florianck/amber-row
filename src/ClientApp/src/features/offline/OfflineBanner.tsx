import { useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { useOnline } from "../../components/connection";
import { offlineCache } from "../../state/offlineCache";

const dateAndTime = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" });

function useLoadedAt(): number | undefined {
  const queryClient = useQueryClient();
  return useSyncExternalStore(
    (onChange) => queryClient.getQueryCache().subscribe(onChange),
    () => offlineCache.loadedAt(queryClient)?.getTime(),
  );
}

export function OfflineBanner() {
  const { t } = useTranslation("offline");
  const online = useOnline();
  const loadedAt = useLoadedAt();
  return (
    <output
      aria-label={t("region")}
      className="sticky top-[env(safe-area-inset-top)] z-40 block [main:has([data-slot=top-bar])>&]:static"
    >
      {online || loadedAt === undefined ? null : (
        <span className="block border-b border-brass bg-raised px-5 py-2 text-center text-[13px] text-muted">
          {t("banner", { date: dateAndTime.format(loadedAt) })}
        </span>
      )}
    </output>
  );
}
