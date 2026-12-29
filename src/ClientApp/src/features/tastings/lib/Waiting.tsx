import { useTranslation } from "react-i18next";
import { Kicker } from "../../../components/ornament";
import { WaitingGlasses } from "../GlassRow";
import type { SuggestionFlow } from "../suggestionFlow";
import { takeFocus } from "./takeFocus";

const tips = ["water", "glasses", "bread", "food"] as const;

export function Waiting({ flow }: { flow: Extract<SuggestionFlow, { status: "asking" }> }) {
  const { t } = useTranslation("tastings");
  const duration = flow.takingLonger ? "waiting.longer" : "waiting.duration";
  return (
    <div className="-mx-5 overflow-x-clip px-5 text-center">
      <div className="mt-[9vh] px-3">
        <WaitingGlasses count={Number(flow.request.wanted.bottleCount)} />
      </div>
      <h1
        tabIndex={-1}
        ref={takeFocus}
        className="mt-10 font-display text-[26px]/[1.15] font-bold text-balance autofill-sheen-text outline-none motion-safe:animate-autofill-sheen"
      >
        {t("waiting.heading")}
      </h1>
      <output className="mt-2.5 block text-[13.5px]/normal text-muted">
        {t(flow.arrived ? "waiting.done" : duration)}
      </output>
      <div className="mt-10 border-y border-line px-2 py-5">
        <Kicker>{t("waiting.tipsHeading")}</Kicker>
        <ul className="mt-2 flex flex-col gap-2.5 font-classic text-[19px]/snug font-medium text-balance italic">
          {tips.map((tip) => (
            <li key={tip}>{t(`waiting.tips.${tip}`)}</li>
          ))}
        </ul>
      </div>
      <p className="mx-auto mt-5 max-w-75 text-[13.5px]/normal text-balance text-muted">{t("waiting.putAway")}</p>
    </div>
  );
}
