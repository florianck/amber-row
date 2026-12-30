import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import type { GuideSteps } from "./useGuideSteps";

interface GuideBarProps {
  tastingId: string;
  dram: number;
  count: number;
  steps: GuideSteps;
}

const roundClasses = cn(
  buttonVariants({ variant: "secondary", size: "icon" }),
  "size-13 text-xl focus-visible:shadow-focus",
);

const wideClasses = cn(
  buttonVariants(),
  "h-auto min-h-13 min-w-0 shrink py-2 text-center whitespace-normal focus-visible:shadow-focus",
);

function Onwards({ tastingId, dram, count, steps }: GuideBarProps) {
  const { t } = useTranslation("tastings");
  return dram < count ? (
    <Link
      to="/tastings/$tastingId/guide"
      params={{ tastingId }}
      search={{ dram: dram + 1 }}
      {...steps.stepTo(dram + 1)}
      className={wideClasses}
    >
      {t("guide.next", { number: dram + 1 })}
    </Link>
  ) : (
    <Link to="/tastings/$tastingId" params={{ tastingId }} {...steps.leave} className={wideClasses}>
      {t("guide.toOverview")}
    </Link>
  );
}

function Back({ tastingId, dram, steps }: GuideBarProps) {
  const { t } = useTranslation("tastings");
  return dram === 1 ? (
    <Link
      to="/tastings/$tastingId"
      params={{ tastingId }}
      {...steps.leave}
      aria-label={t("guide.backToTasting")}
      className={roundClasses}
    >
      <span aria-hidden="true">‹</span>
    </Link>
  ) : (
    <Link
      to="/tastings/$tastingId/guide"
      params={{ tastingId }}
      search={{ dram: dram - 1 }}
      {...steps.previous}
      aria-label={t("guide.previous")}
      className={roundClasses}
    >
      <span aria-hidden="true">‹</span>
    </Link>
  );
}

export function GuideBar(props: GuideBarProps) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto grid grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-3 bg-linear-to-b from-bg/0 to-bg to-35% px-5 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Back {...props} />
      <Onwards {...props} />
    </div>
  );
}
