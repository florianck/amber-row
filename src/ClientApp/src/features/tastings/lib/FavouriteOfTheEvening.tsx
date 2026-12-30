import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { cn } from "../../../components/cn";
import { Kicker } from "../../../components/ornament";
import { dramTone, toneClasses } from "../dramTone";
import { Portrait } from "./Portrait";

export function FavouriteOfTheEvening({ dram }: { dram: Dram }) {
  const { t } = useTranslation("tastings");
  const kickerId = useId();
  return (
    <section
      aria-labelledby={kickerId}
      className={cn(
        "relative -mx-5 mt-6 overflow-x-clip px-5 text-center wrap-break-word hyphens-auto",
        toneClasses[dramTone(dram)],
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 left-1/2 size-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-radial from-(--tone) to-transparent to-70% opacity-0 motion-safe:in-data-just-done:animate-autofill-bloom"
      />
      <Portrait name={dram.name} photoUrl={dram.photoUrl} />
      <div id={kickerId}>
        <Kicker className="mt-5">{t("past.favourite")}</Kicker>
      </div>
      <p className="mt-2 font-display text-[25px]/tight font-bold text-balance">{dram.name}</p>
    </section>
  );
}
