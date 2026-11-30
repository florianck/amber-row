import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { ListedBottle } from "../../apiClient/generated/data-contracts";
import { bottleQueries } from "./bottleQueries";
import { BottleGlyph } from "./lib/BottleGlyph";
import { EmptyCabinet } from "./lib/EmptyCabinet";
import { formatNumber } from "./lib/numbers";
import { spiritCategories } from "./lib/spiritCategories";

function BottleRow({ bottle }: { bottle: ListedBottle }) {
  const { t } = useTranslation("bottles");
  const facts = [
    bottle.style,
    bottle.ageInYears === null ? null : t("list.age", { count: bottle.ageInYears }),
    bottle.alcoholByVolume === null ? null : `${formatNumber(bottle.alcoholByVolume)} %`,
  ].filter((fact) => fact !== null);
  return (
    <li className="border-line/60 not-first:border-t">
      <Link
        to="/bottles/$bottleId"
        params={{ bottleId: bottle.id }}
        className="flex items-center gap-3.25 px-5 py-2.25 focus-visible:shadow-focus"
      >
        <span className="flex h-15.5 w-11.5 flex-none items-end justify-center overflow-hidden rounded-xl bg-[radial-gradient(80%_70%_at_50%_85%,#3a260f,#17150f_80%)]">
          {bottle.photoUrl === null ? (
            <BottleGlyph height={54} />
          ) : (
            <img src={bottle.photoUrl} alt="" loading="lazy" className="size-full object-cover" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15.5px] font-semibold">{bottle.name}</span>
          {facts.length === 0 ? null : <span className="block text-[12.5px] text-muted">{facts.join(" · ")}</span>}
        </span>
        <span aria-hidden="true" className="text-muted">
          ›
        </span>
      </Link>
    </li>
  );
}

export function CabinetBottles({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  const { data: bottles } = useSuspenseQuery(bottleQueries.list(cabinetId));
  if (bottles.length === 0) {
    return <EmptyCabinet cabinetId={cabinetId} />;
  }
  const groups = spiritCategories
    .map((category) => ({ category, bottles: bottles.filter((bottle) => bottle.spiritCategory === category) }))
    .filter((group) => group.bottles.length > 0);
  return (
    <div>
      <p className="px-5 pt-0.5 text-[13px] text-muted">
        {t("list.onMenu", { count: bottles.filter((bottle) => bottle.onMenu).length })}
      </p>
      {groups.map((group) => (
        <section key={group.category} aria-labelledby={`category-${group.category}`}>
          <h2
            id={`category-${group.category}`}
            className="mx-5.5 mt-6.5 mb-2.5 flex items-center gap-3 font-sc text-[13px] font-semibold uppercase tracking-sc text-amber before:h-px before:flex-1 before:bg-linear-to-r before:from-transparent before:via-brass before:to-transparent after:h-px after:flex-1 after:bg-linear-to-r after:from-transparent after:via-brass after:to-transparent"
          >
            {t(`spiritCategory.${group.category}`)}
          </h2>
          <ul>
            {group.bottles.map((bottle) => (
              <BottleRow key={bottle.id} bottle={bottle} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
