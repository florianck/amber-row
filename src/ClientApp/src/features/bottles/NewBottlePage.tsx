import { BottleForm } from "./lib/BottleForm";
import { NewBottleHeader } from "./lib/NewBottleHeader";
import { NewBottlePhotoArea } from "./lib/NewBottlePhotoArea";
import type { ReactNode } from "react";
import type { SuggestedFields } from "../../apiClient/generated/data-contracts";
import type { SuggestionsFor } from "./lib/suggestion";
import { useNewBottleForm } from "./lib/useNewBottleForm";
import { useNewBottlePhoto } from "./newBottlePhoto";

interface NewBottlePageProps {
  cabinetId: string;
  cabinetName: string;
  autofill: { panel: ReactNode; suggested: SuggestedFields | null; suggestionsFor: SuggestionsFor };
}

export function NewBottlePage({ cabinetId, cabinetName, autofill }: NewBottlePageProps) {
  const { form, add } = useNewBottleForm(cabinetId, autofill.suggestionsFor);
  const photoUploading = useNewBottlePhoto().status === "uploading";
  return (
    <div className="flex min-h-dvh flex-col">
      <NewBottleHeader cabinetId={cabinetId} cabinetName={cabinetName} />
      <NewBottlePhotoArea />
      {autofill.panel}
      <BottleForm
        form={form}
        pending={add.isPending}
        photoUploading={photoUploading}
        failure={add.error}
        withMenuSwitches={false}
        saved={null}
        autofill={null}
        suggested={autofill.suggested}
      />
    </div>
  );
}
