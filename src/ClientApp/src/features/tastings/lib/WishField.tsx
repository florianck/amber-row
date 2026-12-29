import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { Field, FieldError, FieldLabel } from "../../../components/field";
import { Input } from "../../../components/input";

const examples = ["create.wishBeginners", "create.wishNoSmoke", "create.wishScotland"] as const;

interface WishFieldProps {
  value: string;
  problem: string | undefined;
  onChange: (wish: string) => void;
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
      <fieldset aria-label={t("create.wishExamples")} className="mt-2.5 flex min-w-0 flex-wrap gap-2">
        {examples.map((example) => (
          <Button
            key={example}
            variant="secondary"
            size="sm"
            className="bg-transparent px-3.5 text-[13.5px] font-normal"
            onClick={() => {
              onChange(t(example));
            }}
          >
            {t(example)}
          </Button>
        ))}
      </fieldset>
    </div>
  );
}
