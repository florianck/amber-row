import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { cn } from "../../../components/cn";
import { Photo } from "../../../components/photo";
import { countryName } from "../../../i18n/countries";
import { Glass } from "../GlassRow";
import { dramTone, toneClasses } from "../dramTone";

interface FavouriteCardProps {
  dram: Dram;
  number: number;
  chosen: boolean;
  onChoose: () => void;
}

export function FavouriteCard({ dram, number, chosen, onChoose }: FavouriteCardProps) {
  const { t } = useTranslation("tastings");
  const tone = dramTone(dram);
  const origin = dram.region ?? (dram.country === null ? null : countryName(dram.country));
  const facts = [t("favourite.place", { number }), origin];
  return (
    <label
      className={cn(
        "relative flex cursor-pointer items-center gap-4 rounded-2xl border border-line bg-surface px-4 py-3 transition-[background-color,border-color,box-shadow] duration-300 ease-settle has-checked:border-amber has-checked:bg-[radial-gradient(90%_130%_at_12%_100%,color-mix(in_srgb,var(--tone)_34%,transparent),transparent_75%)] has-checked:shadow-[0_0_0_3px_rgb(226_162_76/0.12)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-amber-hi motion-reduce:transition-none",
        toneClasses[tone],
      )}
    >
      <input type="radio" name="favourite" checked={chosen} onChange={onChoose} className="absolute opacity-0" />
      {chosen ? (
        <span aria-hidden="true" className="absolute top-2 right-3 text-sm text-amber-hi">
          ✓
        </span>
      ) : null}
      <span className="flex h-23 w-14.5 flex-none items-end justify-center overflow-hidden rounded-xl">
        {dram.photoUrl === null ? (
          <BottleGlyph height={84} />
        ) : (
          <Photo key={dram.photoUrl} src={dram.photoUrl} alt="" className="size-full object-cover" />
        )}
      </span>
      <span className="min-w-0 flex-1 wrap-break-word hyphens-auto">
        <span className="block font-display text-lg/tight font-bold">{dram.name}</span>
        <span className="mt-0.5 block text-[12.5px] text-muted">{facts.filter(Boolean).join(" · ")}</span>
      </span>
      <span className="flex-none">
        <Glass tone={tone} state={chosen ? "full" : "empty"} height={48} />
      </span>
    </label>
  );
}
