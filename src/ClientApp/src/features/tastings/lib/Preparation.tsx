import { useTranslation } from "react-i18next";
import { SectionHeading } from "../../../components/ornament";

const centilitresPerTaster = 2;

export function Preparation({ tasters }: { tasters: number }) {
  const { t } = useTranslation("tastings");
  const steps = [
    t("preparation.level", { amount: tasters * centilitresPerTaster }),
    t("preparation.glasses"),
    t("preparation.water"),
    t("preparation.snacks"),
    t("preparation.food"),
    t("preparation.wayHome"),
  ];
  return (
    <section aria-labelledby="preparation-heading" className="mt-8">
      <SectionHeading id="preparation-heading">{t("preparation.heading")}</SectionHeading>
      <ul className="mt-3 grid gap-3">
        {steps.map((step) => (
          <li key={step} className="flex gap-2.5 text-[14.5px]/normal">
            <span aria-hidden="true" className="text-[11px]/5.5 text-amber">
              ✦
            </span>
            {step}
          </li>
        ))}
      </ul>
    </section>
  );
}
