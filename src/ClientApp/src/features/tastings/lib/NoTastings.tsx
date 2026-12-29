import { useTranslation } from "react-i18next";
import { GlassRow } from "../GlassRow";

export function NoTastings() {
  const { t } = useTranslation("tastings");
  return (
    <section aria-labelledby="no-tastings-heading" className="px-2.5 pt-14 text-center">
      <GlassRow tones={[1, 3, 5]} />
      <h2 id="no-tastings-heading" className="mt-7 font-display text-2xl font-bold">
        {t("list.empty.heading")}
      </h2>
      <p className="mt-2 text-[15px]/normal text-muted">{t("list.empty.explanation")}</p>
    </section>
  );
}
