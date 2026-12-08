import { useTranslation } from "react-i18next";
import { withForm } from "../../../components/form";
import { Section } from "./BottleFields";
import { bottleFormDefaults, stockProblem, textLimits } from "./bottleForm";
import { useFieldProblems } from "./useFieldProblems";

export const PrivateFields = withForm({
  defaultValues: bottleFormDefaults,
  render: function PrivateFieldsRender({ form }) {
    const { t } = useTranslation("bottles");
    const { tooLong } = useFieldProblems();
    return (
      <Section title={t("form.privateSection")}>
        <form.AppField name="privateNote" validators={{ onDynamic: ({ value }) => tooLong("privateNote", value) }}>
          {(field) => (
            <field.TextAreaField
              label={t("form.privateNote")}
              hint={t("form.privateNoteHint")}
              placeholder={t("form.privateNotePlaceholder")}
              rows={3}
              limit={textLimits.privateNote}
            />
          )}
        </form.AppField>
        <form.AppField
          name="stock"
          validators={{
            onDynamic: ({ value }) => {
              const stockInvalid = stockProblem(value);
              return stockInvalid === undefined ? undefined : t(stockInvalid);
            },
          }}
        >
          {(field) => (
            <field.TextField
              label={t("form.stock")}
              hint={t("form.stockHint")}
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="done"
            />
          )}
        </form.AppField>
      </Section>
    );
  },
});
