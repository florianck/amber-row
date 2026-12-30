import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { fewestDrams } from "./WhiskyChoice";

interface TooFewBottlesProps {
  cabinetId: string;
  count: number;
  offMenu?: number;
}

export function TooFewBottles({ cabinetId, count, offMenu = 0 }: TooFewBottlesProps) {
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
      {offMenu > 0 && count + offMenu >= fewestDrams ? (
        <>
          <p className="mt-6 text-[15px]/normal text-muted">{t("tooFew.offMenu")}</p>
          <Link
            to="/tastings/new/by-hand"
            search={{ cabinet: cabinetId }}
            className={cn(buttonVariants({ variant: "ghost" }), "mt-4 w-full")}
          >
            {t("errors.byHand")}
          </Link>
        </>
      ) : null}
    </section>
  );
}
