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
  autofill: { panel: ReactNode; suggested: SuggestedFields | null; suggestionsFor: SuggestionsFor };
  announceSaved: (bottleId: string) => void;
}

export function NewBottlePage({ cabinetId, autofill, announceSaved }: NewBottlePageProps) {
  const { form, add } = useNewBottleForm(cabinetId, autofill.suggestionsFor, announceSaved);
  const photoUploading = useNewBottlePhoto().status === "uploading";
  return (
    <div className="flex min-h-dvh flex-col">
      <NewBottleHeader cabinetId={cabinetId} />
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
