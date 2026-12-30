import { useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Kicker } from "../../../components/ornament";
import { dayInBerlin } from "../../../i18n/days";
import { FavouriteOfTheEvening } from "./FavouriteOfTheEvening";
import { ReadAgain } from "./ReadAgain";
import { Tasted } from "./Tasted";
import { takeHeading } from "./takeFocus";

declare module "@tanstack/react-router" {
  interface HistoryState {
    justCompleted?: boolean | undefined;
  }
}

export function LookBack({ tasting }: { tasting: Tasting & { completedAt: string } }) {
  const { t } = useTranslation("tastings");
  const justDone = useRouterState({ select: (state) => state.location.state.justCompleted === true });
  const favourite = tasting.drams.find((dram) => dram.id === tasting.favouriteDramId);
  return (
    <div ref={justDone ? takeHeading : null} data-just-done={justDone ? "" : undefined}>
      <div className="text-center wrap-break-word hyphens-auto">
        <Kicker>{dayInBerlin(tasting.completedAt)}</Kicker>
        <h1 tabIndex={-1} className="mt-2 font-display text-[31px]/[1.1] font-bold text-balance outline-none">
          {tasting.title}
        </h1>
        {justDone ? <p className="mt-2 font-display text-[19px] text-[#ebe1d1] italic">{t("past.justDone")}</p> : null}
      </div>
      {favourite === undefined ? null : <FavouriteOfTheEvening dram={favourite} />}
      <Tasted tasting={tasting} />
      {justDone ? (
        <p className="mt-5 text-center text-[13.5px]/relaxed text-balance text-muted">{t("past.emptied")}</p>
      ) : null}
      <ReadAgain tastingId={tasting.id} />
    </div>
  );
}
