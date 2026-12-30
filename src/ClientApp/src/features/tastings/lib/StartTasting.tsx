import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { lastShownDram } from "../../../state/lastShownDram";
import { requestedDram, shownDram } from "../guideStep";
import { guideStart } from "./useGuideSteps";

export function StartTasting({ tastingId, count }: { tastingId: string; count: number }) {
  const { t } = useTranslation("tastings");
  const shown = lastShownDram(tastingId);
  const dram = shownDram(requestedDram(shown), count);
  return (
    <div className="sticky bottom-0 z-1 -mx-5 mt-2 bg-linear-to-b from-bg/0 to-bg to-40% px-5 pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Link
        to="/tastings/$tastingId/guide"
        params={{ tastingId }}
        search={{ dram }}
        state={guideStart}
        className={cn(buttonVariants(), "w-full focus-visible:shadow-focus")}
      >
        {shown === undefined ? t("tasting.start") : t("tasting.resume", { number: dram })}
      </Link>
    </div>
  );
}
