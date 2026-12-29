import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";

const fewest = 1;
const most = 20;
const centilitresEach = 2;

export function TastersField({ value, onChange }: { value: number; onChange: (tasters: number) => void }) {
  const { t } = useTranslation("tastings");
  const pourId = useId();
  return (
    <fieldset aria-describedby={pourId} className="min-w-0">
      <legend className="text-[12.5px] font-medium text-muted">{t("create.tasters")}</legend>
      <div className="mt-1.5 flex items-center gap-4">
        <Button
          variant="secondary"
          size="icon"
          aria-label={t("create.fewerTasters")}
          disabled={value <= fewest}
          focusableWhenDisabled
          onClick={() => {
            onChange(value - 1);
          }}
        >
          <span aria-hidden="true">−</span>
        </Button>
        <output className="w-10 text-center font-display text-3xl font-bold tabular-nums">{value}</output>
        <Button
          variant="secondary"
          size="icon"
          aria-label={t("create.moreTasters")}
          disabled={value >= most}
          focusableWhenDisabled
          onClick={() => {
            onChange(value + 1);
          }}
        >
          <span aria-hidden="true">＋</span>
        </Button>
      </div>
      <p id={pourId} className="mt-1.5 text-[12.5px] text-muted">
        {t("create.pour", { amount: value * centilitresEach })}
      </p>
    </fieldset>
  );
}
