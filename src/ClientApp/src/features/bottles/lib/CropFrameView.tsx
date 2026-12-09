import Cropper from "react-easy-crop";
import { useTranslation } from "react-i18next";
import { type CropFrame, changeCropFrame, rotationOf } from "../cropFrame";

const portrait = 3 / 4;
const arrowKeyStep = 10;

const frameCorners = (
  <span aria-hidden="true" className="pointer-events-none absolute inset-0">
    <span className="absolute -top-0.5 -left-0.5 size-5 rounded-tl-md border-t-2 border-l-2 border-amber-hi/80" />
    <span className="absolute -top-0.5 -right-0.5 size-5 rounded-tr-md border-t-2 border-r-2 border-amber-hi/80" />
    <span className="absolute -bottom-0.5 -left-0.5 size-5 rounded-bl-md border-b-2 border-l-2 border-amber-hi/80" />
    <span className="absolute -right-0.5 -bottom-0.5 size-5 rounded-br-md border-r-2 border-b-2 border-amber-hi/80" />
  </span>
);

interface CropFrameViewProps {
  source: string;
  alt: string;
  frame: CropFrame;
  maxZoom: number;
  describedBy: string;
}

export function CropFrameView({ source, alt, frame, maxZoom, describedBy }: CropFrameViewProps) {
  const { t } = useTranslation("bottles");
  return (
    <div className="relative flex-1">
      <Cropper
        image={source}
        aspect={portrait}
        crop={frame.position}
        zoom={frame.zoom}
        maxZoom={maxZoom}
        rotation={rotationOf(frame)}
        keyboardStep={arrowKeyStep}
        mediaProps={{ alt, crossOrigin: "anonymous" }}
        cropperProps={{
          role: "group",
          "aria-label": t("crop.area"),
          "aria-describedby": describedBy,
          children: frameCorners,
        }}
        classes={{ cropAreaClassName: "focus-visible:shadow-focus" }}
        onCropChange={(position) => {
          changeCropFrame({ type: "moved", position });
        }}
        onZoomChange={(zoom) => {
          changeCropFrame({ type: "zoomed", zoom });
        }}
        onRotationChange={(rotation) => {
          changeCropFrame({ type: "twisted", rotation });
        }}
        onCropAreaChange={(_, area) => {
          changeCropFrame({ type: "framed", area });
        }}
      />
    </div>
  );
}
