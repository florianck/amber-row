import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { Photo } from "../../../components/photo";
import { formatNumber } from "../../../i18n/numbers";

interface DramRowProps {
  dram: Dram;
  number: number;
  hint: string | undefined;
  style?: CSSProperties;
}

export function DramRow({ dram, number, hint, style }: DramRowProps) {
  const { t } = useTranslation(["tastings", "bottles"]);
  const facts = [
    dram.style,
    dram.ageInYears === null ? null : t("list.age", { ns: "bottles", count: dram.ageInYears }),
    dram.alcoholByVolume === null ? null : `${formatNumber(dram.alcoholByVolume)} %`,
  ].filter((fact) => fact !== null);
  return (
    <li
      data-gone={!dram.available}
      style={style}
      className="group arrives flex items-center gap-3 border-line/60 py-3 not-first:border-t"
    >
      <span aria-hidden="true" className="w-4 flex-none text-center font-display text-xl font-bold text-amber">
        {number}
      </span>
      <span className="flex h-19.5 w-13.5 flex-none items-end justify-center overflow-hidden rounded-xl bg-[radial-gradient(80%_70%_at_50%_85%,#3a260f,#17150f_80%)]">
        {dram.photoUrl === null ? (
          <BottleGlyph height={66} />
        ) : (
          <Photo
            key={dram.photoUrl}
            src={dram.photoUrl}
            alt=""
            className="size-full object-cover group-data-[gone=true]:brightness-60 group-data-[gone=true]:grayscale-85"
          />
        )}
      </span>
      <div className="min-w-0 flex-1 wrap-break-word">
        <p className="text-[15.5px]/snug font-semibold">{dram.name}</p>
        {facts.length === 0 ? null : <p className="mt-0.5 text-[12.5px] text-muted">{facts.join(" · ")}</p>}
        {hint === undefined ? null : <p className="mt-1 font-classic text-[17px]/tight text-amber-hi italic">{hint}</p>}
        {dram.available ? null : (
          <p className="mt-1.5 inline-block rounded-pill border border-danger/40 px-2.5 py-0.5 text-[12px] text-danger">
            {t("tasting.gone")}
          </p>
        )}
      </div>
    </li>
  );
}
