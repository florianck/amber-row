import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { FormProblem } from "../../../components/form";
import { tastingProblem } from "../tastingProblems";
import { mostDrams } from "./WhiskyChoice";

interface ByHandBarProps {
  tooFew: string | undefined;
  failure: Error | null;
  chosen: number;
  fullReasonId: string;
  children: ReactNode;
}

export function ByHandBar({ tooFew, failure, chosen, fullReasonId, children }: ByHandBarProps) {
  const { t } = useTranslation("tastings");
  return (
    <div className="sticky bottom-0 -mx-5 -mt-5 bg-linear-to-b from-bg/0 to-bg to-20% px-5 pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {tooFew === undefined ? null : <FormProblem>{tooFew}</FormProblem>}
      {failure === null ? null : <FormProblem>{t(tastingProblem(failure))}</FormProblem>}
      <output className="my-2 block text-center text-[12.5px] text-muted tabular-nums">
        {t("byHand.selected", { count: chosen, max: mostDrams })}
      </output>
      {chosen < mostDrams ? null : (
        <p id={fullReasonId} className="mb-2 text-center text-[12.5px] text-muted">
          {t("lineUp.maximum")}
        </p>
      )}
      {children}
    </div>
  );
}
