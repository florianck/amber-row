import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";

export function TooFewBottles({ cabinetId, count }: { cabinetId: string; count: number }) {
  const { t } = useTranslation("tastings");
  return (
    <section aria-labelledby="too-few-bottles-heading" className="px-2.5 pt-14 text-center">
      <h2 id="too-few-bottles-heading" className="font-display text-2xl font-bold">
        {t("tooFew.heading")}
      </h2>
      <p className="mt-2 text-[15px]/normal text-muted">{t("tooFew.explanation", { count })}</p>
      <Link to="/bottles/new" search={{ cabinet: cabinetId }} className={cn(buttonVariants(), "mt-6 w-full")}>
        {t("tooFew.addBottle")}
      </Link>
    </section>
  );
}
