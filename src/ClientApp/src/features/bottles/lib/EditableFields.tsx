import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { Fieldset } from "../../../components/field";
import { withForm } from "../../../components/form";
import { Details } from "./BottleFields";
import { bottleFormDefaults } from "./bottleForm";
import { CabinetField } from "./CabinetField";
import { MenuSwitches } from "./MenuSwitches";

export const EditableFields = withForm({
  defaultValues: bottleFormDefaults,
  props: {
    withMenuSwitches: false,
    withCabinet: false,
    reading: false,
    suggested: null as SuggestedFields | null,
  },
  render: function EditableFieldsRender({ form, withMenuSwitches, withCabinet, reading, suggested }) {
    return (
      <Fieldset disabled={reading} aria-busy={reading} className="flex flex-col gap-3">
        {withMenuSwitches ? <MenuSwitches form={form} /> : null}
        {withCabinet ? <CabinetField form={form} /> : null}
        <Details form={form} reading={reading} suggested={suggested} />
      </Fieldset>
    );
  },
});
