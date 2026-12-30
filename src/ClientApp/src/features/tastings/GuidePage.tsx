import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { dramTone, toneClasses } from "./dramTone";
import { shownDram } from "./guideStep";
import { GuideBar } from "./lib/GuideBar";
import { GuideDram } from "./lib/GuideDram";
import { GuideProgress } from "./lib/GuideProgress";
import { GuideTop } from "./lib/GuideTop";
import { useGuideSteps } from "./lib/useGuideSteps";
import { tastingQueries } from "./tastingQueries";

export function GuidePage({ tastingId, dram: asked }: { tastingId: string; dram: number }) {
  const { t } = useTranslation("tastings");
  const {
    data: { drams },
  } = useSuspenseQuery(tastingQueries.detail(tastingId));
  const dram = shownDram(asked, drams.length);
  const steps = useGuideSteps(dram);
  const current = drams[dram - 1];
  if (current === undefined) {
    return null;
  }
  const place = t("guide.position", { number: dram, total: drams.length });
  return (
    <div
      data-slot="guide"
      className={`relative isolate flex min-h-dvh flex-col transition-[--tone] duration-600 ease-settle motion-reduce:transition-none ${toneClasses[dramTone(current)]}`}
    >
      <GuideTop tastingId={tastingId} place={place} steps={steps} />
      <GuideProgress tastingId={tastingId} drams={drams} dram={dram} steps={steps} />
      <GuideDram key={current.id} drams={drams} dram={current} number={dram} place={place} />
      <GuideBar tastingId={tastingId} dram={dram} count={drams.length} steps={steps} />
    </div>
  );
}
