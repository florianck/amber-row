import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { cn } from "../../../components/cn";

const fewest = 1;
const most = 20;
const centilitresEach = 2;

const looks = {
  field: {
    legend: "text-[12.5px] font-medium text-muted",
    stepper: "mt-1.5 flex items-center gap-4",
    count: "w-10",
  },
  question: {
    legend: "font-display text-[21px] font-bold",
    stepper: "mt-3 flex items-center justify-between gap-4 rounded-field border border-line bg-surface p-1.5",
    count: "min-w-10",
  },
} as const;

interface TastersFieldProps {
  value: number;
  onChange: (tasters: number) => void;
  look?: keyof typeof looks;
}

export function TastersField({ value, onChange, look = "field" }: TastersFieldProps) {
  const { t } = useTranslation("tastings");
  const pourId = useId();
  return (
    <fieldset aria-describedby={pourId} className="min-w-0">
      <legend className={looks[look].legend}>{t("create.tasters")}</legend>
      <div className={looks[look].stepper}>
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
        <output className={cn("text-center font-display text-3xl font-bold tabular-nums", looks[look].count)}>
          {value}
        </output>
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
