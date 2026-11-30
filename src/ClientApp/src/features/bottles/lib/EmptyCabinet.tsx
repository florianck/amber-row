import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { AddBottleSheet } from "./AddBottleSheet";

export function EmptyCabinet({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  return (
    <section aria-labelledby="empty-cabinet-heading" className="px-7.5 pt-18 text-center">
      <h2 id="empty-cabinet-heading" className="font-display text-2xl font-bold">
        {t("list.empty.heading")}
      </h2>
      <p className="mt-2 text-[15px]/normal text-muted">{t("list.empty.explanation")}</p>
      <AddBottleSheet
        cabinetId={cabinetId}
        trigger={
          <button type="button" className={cn(buttonVariants({ variant: "primary" }), "mt-6 w-full")}>
            <span aria-hidden="true">＋</span>
            {t("list.empty.addFirstBottle")}
          </button>
        }
      />
    </section>
  );
}
