import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { withForm } from "../../../components/form";
import { cabinetQueries } from "../../cabinets/cabinetQueries";
import { Section } from "./BottleFields";
import { bottleFormDefaults } from "./bottleForm";

export const CabinetField = withForm({
  defaultValues: bottleFormDefaults,
  render: function CabinetFieldRender({ form }) {
    const { t } = useTranslation("bottles");
    const { data: cabinets } = useSuspenseQuery(cabinetQueries.list());
    return (
      <Section title={t("edit.place")}>
        <form.AppField name="cabinetId">
          {(field) => (
            <field.SelectField label={t("edit.cabinet")} hint={t("edit.cabinetHint")}>
              {cabinets.map((cabinet) => (
                <option key={cabinet.id} value={cabinet.id}>
                  {cabinet.name}
                </option>
              ))}
            </field.SelectField>
          )}
        </form.AppField>
      </Section>
    );
  },
});
