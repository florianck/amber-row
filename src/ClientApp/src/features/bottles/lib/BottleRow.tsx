import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { ListedBottle } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { Photo } from "../../../components/photo";
import { formatNumber } from "../../../i18n/numbers";
import { askAgain } from "../../../state/freshness";
import { bottleQueries } from "../bottleQueries";

export function BottleRow({ bottle }: { bottle: ListedBottle }) {
  const { t } = useTranslation("bottles");
  const queryClient = useQueryClient();
  const facts = [
    bottle.style,
    bottle.ageInYears === null ? null : t("list.age", { count: bottle.ageInYears }),
    bottle.alcoholByVolume === null ? null : `${formatNumber(bottle.alcoholByVolume)} %`,
  ].filter((fact) => fact !== null);
  return (
    <li data-on-menu={bottle.onMenu} className="group border-line/60 not-first:border-t">
      <Link
        to="/bottles/$bottleId"
        params={{ bottleId: bottle.id }}
        onClick={() => {
          askAgain(queryClient, bottleQueries.detail(bottle.id));
        }}
        className="flex items-center gap-3.25 px-5 py-2.25 focus-visible:shadow-focus"
      >
        <span className="flex h-15.5 w-11.5 flex-none items-end justify-center overflow-hidden rounded-xl bg-[radial-gradient(80%_70%_at_50%_85%,#3a260f,#17150f_80%)] group-data-[on-menu=false]:brightness-60 group-data-[on-menu=false]:grayscale-85">
          {bottle.photoUrl === null ? (
            <BottleGlyph height={54} />
          ) : (
            <Photo
              key={bottle.photoUrl}
              src={bottle.photoUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15.5px] font-semibold group-data-[on-menu=false]:text-muted">
            {bottle.name}
          </span>
          {facts.length === 0 ? null : <span className="block text-[12.5px] text-muted">{facts.join(" · ")}</span>}
        </span>
        <span aria-hidden="true" className="text-muted">
          ›
        </span>
      </Link>
    </li>
  );
}
