import { useTranslation } from "react-i18next";

export function MenuComingSoon() {
  const { t } = useTranslation("cabinets");
  return (
    <section aria-labelledby="menu-heading" className="px-7.5 pt-18 text-center">
      <h2 id="menu-heading" className="font-display text-2xl font-bold">
        {t("comingSoon.menu.heading")}
      </h2>
      <p className="mt-2 text-[15px]/normal text-muted">{t("comingSoon.menu.explanation")}</p>
    </section>
  );
}
