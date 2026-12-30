import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../../components/icon-link";
import type { GuideSteps } from "./useGuideSteps";

interface GuideTopProps {
  tastingId: string;
  place: string;
  steps: GuideSteps;
}

const light = (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute top-0 left-1/2 -z-10 h-[min(72dvh,40rem)] w-[min(150vw,54rem)] -translate-x-1/2 bg-[radial-gradient(50%_46%_at_50%_54%,color-mix(in_srgb,color-mix(in_oklab,var(--tone)_38%,#5a3010)_85%,transparent),color-mix(in_srgb,color-mix(in_oklab,var(--tone)_25%,#5a3010)_30%,transparent)_58%,transparent)]"
  />
);

export function GuideTop({ tastingId, place, steps }: GuideTopProps) {
  const { t } = useTranslation("tastings");
  return (
    <>
      {light}
      <header className="grid min-h-14 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 px-4.5 py-1.5">
        <IconLink
          render={
            <Link to="/tastings/$tastingId" params={{ tastingId }} {...steps.leave} aria-label={t("guide.close")} />
          }
        >
          ✕
        </IconLink>
        <p aria-hidden="true" className="text-center text-sm text-muted">
          {place}
        </p>
      </header>
    </>
  );
}
