import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../components/button";
import { cn } from "../../components/cn";

export function EmptyCabinet() {
  const { t } = useTranslation("cabinets");
  return (
    <section aria-labelledby="empty-cabinet-heading" className="px-7.5 pt-18 text-center">
      <h2 id="empty-cabinet-heading" className="font-display text-2xl font-bold">
        {t("empty.heading")}
      </h2>
      <p className="mt-2 text-[15px]/normal text-muted">{t("empty.explanation")}</p>
      <Link to="/bottles/new" className={cn(buttonVariants({ variant: "primary" }), "mt-6 w-full")}>
        <span aria-hidden="true">＋</span>
        {t("empty.addFirstBottle")}
      </Link>
    </section>
  );
}
