import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { TastingAllowance } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { FormProblem } from "../../../components/form";
import { monthsOf } from "../../../i18n/months";
import type { SuggestionFlow } from "../suggestionFlow";
import { tastingQueries } from "../tastingQueries";
import { ByHandLink } from "./ByHandLink";

const fewLeft = 3;

function Remaining({ allowance }: { allowance: TastingAllowance }) {
  const { t } = useTranslation("tastings");
  return (
    <p
      data-few={allowance.remaining <= fewLeft}
      className="mt-2.5 text-[12.5px] text-muted data-[few=true]:text-warning"
    >
      {t("create.remaining", {
        remaining: allowance.remaining,
        total: allowance.total,
        month: monthsOf(allowance.month).month,
      })}
    </p>
  );
}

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
          <FormProblem>{t(failed)}</FormProblem>
        </div>
      )}
      {usedUp === undefined || allowance === undefined ? (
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
          <output className="mb-3 block text-[13.5px]/normal">{t(usedUp, monthsOf(allowance.month))}</output>
          <ByHandLink cabinetId={cabinetId} connection={connection} variant="primary" />
        </>
      )}
      {connection.hint}
    </div>
  );
}
