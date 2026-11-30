import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../components/button";
import { cn } from "../../components/cn";

export function CabinetNotFound() {
  const { t } = useTranslation("cabinets");
  return (
    <div className="flex min-h-dvh flex-col px-7.5 pt-18 pb-10 text-center">
      <h1 className="font-display text-2xl font-bold">{t("notFound.heading")}</h1>
      <p className="mt-2 text-[15px]/normal text-muted">{t("notFound.explanation")}</p>
      <Link to="/" className={cn(buttonVariants({ variant: "ghost" }), "mt-6 w-full")}>
        {t("notFound.home")}
      </Link>
    </div>
  );
}
