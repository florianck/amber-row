import { Dialog } from "@base-ui/react/dialog";
import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { forgetCropFrame } from "../cropFrame";
import type { PhotoCrop } from "../cropGeometry";

const CropStep = lazy(() => import("../CropStep").then(({ CropStep: step }) => ({ default: step })));

export interface PhotoToCrop {
  key: string;
  url: string;
  position: number;
}

export type CropDialogHandle = Dialog.Handle<PhotoToCrop>;

export const createCropDialogHandle = (): CropDialogHandle => Dialog.createHandle<PhotoToCrop>();

interface CropPhotoDialogProps {
  handle: CropDialogHandle;
  bottleName: string;
  onCrop: (photo: PhotoToCrop, crop: PhotoCrop) => void;
}

export function CropPhotoDialog({ handle, bottleName, onCrop }: CropPhotoDialogProps) {
  const { t } = useTranslation("bottles");
  return (
    <Dialog.Root
      handle={handle}
      onOpenChangeComplete={(open) => {
        if (!open) {
          forgetCropFrame();
        }
      }}
    >
      {({ payload: photo }) =>
        photo === undefined ? null : (
          <Dialog.Portal>
            <Dialog.Popup className="fixed inset-0 z-50 outline-none">
              <Dialog.Title className="sr-only">{t("crop.heading")}</Dialog.Title>
              <Suspense>
                <CropStep
                  source={photo.url}
                  alt={t("photo.numbered", { position: photo.position, name: bottleName })}
                  onApply={(crop) => {
                    handle.close();
                    onCrop(photo, crop);
                  }}
                  onCancel={() => {
                    handle.close();
                  }}
                />
              </Suspense>
            </Dialog.Popup>
          </Dialog.Portal>
        )
      }
    </Dialog.Root>
  );
}
