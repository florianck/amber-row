import { useTranslation } from "react-i18next";
import type { TastingAllowance } from "../../../apiClient/generated/data-contracts";
import { monthsOf } from "../../../i18n/months";
import { takeMessage } from "./takeFocus";

interface UsedUpProps {
  problem: "errors.allowanceUsedUp" | "errors.budgetUsedUp";
  allowance: TastingAllowance | undefined;
  refused: boolean;
}

export function UsedUp({ problem, allowance, refused }: UsedUpProps) {
  const { t } = useTranslation("tastings");
  return (
    <output
      ref={refused ? takeMessage : null}
      tabIndex={-1}
      className="mb-3 block rounded-field text-[13.5px]/normal outline-none focus-visible:shadow-focus"
    >
      {allowance === undefined ? t(`${problem}Unknown`) : t(problem, monthsOf(allowance.month))}
    </output>
  );
}
