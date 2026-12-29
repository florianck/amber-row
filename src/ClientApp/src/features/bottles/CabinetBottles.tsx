import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ListedBottle } from "../../apiClient/generated/data-contracts";
import { bottleQueries } from "./bottleQueries";
import { BottleRow } from "./lib/BottleRow";
import { EmptyCabinet } from "./lib/EmptyCabinet";
import { spiritCategories } from "../../apiClient/spiritCategories";

function RuleHeading({ id, children }: { id: string; children: string }) {
  return (
    <h2
      id={id}
      className="mx-5.5 mt-6.5 mb-2.5 flex items-center gap-3 font-sc text-[13px] font-semibold uppercase tracking-sc text-amber before:h-px before:flex-1 before:bg-linear-to-r before:from-transparent before:via-brass before:to-transparent after:h-px after:flex-1 after:bg-linear-to-r after:from-transparent after:via-brass after:to-transparent"
    >
      {children}
    </h2>
  );
}

function Rows({ bottles }: { bottles: ListedBottle[] }) {
  return (
    <ul>
      {bottles.map((bottle) => (
        <BottleRow key={bottle.id} bottle={bottle} />
      ))}
    </ul>
  );
}

function Finished({ bottles }: { bottles: ListedBottle[] }) {
  const { t } = useTranslation("bottles");
  return (
    <details aria-labelledby="finished-bottles" className="group mx-5 mt-7.5">
      <summary
        id="finished-bottles"
        className="flex cursor-pointer list-none justify-between rounded-field border border-line bg-surface px-4 py-3.25 text-sm text-muted focus-visible:shadow-focus [&::-webkit-details-marker]:hidden"
      >
        <span>{t("list.finished")} </span>
        <b className="font-semibold text-text">
          {bottles.length}
          <span aria-hidden="true" className="ml-1 inline-block transition-transform group-open:rotate-90">
            ›
          </span>
        </b>
      </summary>
      <div className="-mx-5 mt-2">
        <Rows bottles={bottles} />
      </div>
    </details>
  );
}

interface CabinetBottlesProps {
  cabinetId: string;
  tastingEntry?: ReactNode;
}

export function CabinetBottles({ cabinetId, tastingEntry }: CabinetBottlesProps) {
  const { t } = useTranslation("bottles");
  const { data: bottles } = useSuspenseQuery(bottleQueries.list(cabinetId));
  if (bottles.length === 0) {
    return <EmptyCabinet cabinetId={cabinetId} />;
  }
  const onMenu = bottles.filter((bottle) => bottle.onMenu);
  const offMenu = bottles.filter((bottle) => !bottle.onMenu && !bottle.finished);
  const finished = bottles.filter((bottle) => bottle.finished);
  const groups = spiritCategories
    .map((category) => ({ category, bottles: onMenu.filter((bottle) => bottle.spiritCategory === category) }))
    .filter((group) => group.bottles.length > 0);
  return (
    <div className="pb-6">
      <p className="px-5 pt-0.5 text-[13px] text-muted">{t("list.onMenu", { count: onMenu.length })}</p>
      {tastingEntry}
      {groups.map((group) => (
        <section key={group.category} aria-labelledby={`category-${group.category}`}>
          <RuleHeading id={`category-${group.category}`}>{t(`spiritCategory.${group.category}`)}</RuleHeading>
          <Rows bottles={group.bottles} />
        </section>
      ))}
      {offMenu.length === 0 ? null : (
        <section aria-labelledby="off-menu-bottles">
          <RuleHeading id="off-menu-bottles">{t("list.offMenu")}</RuleHeading>
          <Rows bottles={offMenu} />
        </section>
      )}
      {finished.length === 0 ? null : <Finished bottles={finished} />}
    </div>
  );
}
