import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { guideStart } from "./useGuideSteps";

export function StartTasting({ tastingId }: { tastingId: string }) {
  const { t } = useTranslation("tastings");
  return (
    <div className="sticky bottom-0 z-1 -mx-5 mt-2 bg-linear-to-b from-bg/0 to-bg to-40% px-5 pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Link
        to="/tastings/$tastingId/guide"
        params={{ tastingId }}
        search={{ dram: 1 }}
        state={guideStart}
        className={cn(buttonVariants(), "w-full focus-visible:shadow-focus")}
      >
        {t("tasting.start")}
      </Link>
    </div>
  );
}
