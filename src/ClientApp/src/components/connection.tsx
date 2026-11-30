import { onlineManager } from "@tanstack/react-query";
import { type ReactNode, useId, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "./cn";

export function useOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
  );
}

function ConnectionHint({ id }: { id: string }) {
  const { t } = useTranslation("connection");
  return (
    <p id={id} className="mt-1.75 text-center text-[12.5px] text-muted">
      {t("needed")}
    </p>
  );
}

interface ActionNeedingConnectionProps {
  describedBy: string | undefined;
  className: string;
  children: ReactNode;
}

export function ActionNeedingConnection({ describedBy, className, children }: ActionNeedingConnectionProps) {
  return (
    <button
      type="button"
      aria-disabled="true"
      aria-describedby={describedBy}
      className={cn(className, "cursor-not-allowed opacity-50")}
    >
      {children}
    </button>
  );
}

export interface Connection {
  offline: boolean;
  describedBy: string | undefined;
  hint: ReactNode;
}

export function useConnection(): Connection {
  const hintId = useId();
  const offline = !useOnline();
  return offline
    ? { offline, describedBy: hintId, hint: <ConnectionHint id={hintId} /> }
    : { offline, describedBy: undefined, hint: null };
}
