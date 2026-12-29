import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Kicker } from "../../../components/ornament";
import { GlassRow } from "../GlassRow";
import { dramTone } from "../dramTone";
import { arrivalTurn } from "./arrivalTurn";

function isMadeByHand({ thread, drams }: Tasting) {
  return thread === null && drams.every((dram) => dram.smoke === null);
}

function Words({ tasting }: { tasting: Tasting }) {
  const { t } = useTranslation("tastings");
  return (
    <div className="text-center wrap-break-word hyphens-auto">
      <div className="arrives" style={arrivalTurn(1)}>
        <Kicker>{t("tasting.kicker")}</Kicker>
        <h1 tabIndex={-1} className="mt-2 font-display text-[31px]/[1.1] font-bold text-balance outline-none">
          {tasting.title}
        </h1>
      </div>
      {tasting.thread === null ? null : (
        <p
          className="arrives mt-3 font-display text-[17px]/[1.55] text-balance text-[#ebe1d1] italic"
          style={arrivalTurn(2)}
        >
          {tasting.thread}
        </p>
      )}
      {isMadeByHand(tasting) ? (
        <>
          <p className="mt-3 font-classic text-lg font-medium text-muted italic">{t("tasting.madeByHand")}</p>
          <p className="mt-2 text-[13.5px]/normal text-balance text-muted">{t("lineUp.advice")}</p>
        </>
      ) : null}
    </div>
  );
}

export function Introduction({ tasting }: { tasting: Tasting }) {
  const { t } = useTranslation("tastings");
  const { drams, tasters } = tasting;
  const caption = [
    t("list.drams", { count: drams.length }),
    t("tasting.tasters", { count: tasters }),
    t("tasting.pour"),
  ];
  return (
    <>
      <Words tasting={tasting} />
      <div className="arrives mt-7" style={arrivalTurn(0)}>
        <GlassRow tones={drams.map((dram) => dramTone(dram))} />
      </div>
      <p className="mt-3 text-center text-[13.5px] text-muted">{caption.join(" · ")}</p>
    </>
  );
}
