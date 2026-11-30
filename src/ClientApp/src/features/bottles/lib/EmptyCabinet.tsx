import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { useConnection } from "../../../components/connection";
import { AddBottleSheet } from "./AddBottleSheet";

export function EmptyCabinet({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  const connection = useConnection();
  const trigger = (
    <button
      type="button"
      aria-disabled={connection.offline}
      aria-describedby={connection.describedBy}
      className={cn(buttonVariants({ variant: "primary" }), "mt-6 w-full")}
    >
      <span aria-hidden="true">＋</span>
      {t("list.empty.addFirstBottle")}
    </button>
  );
  return (
    <section aria-labelledby="empty-cabinet-heading" className="px-7.5 pt-18 text-center">
      <h2 id="empty-cabinet-heading" className="font-display text-2xl font-bold">
        {t("list.empty.heading")}
      </h2>
      <p className="mt-2 text-[15px]/normal text-muted">{t("list.empty.explanation")}</p>
      {connection.offline ? (
        <div className="opacity-50">
          {trigger}
          {connection.hint}
        </div>
      ) : (
        <AddBottleSheet cabinetId={cabinetId} trigger={trigger} />
      )}
    </section>
  );
}
