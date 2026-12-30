import { useTranslation } from "react-i18next";
import type { TastingAllowance } from "../../../apiClient/generated/data-contracts";
import { monthsOf } from "../../../i18n/months";

const fewLeft = 3;

export function Remaining({ allowance }: { allowance: TastingAllowance }) {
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
