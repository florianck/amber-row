import { useTranslation } from "react-i18next";
import { withForm } from "../../../components/form";
import { nameProblem } from "./messages";

export const cabinetNameDefaults = { name: "" };

export const CabinetNameField = withForm({
  defaultValues: cabinetNameDefaults,
  render: function CabinetNameFieldRender({ form }) {
    const { t } = useTranslation("cabinets");
    return (
      <form.AppField
        name="name"
        validators={{
          onDynamic: ({ value }) => {
            const problem = nameProblem(value);
            return problem === undefined ? undefined : t(problem);
          },
        }}
      >
        {(field) => (
          <field.TextField label={t("name.label")} hint={t("name.hint")} autoComplete="off" enterKeyHint="done" />
        )}
      </form.AppField>
    );
  },
});
