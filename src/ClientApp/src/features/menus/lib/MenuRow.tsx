import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { MenuBottle } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { countryName } from "../../../i18n/countries";
import { formatNumber } from "../../../i18n/numbers";
import { previewSearch } from "../ownerPreview";
import { Photo } from "../../../components/photo";

function useLeaderValue(bottle: MenuBottle): string | null {
  const { t } = useTranslation("menus");
  if (bottle.ageInYears !== null) {
    return t("guest.ageValue", { count: bottle.ageInYears });
  }
  return bottle.alcoholByVolume === null ? null : `${formatNumber(bottle.alcoholByVolume)} %`;
}

function origin(bottle: MenuBottle): string | null {
  return bottle.region ?? (bottle.country === null ? null : countryName(bottle.country));
}

export function MenuRow({ cabinetId, preview, bottle }: { cabinetId: string; preview: boolean; bottle: MenuBottle }) {
  const value = useLeaderValue(bottle);
  const details = [bottle.style, origin(bottle)].filter((detail) => detail !== null);
  return (
    <li className="border-line/60 not-first:border-t">
      <Link
        to="/menu/$cabinetId/$bottleId"
        params={{ cabinetId, bottleId: bottle.id }}
        search={previewSearch(preview)}
        className="flex items-center gap-3.25 px-5 py-2.25 focus-visible:shadow-focus"
      >
        <span className="flex h-15.5 w-11.5 flex-none items-end justify-center overflow-hidden rounded-xl bg-[radial-gradient(80%_70%_at_50%_85%,#3a260f,#17150f_80%)]">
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
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 truncate text-[15.5px] font-semibold">{bottle.name}</span>
            {value === null ? null : (
              <>
                <span aria-hidden="true" className="flex-1 -translate-y-1 border-b border-dotted border-faint" />
                <span className="flex-none font-sc text-sm font-semibold tracking-[0.08em] text-amber">{value}</span>
              </>
            )}
          </span>
          {details.length === 0 ? null : <span className="block text-[12.5px] text-muted">{details.join(" · ")}</span>}
        </span>
      </Link>
    </li>
  );
}
