import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { SpiritCategory } from "../../../apiClient/generated/data-contracts";
import { cn } from "../../../components/cn";
import {
  type FieldMarkProps,
  MarkBadge,
  MarkedControl,
  markedControl,
  markedFieldStyle,
} from "../../../components/field";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "../../../components/sheet";
import { spiritCategories } from "../../../apiClient/spiritCategories";

interface SpiritCategoryFieldProps {
  value: SpiritCategory | null;
  mark?: FieldMarkProps | undefined;
  onChoose: (category: SpiritCategory) => void;
}

function Choices({ value, onChoose }: Omit<SpiritCategoryFieldProps, "mark">) {
  const { t } = useTranslation("bottles");
  return (
    <div className="mt-1.5 grid grid-cols-2 gap-2">
      {spiritCategories.map((category) => (
        <SheetClose
          key={category}
          aria-pressed={category === value}
          onClick={() => {
            onChoose(category);
          }}
          className="cursor-pointer rounded-field bg-raised px-3 py-3.5 text-center text-[14.5px] font-semibold aria-pressed:bg-amber aria-pressed:text-on-amber focus-visible:shadow-focus"
        >
          {t(`spiritCategory.${category}`)}
        </SheetClose>
      ))}
    </div>
  );
}

export function SpiritCategoryField({ value, mark, onChoose }: SpiritCategoryFieldProps) {
  const { t } = useTranslation("bottles");
  const labelId = useId();
  const valueId = useId();
  const markId = useId();
  return (
    <div
      data-slot="field"
      data-mark={mark?.kind}
      style={markedFieldStyle(mark)}
      className="group flex min-w-0 flex-col gap-1.5"
    >
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span id={labelId} className="text-[12.5px] font-medium text-muted">
          {t("form.spiritCategory")}
          <span aria-hidden="true" className="text-amber">
            {" *"}
          </span>
        </span>
        {mark === undefined ? null : <MarkBadge id={markId} mark={mark} />}
      </div>
      <Sheet>
        <MarkedControl>
          <SheetTrigger
            aria-labelledby={`${labelId} ${valueId}`}
            aria-describedby={mark === undefined || mark.kind === "awaiting" ? undefined : markId}
            className={cn(
              "flex h-[3.25rem] w-full cursor-pointer items-center justify-between gap-2 rounded-field border bg-surface px-4 text-left text-base focus-visible:border-amber focus-visible:shadow-focus",
              value === null ? "border-amber/40 text-muted" : "border-line text-text",
              markedControl,
            )}
          >
            <span id={valueId} className="truncate group-data-[mark=awaiting]:invisible">
              {value === null ? t("form.choose") : t(`spiritCategory.${value}`)}
            </span>
            <span aria-hidden="true" className="text-amber">
              ▾
            </span>
          </SheetTrigger>
        </MarkedControl>
        <SheetContent title={t("form.spiritCategory")} description={t("form.spiritCategorySheet")}>
          <Choices value={value} onChoose={onChoose} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
