import { useTranslation } from "react-i18next";
import type { Bottle, SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { withForm } from "../../../components/form";
import { Identity, Numbers, Origin, Section, Texts } from "./BottleFields";
import { bottleFormDefaults } from "./bottleForm";
import { FieldMarks } from "./FieldMarks";
import { MenuSwitches } from "./MenuSwitches";
import { ReplacePhoto } from "./ReplacePhoto";
import { SaveBar } from "./SaveBar";

export const BottleForm = withForm({
  defaultValues: bottleFormDefaults,
  props: {
    pending: false,
    photoUploading: false,
    failure: null as Error | null,
    withMenuSwitches: false,
    saved: null as Bottle | null,
    suggested: null as SuggestedFields | null,
  },
  render: function BottleFormRender({ form, pending, photoUploading, failure, withMenuSwitches, saved, suggested }) {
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
          <FieldMarks suggested={suggested}>
            <Section title={t("form.details")}>
              <Identity form={form} />
              <Origin form={form} />
              <Numbers form={form} />
            </Section>
            <Texts form={form} />
          </FieldMarks>
          {saved === null ? null : <ReplacePhoto bottle={saved} />}
          <p className="pt-3 text-[12.5px] text-muted">{t("form.required")}</p>
        </div>
        <SaveBar form={form} pending={pending} photoUploading={photoUploading} failure={failure} />
      </form>
    );
  },
});
