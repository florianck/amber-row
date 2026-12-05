import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../apiClient/generated/data-contracts";
import { buttonVariants } from "../../components/button";
import { cn } from "../../components/cn";
import { BottleDescription, type DescribedBottle } from "./BottleDescription";
import { bottleQueries } from "./bottleQueries";
import { type MenuPageSlot, OwnerTools } from "./lib/OwnerTools";

function described(bottle: Bottle): DescribedBottle {
  const texts = bottle.texts.find((entry) => entry.language === bottle.sourceLanguage);
  return {
    ...bottle,
    description: texts?.description ?? null,
    nose: texts?.nose ?? null,
    palate: texts?.palate ?? null,
    finish: texts?.finish ?? null,
  };
}

function BackToCabinet({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  return (
    <Link
      to="/cabinets/$cabinetId"
      params={{ cabinetId }}
      aria-label={t("page.back")}
      className={cn(buttonVariants({ variant: "overlay", size: "icon" }), "focus-visible:shadow-focus")}
    >
      <span aria-hidden="true">‹</span>
    </Link>
  );
}

export function BottlePage({ bottleId, menuPage }: { bottleId: string; menuPage: MenuPageSlot }) {
  const { data: bottle } = useSuspenseQuery(bottleQueries.detail(bottleId));
  return (
    <article className="pb-10">
      <BottleDescription bottle={described(bottle)} back={<BackToCabinet cabinetId={bottle.cabinetId} />} />
      <OwnerTools bottle={bottle} menuPage={menuPage} />
    </article>
  );
}
