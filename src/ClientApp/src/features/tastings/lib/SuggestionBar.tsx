import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import type { SuggestionFlow } from "../suggestionFlow";
import { tastingQueries } from "../tastingQueries";
import { ByHandLink } from "./ByHandLink";
import { Failure } from "./Failure";
import { Remaining } from "./Remaining";
import { UsedUp } from "./UsedUp";

interface SuggestionBarProps {
  cabinetId: string;
  flow: SuggestionFlow;
}

export function SuggestionBar({ cabinetId, flow }: SuggestionBarProps) {
  const { t } = useTranslation("tastings");
  const connection = useConnection();
  const { data: allowance } = useQuery(tastingQueries.allowance());
  const failed = flow.status === "failed" ? flow.problem : undefined;
  const refused =
    flow.status === "allowanceUsedUp" || flow.status === "budgetUsedUp"
      ? (`errors.${flow.status}` as const)
      : undefined;
  const usedUp = allowance?.remaining === 0 ? "errors.allowanceUsedUp" : refused;
  return (
    <div className="sticky bottom-0 -mx-5 -mt-5 bg-linear-to-b from-bg/0 to-bg to-20% px-5 pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center">
      {failed === undefined ? null : (
        <div className="mb-3">
          <Failure>{t(failed)}</Failure>
        </div>
      )}
      {usedUp === undefined ? (
        <>
          <Button
            type="submit"
            disabled={connection.offline}
            focusableWhenDisabled
            aria-describedby={connection.describedBy}
            className="w-full"
          >
            <span aria-hidden="true">✦</span>
            {failed === undefined ? t("create.submit") : t("errors.retry")}
          </Button>
          {allowance === undefined ? null : <Remaining allowance={allowance} />}
          <ByHandLink cabinetId={cabinetId} connection={connection} variant={failed === undefined ? "link" : "ghost"} />
        </>
      ) : (
        <>
          <UsedUp problem={usedUp} allowance={allowance} refused={refused !== undefined} />
          <ByHandLink cabinetId={cabinetId} connection={connection} variant="primary" />
        </>
      )}
      {connection.hint}
    </div>
  );
}
