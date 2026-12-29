import { useId } from "react";
import { useTranslation } from "react-i18next";
import { fewestDrams } from "./WhiskyChoice";

interface BottleCountTilesProps {
  value: number;
  most: number;
  eligible: number;
  onChange: (count: number) => void;
}

export function BottleCountTiles({ value, most, eligible, onChange }: BottleCountTilesProps) {
  const { t } = useTranslation("tastings");
  const hintId = useId();
  const all = value === eligible;
  const counts = Array.from({ length: most - fewestDrams + 1 }, (_, index) => fewestDrams + index);
  return (
    <fieldset aria-describedby={all ? hintId : undefined} className="min-w-0">
      <legend className="font-display text-[21px] font-bold">{t("create.bottleCount")}</legend>
      <div className="mt-3 grid grid-cols-5 gap-2">
        {counts.map((count) => (
          <label
            key={count}
            className="group relative flex h-21 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[14px] border border-line bg-surface font-display text-[23px] font-bold transition-[background-color,border-color,box-shadow] duration-250 ease-settle has-checked:border-amber has-checked:bg-amber/12 has-checked:text-amber-hi has-checked:shadow-[0_0_0_3px_rgb(226_162_76/0.12)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-amber-hi motion-reduce:transition-none"
          >
            <input
              type="radio"
              name="bottleCount"
              value={count}
              checked={count === value}
              className="absolute opacity-0"
              onChange={() => {
                onChange(count);
              }}
            />
            <span aria-hidden="true" className="absolute top-1 right-2 hidden text-xs group-has-checked:block">
              ✓
            </span>
            {count}
            <span aria-hidden="true" className="flex gap-0.5">
              {Array.from({ length: count }, (_, mark) => (
                <span key={mark} className="h-2.25 w-1 rounded-b-xs bg-brass group-has-checked:bg-amber-hi" />
              ))}
            </span>
          </label>
        ))}
      </div>
      {all ? (
        <p id={hintId} className="mt-2 text-[12.5px] text-muted">
          {t("create.allBottles")}
        </p>
      ) : null}
    </fieldset>
  );
}
