import { useTranslation } from "react-i18next";
import { withForm } from "../../../components/form";
import { Section } from "./BottleFields";
import { bottleFormDefaults } from "./bottleForm";

export const MenuSwitches = withForm({
  defaultValues: bottleFormDefaults,
  render: function MenuSwitchesRender({ form }) {
    const { t } = useTranslation("bottles");
    return (
      <Section title={t("edit.menu")}>
        <form.AppField name="shownOnMenu">
          {(field) => <field.SwitchField label={t("edit.shownOnMenu")} hint={t("edit.shownOnMenuHint")} />}
        </form.AppField>
        <form.AppField name="finished">
          {(field) => <field.SwitchField label={t("edit.finished")} hint={t("edit.finishedHint")} />}
        </form.AppField>
      </Section>
    );
  },
});
