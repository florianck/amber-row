import { Link } from "@tanstack/react-router";
import { type CSSProperties, type ReactNode, useId } from "react";
import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { cn } from "../../../components/cn";
import { Photo } from "../../../components/photo";
import { formatNumber } from "../../../i18n/numbers";

type ShownDram = Pick<Dram, "name" | "style" | "ageInYears" | "alcoholByVolume" | "photoUrl" | "available">;

interface DramRowProps {
  dram: ShownDram;
  number: number;
  hint: string | undefined;
  style?: CSSProperties;
  note?: string | undefined;
  goneAction?: ReactNode;
  past?: { bottleId: string | null };
  children?: ReactNode;
}

function DramPicture({ photoUrl }: { photoUrl: ShownDram["photoUrl"] }) {
  return (
    <span className="flex h-19.5 w-13.5 flex-none items-end justify-center overflow-hidden rounded-xl bg-[radial-gradient(80%_70%_at_50%_85%,#3a260f,#17150f_80%)]">
      {photoUrl === null ? (
        <BottleGlyph height={66} />
      ) : (
        <Photo
          key={photoUrl}
          src={photoUrl}
          alt=""
          className="size-full object-cover group-data-[gone=true]:brightness-60 group-data-[gone=true]:grayscale-85"
        />
      )}
    </span>
  );
}

function Gone({ action }: { action: ReactNode }) {
  const { t } = useTranslation("tastings");
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3">
      <p className="rounded-pill border border-danger/40 px-2.5 py-0.5 text-[12px] text-danger">{t("tasting.gone")}</p>
      {action}
    </div>
  );
}

function BottleLink({ bottleId, name }: { bottleId: string; name: string }) {
  return (
    <Link
      to="/bottles/$bottleId"
      params={{ bottleId }}
      className="rounded-field after:absolute after:inset-0 focus-visible:after:shadow-focus"
    >
      {name}
    </Link>
  );
}

export function DramRow({ dram, number, hint, style, note, goneAction, past, children }: DramRowProps) {
  const { t } = useTranslation(["tastings", "bottles"]);
  const nameId = useId();
  const editable = children !== undefined;
  const gone = past === undefined && !dram.available;
  const facts = [
    dram.style,
    dram.ageInYears === null ? null : t("list.age", { ns: "bottles", count: dram.ageInYears }),
    dram.alcoholByVolume === null ? null : `${formatNumber(dram.alcoholByVolume)} %`,
  ].filter((fact) => fact !== null);
  return (
    <li
      data-gone={gone}
      style={style}
      tabIndex={editable ? -1 : undefined}
      aria-labelledby={editable ? nameId : undefined}
      className={cn(
        "group flex items-center gap-3",
        editable
          ? "scroll-mb-40 flex-wrap rounded-field border border-line bg-surface p-3 focus-visible:shadow-focus"
          : "arrives relative border-line/60 py-3 not-first:border-t",
      )}
    >
      <span aria-hidden="true" className="w-4 flex-none text-center font-display text-xl font-bold text-amber">
        {number}
      </span>
      <DramPicture photoUrl={dram.photoUrl} />
      <div className="min-w-0 flex-1 wrap-break-word">
        <p id={nameId} className="text-[15.5px]/snug font-semibold">
          {past === undefined || past.bottleId === null ? (
            dram.name
          ) : (
            <BottleLink bottleId={past.bottleId} name={dram.name} />
          )}
        </p>
        {facts.length === 0 ? null : <p className="mt-0.5 text-[12.5px] text-muted">{facts.join(" · ")}</p>}
        {note === undefined ? null : <p className="mt-1 text-[12.5px] text-muted">{note}</p>}
        {hint === undefined ? null : <p className="mt-1 font-classic text-[17px]/tight text-amber-hi italic">{hint}</p>}
        {gone ? <Gone action={goneAction} /> : null}
      </div>
      {past === undefined || past.bottleId === null ? null : (
        <span aria-hidden="true" className="flex-none text-muted">
          ›
        </span>
      )}
      {children}
    </li>
  );
}
