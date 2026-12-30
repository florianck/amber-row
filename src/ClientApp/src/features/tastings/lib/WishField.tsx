import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { Field, FieldError, FieldLabel } from "../../../components/field";
import { Input } from "../../../components/input";
import { wishLimit } from "./useCreateForm";
import { holdsChip, withChip, withoutChip } from "./wishChips";

const examples = ["create.wishBeginners", "create.wishNoSmoke", "create.wishScotland"] as const;

interface WishFieldProps {
  value: string;
  problem: string | undefined;
  onChange: (wish: string) => void;
}

function Examples({ wish, onChange }: Pick<WishFieldProps, "onChange"> & { wish: string }) {
  const { t } = useTranslation("tastings");
  const fullId = useId();
  const chips = examples.map((example) => {
    const text = t(example);
    const on = holdsChip(wish, text);
    const next = on ? withoutChip(wish, text) : withChip(wish, text);
    return { text, on, next, blocked: !on && next.trim().length > wishLimit };
  });
  return (
    <>
      <fieldset aria-label={t("create.wishExamples")} className="mt-2.5 flex min-w-0 flex-wrap gap-2">
        {chips.map(({ text, on, next, blocked }) => (
          <Button
            key={text}
            variant="secondary"
            size="sm"
            aria-pressed={on}
            aria-describedby={blocked ? fullId : undefined}
            disabled={blocked}
            focusableWhenDisabled
            className="bg-transparent px-3.5 text-[13.5px] font-normal aria-pressed:border-amber aria-pressed:text-amber-hi"
            onClick={() => {
              onChange(next);
            }}
          >
            {text}
          </Button>
        ))}
      </fieldset>
      {chips.some((chip) => chip.blocked) ? (
        <p id={fullId} className="mt-1.5 text-[12.5px] text-muted">
          {t("create.wishFull")}
        </p>
      ) : null}
    </>
  );
}

export function WishField({ value, problem, onChange }: WishFieldProps) {
  const { t } = useTranslation("tastings");
  return (
    <div>
      <Field name="wish" invalid={problem !== undefined}>
        <FieldLabel className="font-display text-[21px] font-bold text-text">{t("create.wish")}</FieldLabel>
        <Input
          render={<textarea rows={2} />}
          className="mt-1.5 block h-auto resize-y py-3.5 leading-normal"
          placeholder={t("create.wishPlaceholder")}
          value={value}
          onValueChange={onChange}
        />
        {problem === undefined ? null : <FieldError match>{problem}</FieldError>}
      </Field>
      <Examples wish={value} onChange={onChange} />
    </div>
  );
}
