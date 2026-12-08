import { useTranslation } from "react-i18next";
import type { Bottle, SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { submitAndFocusFirstInvalidField, withForm } from "../../../components/form";
import { BottleDeletion } from "./BottleDeletion";
import { bottleFormDefaults } from "./bottleForm";
import { EditableFields } from "./EditableFields";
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
    reading: false,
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
    reading,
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
          <EditableFields
            form={form}
            withMenuSwitches={withMenuSwitches}
            withCabinet={saved !== null}
            saved={saved}
            reading={reading}
            suggested={suggested}
          />
          {saved === null ? null : <PhotoTools bottle={saved} autofill={autofill} />}
          <p className="pt-3 text-[12.5px] text-muted">{t("form.required")}</p>
          {saved === null ? null : <BottleDeletion bottle={saved} />}
        </div>
        <SaveBar
          form={form}
          pending={pending}
          photoUploading={photoUploading}
          autofillReading={reading}
          failure={failure}
        />
      </form>
    );
  },
});
