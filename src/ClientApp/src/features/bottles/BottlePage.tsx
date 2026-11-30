import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../apiClient/generated/data-contracts";
import { Kicker } from "../../components/ornament";
import { bottleQueries } from "./bottleQueries";
import { BottleGlyph } from "./lib/BottleGlyph";
import { countryName } from "./lib/countries";
import { formatNumber } from "./lib/numbers";
import { OwnerTools } from "./lib/OwnerTools";

interface Fact {
  key: string;
  value: string;
  label: string;
}

function useFacts(bottle: Bottle): Fact[] {
  const { t } = useTranslation("bottles");
  const origin = bottle.country === null ? bottle.region : countryName(bottle.country);
  const facts: (Fact | null)[] = [
    bottle.ageInYears === null
      ? null
      : { key: "age", value: t("page.ageValue", { count: bottle.ageInYears }), label: t("page.age") },
    bottle.alcoholByVolume === null
      ? null
      : { key: "alcohol", value: `${formatNumber(bottle.alcoholByVolume)} %`, label: t("page.alcohol") },
    bottle.volumeInMillilitres === null
      ? null
      : { key: "volume", value: `${formatNumber(bottle.volumeInMillilitres)} ml`, label: t("page.volume") },
    origin === null
      ? null
      : {
          key: "origin",
          value: origin,
          label: bottle.country !== null && bottle.region !== null ? bottle.region : t("page.origin"),
        },
  ];
  return facts.filter((fact) => fact !== null);
}

function Facts({ bottle }: { bottle: Bottle }) {
  const facts = useFacts(bottle);
  return facts.length === 0 ? null : (
    <dl className="mt-4.5 flex border-y border-line">
      {facts.map((fact) => (
        <div
          key={fact.key}
          className="flex min-w-0 flex-1 flex-col-reverse px-1 py-2.75 not-first:border-l not-first:border-line"
        >
          <dt className="font-sc text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">{fact.label}</dt>
          <dd className="text-base font-semibold text-amber-hi">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TastingNotes({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  const texts = bottle.texts.find((entry) => entry.language === bottle.sourceLanguage);
  const notes = (["nose", "palate", "finish"] as const)
    .map((note) => ({ note, text: texts?.[note] ?? null }))
    .filter((entry) => entry.text !== null);
  return (
    <>
      {(texts?.description ?? null) === null ? null : (
        <p className="mt-4.5 font-display text-[17px]/[1.55] text-[#ebe1d1] italic">{texts?.description}</p>
      )}
      {notes.length === 0 ? null : (
        <section aria-labelledby="tasting-heading" className="mt-6 text-left">
          <h2
            id="tasting-heading"
            className="flex items-center gap-3 font-sc text-[13px] font-semibold uppercase tracking-sc text-amber before:h-px before:flex-1 before:bg-linear-to-r before:from-transparent before:via-brass before:to-transparent after:h-px after:flex-1 after:bg-linear-to-r after:from-transparent after:via-brass after:to-transparent"
          >
            {t("page.tasting")}
          </h2>
          <dl>
            {notes.map(({ note, text }) => (
              <div key={note}>
                <dt className="mt-3 font-sc text-[12.5px] font-semibold uppercase tracking-[0.22em] text-amber">
                  {t(`page.${note}`)}
                </dt>
                <dd className="font-classic text-lg/[1.35] font-medium italic">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </>
  );
}

export function BottlePage({ bottleId }: { bottleId: string }) {
  const { t } = useTranslation("bottles");
  const { data: bottle } = useSuspenseQuery(bottleQueries.detail(bottleId));
  return (
    <article className="pb-10">
      <div className="relative flex h-65 items-end justify-center bg-[radial-gradient(70%_60%_at_50%_76%,#5a3812_0%,#23170b_45%,var(--color-bg)_100%)] pb-16">
        <Link
          to="/cabinets/$cabinetId"
          params={{ cabinetId: bottle.cabinetId }}
          aria-label={t("page.back")}
          className="absolute top-3 left-4.5 flex size-10 items-center justify-center rounded-full bg-black/45 text-[17px] focus-visible:shadow-focus"
        >
          <span aria-hidden="true">‹</span>
        </Link>
        <BottleGlyph height={170} />
      </div>
      <div className="relative -mt-10 px-5.5 text-center">
        <Kicker>
          {[t(`spiritCategory.${bottle.spiritCategory}`), bottle.style].filter((part) => part !== null).join(" · ")}
        </Kicker>
        <h1 className="mt-2 mb-1 font-display text-[31px]/[1.1] font-bold">{bottle.name}</h1>
        {bottle.producer === null ? null : (
          <p className="font-classic text-lg font-medium text-muted italic">{bottle.producer}</p>
        )}
        <Facts bottle={bottle} />
        <TastingNotes bottle={bottle} />
      </div>
      <OwnerTools bottle={bottle} />
    </article>
  );
}
