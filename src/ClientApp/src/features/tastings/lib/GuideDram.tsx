import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { Kicker } from "../../../components/ornament";
import { rememberShownDram } from "../../../state/lastShownDram";
import { positionHint } from "../positionHint";
import { GuideFacts } from "./GuideFacts";
import { GuideNotes } from "./GuideNotes";
import { Portrait } from "./Portrait";
import { takeHeading } from "./takeFocus";

interface BottleProps {
  dram: Dram;
  place: string;
  hint: string | undefined;
}

function Bottle({ dram, place, hint }: BottleProps) {
  return (
    <div className="text-center wrap-break-word hyphens-auto">
      <div className="motion-safe:animate-guide-enter">
        <Portrait name={dram.name} photoUrl={dram.photoUrl} />
        {dram.style === null ? null : <Kicker className="mt-5">{dram.style}</Kicker>}
        <h1 tabIndex={-1} className="mt-2 mb-1 font-display text-[32px]/[1.1] font-bold text-balance outline-none">
          <span className="sr-only">{place}:</span> {dram.name}
        </h1>
      </div>
      {dram.producer === null ? null : (
        <p className="font-classic text-[19px] font-medium text-muted italic">{dram.producer}</p>
      )}
      <GuideFacts dram={dram} />
      {hint === undefined ? null : <p className="mt-4 font-classic text-[19px]/snug text-amber-hi italic">{hint}</p>}
      {dram.story === null ? null : (
        <p className="mt-5 text-left font-classic text-[21px]/[1.42] font-medium text-pretty">{dram.story}</p>
      )}
    </div>
  );
}

interface GuideDramProps {
  drams: Dram[];
  dram: Dram;
  number: number;
  place: string;
  resumableIn: string | undefined;
}

export function GuideDram({ drams, dram, number, place, resumableIn }: GuideDramProps) {
  const { t } = useTranslation("tastings");
  const hint = positionHint(drams, number - 1);
  const rememberTheStep = (content: HTMLElement | null) => {
    if (content !== null && resumableIn !== undefined) {
      rememberShownDram(resumableIn, number);
    }
  };
  return (
    <div ref={takeHeading} className="px-5 pt-1 pb-2">
      <div ref={rememberTheStep}>
        <Bottle dram={dram} place={place} hint={hint && t(hint)} />
        <GuideNotes dram={dram} />
        <p className="mt-5 text-center text-[13.5px]/relaxed text-balance text-muted">
          {t("guide.ritual")}
          {number < drams.length ? <span className="block">{t("guide.waterBreak")}</span> : null}
        </p>
      </div>
    </div>
  );
}
