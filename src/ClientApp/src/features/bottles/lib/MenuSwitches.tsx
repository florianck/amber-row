import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { withForm } from "../../../components/form";
import { Section } from "./BottleFields";
import { bottleFormDefaults } from "./bottleForm";
import { OpenNextBottle } from "./OpenNextBottle";

export const MenuSwitches = withForm({
  defaultValues: bottleFormDefaults,
  props: { saved: null as Bottle | null },
  render: function MenuSwitchesRender({ form, saved }) {
    const { t } = useTranslation("bottles");
    return (
      <Section title={t("edit.menu")}>
        <form.AppField name="shownOnMenu">
          {(field) => <field.SwitchField label={t("edit.shownOnMenu")} hint={t("edit.shownOnMenuHint")} />}
        </form.AppField>
        {saved !== null && saved.stock > 1 ? (
          <OpenNextBottle form={form} bottleId={saved.id} cabinetId={saved.cabinetId} stock={saved.stock} />
        ) : (
          <form.AppField name="finished">
            {(field) => <field.SwitchField label={t("edit.finished")} hint={t("edit.finishedHint")} />}
          </form.AppField>
        )}
      </Section>
    );
  },
});
