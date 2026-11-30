import { BottleForm } from "./lib/BottleForm";
import { NewBottleHeader } from "./lib/NewBottleHeader";
import { NewBottlePhotoArea } from "./lib/NewBottlePhotoArea";
import { useNewBottleForm } from "./lib/useNewBottleForm";
import { useNewBottlePhoto } from "./newBottlePhoto";

interface NewBottlePageProps {
  cabinetId: string;
  cabinetName: string;
}

export function NewBottlePage({ cabinetId, cabinetName }: NewBottlePageProps) {
  const { form, add } = useNewBottleForm(cabinetId);
  const photoUploading = useNewBottlePhoto().status === "uploading";
  return (
    <div className="flex min-h-dvh flex-col">
      <NewBottleHeader cabinetId={cabinetId} cabinetName={cabinetName} />
      <NewBottlePhotoArea />
      <BottleForm
        form={form}
        pending={add.isPending}
        photoUploading={photoUploading}
        failure={add.error}
        withMenuSwitches={false}
        saved={null}
      />
    </div>
  );
}
