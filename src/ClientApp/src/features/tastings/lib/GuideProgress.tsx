import { useLinkProps } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { Glass, type GlassState } from "../GlassRow";
import { dramTone } from "../dramTone";
import type { GuideSteps } from "./useGuideSteps";

interface GuideProgressProps {
  tastingId: string;
  drams: Dram[];
  dram: number;
  steps: GuideSteps;
}

function glassState(number: number, current: number): GlassState {
  if (number === current) {
    return "full";
  }
  return number < current ? "lastDrop" : "empty";
}

interface GlassLinkProps {
  tastingId: string;
  entry: Dram;
  number: number;
  current: number;
  steps: GuideSteps;
}

function GlassLink({ tastingId, entry, number, current, steps }: GlassLinkProps) {
  const { t } = useTranslation("tastings");
  const link = useLinkProps({
    to: "/tastings/$tastingId/guide",
    params: { tastingId },
    search: { dram: number },
    ...steps.stepTo(number),
  });
  return (
    <a
      {...link}
      aria-current={number === current ? "step" : undefined}
      aria-label={t("guide.dram", { number, name: entry.name })}
      className="grid size-11 place-items-center rounded-full focus-visible:shadow-focus"
    >
      <Glass tone={dramTone(entry)} state={glassState(number, current)} height={number === current ? 40 : 30} />
    </a>
  );
}

export function GuideProgress({ tastingId, drams, dram, steps }: GuideProgressProps) {
  const { t } = useTranslation("tastings");
  return (
    <nav aria-label={t("guide.progress")}>
      <ol className="flex justify-center gap-0.5">
        {drams.map((entry, index) => (
          <li key={entry.id}>
            <GlassLink tastingId={tastingId} entry={entry} number={index + 1} current={dram} steps={steps} />
          </li>
        ))}
      </ol>
    </nav>
  );
}
