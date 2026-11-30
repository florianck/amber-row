import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../components/button";
import { cn } from "../../components/cn";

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

export function AddBottleComingSoon() {
  const { t } = useTranslation("cabinets");
  return (
    <div className="flex min-h-dvh flex-col px-7.5 pt-18 pb-10 text-center">
      <h1 className="font-display text-2xl font-bold">{t("comingSoon.addBottle.heading")}</h1>
      <p className="mt-2 text-[15px]/normal text-muted">{t("comingSoon.addBottle.explanation")}</p>
      <Link to="/" className={cn(buttonVariants({ variant: "ghost" }), "mt-6 w-full")}>
        {t("comingSoon.back")}
      </Link>
    </div>
  );
}
