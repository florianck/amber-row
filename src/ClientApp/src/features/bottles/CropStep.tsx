import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/button";
import { type CropFrame, changeCropFrame, rotationOf, useCropFrame } from "./cropFrame";
import { type PhotoCrop, tooSmallToPrint } from "./cropGeometry";
import { CropFrameView } from "./lib/CropFrameView";

const largestZoom = 4;
const steepestStraightening = 45;

interface CropStepProps {
  source: string;
  alt: string;
  onApply: (crop: PhotoCrop) => void;
  onCancel: () => void;
}

const slider = "w-full accent-amber-hi";

function CropControls({ frame }: { frame: CropFrame }) {
  const { t } = useTranslation("bottles");
  return (
    <>
      <label className="flex flex-col gap-1 text-[13px]">
        {t("crop.zoom")}
        <input
          type="range"
          min={1}
          max={largestZoom}
          step={0.01}
          value={frame.zoom}
          onChange={(event) => {
            changeCropFrame({ type: "zoomed", zoom: Number(event.target.value) });
          }}
          className={slider}
        />
      </label>
      <div className="flex items-end gap-3">
        <label className="flex flex-1 flex-col gap-1 text-[13px]">
          {t("crop.straighten")}
          <input
            type="range"
            min={-steepestStraightening}
            max={steepestStraightening}
            step={1}
            value={frame.straightening}
            aria-valuetext={t("crop.degrees", { degrees: frame.straightening })}
            onChange={(event) => {
              changeCropFrame({ type: "straightened", degrees: Number(event.target.value) });
            }}
            className={slider}
          />
        </label>
        <Button
          type="button"
          variant="overlay"
          size="sm"
          onClick={() => {
            changeCropFrame({ type: "turned" });
          }}
        >
          {t("crop.turn")}
        </Button>
      </div>
    </>
  );
}

export function CropStep({ source, alt, onApply, onCancel }: CropStepProps) {
  const { t } = useTranslation("bottles");
  const frame = useCropFrame();
  const arrowKeysHint = useId();
  return (
    <div className="flex h-dvh flex-col bg-[#050505] text-[#f0e4d0]">
      <CropFrameView source={source} alt={alt} frame={frame} maxZoom={largestZoom} describedBy={arrowKeysHint} />
      <div className="flex flex-col gap-3 px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p id={arrowKeysHint} className="sr-only">
          {t("crop.arrowKeys")}
        </p>
        <output className="block text-center text-[13.5px] text-amber-hi empty:hidden">
          {frame.status === "framed" && tooSmallToPrint(frame.area) ? t("crop.tooSmallToPrint") : null}
        </output>
        <CropControls frame={frame} />
        <p className="text-center text-[12.5px] text-[#a99c8a]">{t("crop.final")}</p>
        <div className="grid grid-cols-2 gap-2.5">
          <Button type="button" variant="secondary" onClick={onCancel}>
            {t("crop.cancel")}
          </Button>
          <Button
            type="button"
            disabled={frame.status !== "framed"}
            focusableWhenDisabled
            onClick={() => {
              if (frame.status === "framed") {
                onApply({ area: frame.area, rotation: rotationOf(frame) });
              }
            }}
          >
            {t("crop.apply")}
          </Button>
        </div>
      </div>
    </div>
  );
}
