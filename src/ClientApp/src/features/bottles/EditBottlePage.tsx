import { useSuspenseQuery } from "@tanstack/react-query";
import type { SuggestedFields } from "../../apiClient/generated/data-contracts";
import { bottleQueries } from "./bottleQueries";
import { forgetCropFrame } from "./cropFrame";
import { BottleForm } from "./lib/BottleForm";
import { EditBottleHeader } from "./lib/EditBottleHeader";
import type { AutofillControl } from "./lib/PhotoTools";
import type { SuggestionsFor } from "./lib/suggestion";
import { useEditBottleForm } from "./lib/useEditBottleForm";

export interface BottleAutofill {
  control: AutofillControl;
  reading: boolean;
  suggested: SuggestedFields | null;
  suggestionsFor: SuggestionsFor;
}

export const forgetEditBottlePage = forgetCropFrame;

export function EditBottlePage({ bottleId, autofill }: { bottleId: string; autofill: BottleAutofill }) {
  const { data: bottle } = useSuspenseQuery(bottleQueries.detail(bottleId));
  const { form, edit } = useEditBottleForm(bottle, autofill.suggestionsFor);
  return (
    <div className="flex min-h-dvh flex-col">
      <EditBottleHeader bottleId={bottleId} bottleName={bottle.name} />
      <BottleForm
        form={form}
        pending={edit.isPending || edit.isSuccess}
        failure={edit.error}
        withMenuSwitches
        photoUploading={false}
        saved={bottle}
        autofill={autofill.control}
        reading={autofill.reading}
        suggested={autofill.suggested}
      />
    </div>
  );
}
