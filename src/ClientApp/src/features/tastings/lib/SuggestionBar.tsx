import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { FormProblem } from "../../../components/form";
import { monthsOf } from "../../../i18n/months";
import { tastingProblem } from "../tastingProblems";
import { tastingQueries } from "../tastingQueries";
import { ByHandLink } from "./ByHandLink";

const fewLeft = 3;

interface SuggestionBarProps {
  cabinetId: string;
  failure: Error | null;
  running: boolean;
}

export function SuggestionBar({ cabinetId, failure, running }: SuggestionBarProps) {
  const { t } = useTranslation("tastings");
  const connection = useConnection();
  const { data: allowance } = useQuery(tastingQueries.allowance());
  const problem = failure === null ? undefined : tastingProblem(failure);
  const refused = problem === "errors.allowanceUsedUp" || problem === "errors.budgetUsedUp" ? problem : undefined;
  const usedUp = allowance?.remaining === 0 ? "errors.allowanceUsedUp" : refused;
  return (
    <div className="sticky bottom-0 -mx-5 -mt-5 bg-linear-to-b from-bg/0 to-bg to-20% px-5 pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center">
      {problem === undefined || refused !== undefined ? null : <FormProblem>{t(problem)}</FormProblem>}
      {usedUp === undefined || allowance === undefined ? (
        <>
          <Button
            type="submit"
            disabled={running || connection.offline}
            focusableWhenDisabled
            aria-describedby={connection.describedBy}
            className="w-full"
          >
            <span aria-hidden="true">✦</span>
            {running ? t("create.submitting") : t("create.submit")}
          </Button>
          {allowance === undefined ? null : (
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
          )}
          <ByHandLink cabinetId={cabinetId} connection={connection} variant="link" />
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
