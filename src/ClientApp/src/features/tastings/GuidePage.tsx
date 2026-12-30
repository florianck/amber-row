import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { shownDram } from "./guideStep";
import { GuideBar } from "./lib/GuideBar";
import { GuideDram } from "./lib/GuideDram";
import { GuideProgress } from "./lib/GuideProgress";
import { GuideScreen } from "./lib/GuideScreen";
import { GuideTop } from "./lib/GuideTop";
import { useGuideSteps } from "./lib/useGuideSteps";
import { tastingQueries } from "./tastingQueries";

export function GuidePage({ tastingId, dram: asked }: { tastingId: string; dram: number }) {
  const { t } = useTranslation("tastings");
  const {
    data: { drams, completedAt },
  } = useSuspenseQuery(tastingQueries.detail(tastingId));
  const dram = shownDram(asked, drams.length);
  const steps = useGuideSteps(dram);
  const current = drams[dram - 1];
  if (current === undefined) {
    return null;
  }
  const place = t("guide.position", { number: dram, total: drams.length });
  return (
    <GuideScreen dram={current}>
      <GuideTop tastingId={tastingId} place={place} steps={steps} />
      <GuideProgress tastingId={tastingId} drams={drams} dram={dram} steps={steps} />
      <GuideDram
        key={current.id}
        drams={drams}
        dram={current}
        number={dram}
        place={place}
        resumableIn={completedAt === null ? tastingId : undefined}
      />
      <GuideBar tastingId={tastingId} dram={dram} count={drams.length} completed={completedAt !== null} steps={steps} />
    </GuideScreen>
  );
}
