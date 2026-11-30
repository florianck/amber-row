import { withForm } from "../../../components/form";
import { BottleDeletion } from "./BottleDeletion";
import { BottleForm } from "./BottleForm";
import { bottleFormDefaults } from "./bottleForm";
import { CabinetField } from "./CabinetField";
import { MenuSwitches } from "./MenuSwitches";

export const EditBottleForm = withForm({
  defaultValues: bottleFormDefaults,
  props: { bottleId: "", bottleName: "", cabinetId: "", pending: false, failure: null as Error | null },
  render: function EditBottleFormRender({ form, bottleId, bottleName, cabinetId, pending, failure }) {
    return (
      <BottleForm
        form={form}
        pending={pending}
        failure={failure}
        leading={
          <>
            <MenuSwitches form={form} />
            <CabinetField form={form} />
          </>
        }
        trailing={<BottleDeletion bottleId={bottleId} bottleName={bottleName} cabinetId={cabinetId} />}
      />
    );
  },
});
