import { useTranslation } from "react-i18next";
import { withForm } from "../../../components/form";
import { Identity, Numbers, Origin, Section, Texts } from "./BottleFields";
import { bottleFormDefaults } from "./bottleForm";
import { MenuSwitches } from "./MenuSwitches";
import { SaveBar } from "./SaveBar";

export const BottleForm = withForm({
  defaultValues: bottleFormDefaults,
  props: { pending: false, failure: null as Error | null, withMenuSwitches: false },
  render: function BottleFormRender({ form, pending, failure, withMenuSwitches }) {
    const { t } = useTranslation("bottles");
    return (
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="flex flex-col gap-3 px-5">
          {withMenuSwitches ? <MenuSwitches form={form} /> : null}
          <Section title={t("form.details")}>
            <Identity form={form} />
            <Origin form={form} />
            <Numbers form={form} />
          </Section>
          <Texts form={form} />
          <p className="pt-3 text-[12.5px] text-muted">{t("form.required")}</p>
        </div>
        <SaveBar form={form} pending={pending} failure={failure} />
      </form>
    );
  },
});
