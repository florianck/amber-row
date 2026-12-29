import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { Cabinet } from "../../../apiClient/generated/data-contracts";
import { askAgain } from "../../../state/freshness";
import { bottleQueries } from "../../bottles/bottleQueries";
import { cabinetQueries } from "../cabinetQueries";

export const option =
  "mt-2 flex items-center gap-3.5 rounded-field bg-raised p-3.5 text-[15.5px] font-semibold focus-visible:shadow-focus";

export function OptionIcon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-10.5 shrink-0 items-center justify-center rounded-xl bg-bg text-[19px] text-amber-hi"
    >
      {children}
    </span>
  );
}

export interface SwitcherPartProps {
  current: Cabinet;
  close: () => void;
}

export function CabinetList({ current, close }: SwitcherPartProps) {
  const { t } = useTranslation("cabinets");
  const { data: cabinets } = useSuspenseQuery(cabinetQueries.list());
  const queryClient = useQueryClient();
  return (
    <ul aria-label={t("switcher.cabinets")}>
      {cabinets.map((cabinet) => (
        <li key={cabinet.id}>
          <Link
            to="/cabinets/$cabinetId"
            params={{ cabinetId: cabinet.id }}
            onClick={() => {
              askAgain(queryClient, bottleQueries.list(cabinet.id));
              close();
            }}
            className={option}
            activeProps={{ className: "outline outline-amber" }}
          >
            <OptionIcon>▤</OptionIcon>
            <span className="min-w-0 truncate">{cabinet.name}</span>
            {cabinet.id === current.id ? (
              <span aria-hidden="true" className="ml-auto text-lg text-amber-hi">
                ✓
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}
