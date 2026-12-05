import { useTranslation } from "react-i18next";
import type { Bottle, SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { submitAndFocusFirstInvalidField, withForm } from "../../../components/form";
import { Details } from "./BottleFields";
import { BottleDeletion } from "./BottleDeletion";
import { bottleFormDefaults } from "./bottleForm";
import { CabinetField } from "./CabinetField";
import { MenuSwitches } from "./MenuSwitches";
import { type AutofillControl, PhotoTools } from "./PhotoTools";
import { SaveBar } from "./SaveBar";

export const BottleForm = withForm({
  defaultValues: bottleFormDefaults,
  props: {
    pending: false,
    photoUploading: false,
    failure: null as Error | null,
    withMenuSwitches: false,
    saved: null as Bottle | null,
    autofill: null as AutofillControl,
    suggested: null as SuggestedFields | null,
  },
  render: function BottleFormRender({
    form,
    pending,
    photoUploading,
    failure,
    withMenuSwitches,
    saved,
    autofill,
    suggested,
  }) {
    const { t } = useTranslation("bottles");
    return (
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          void submitAndFocusFirstInvalidField(form, event.currentTarget);
        }}
      >
        <div className="flex flex-col gap-3 px-5">
          {withMenuSwitches ? <MenuSwitches form={form} /> : null}
          {saved === null ? null : <CabinetField form={form} />}
          <Details form={form} suggested={suggested} />
          {saved === null ? null : <PhotoTools bottle={saved} autofill={autofill} />}
          <p className="pt-3 text-[12.5px] text-muted">{t("form.required")}</p>
          {saved === null ? null : <BottleDeletion bottle={saved} />}
        </div>
        <SaveBar form={form} pending={pending} photoUploading={photoUploading} failure={failure} />
      </form>
    );
  },
});
