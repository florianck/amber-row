import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { MenuSection, SpiritCategory } from "../../apiClient/generated/data-contracts";
import { Kicker, Ornament } from "../../components/ornament";
import { MenuRow } from "./lib/MenuRow";
import { menuQueries } from "./menuQueries";
import { OwnerPreviewBar } from "./OwnerPreviewBar";
import { previewSearch } from "./ownerPreview";

interface Chosen {
  cabinetId: string;
  spiritCategory: SpiritCategory | undefined;
  preview: boolean;
}

function Chip({ cabinetId, spiritCategory, preview, children }: Chosen & { children: ReactNode }) {
  return (
    <Link
      to="/menu/$cabinetId"
      params={{ cabinetId }}
      search={{ spiritCategory, ...previewSearch(preview) }}
      activeOptions={{ explicitUndefined: true }}
      className="group flex min-h-11 items-center"
    >
      <span className="rounded-pill border border-line bg-surface px-3.25 py-1.75 text-[13px] font-medium whitespace-nowrap text-muted transition-[scale,background-color] duration-250 ease-settle group-active:duration-0 motion-safe:group-active:scale-95 group-aria-[current=page]:border-transparent group-aria-[current=page]:bg-amber group-aria-[current=page]:text-on-amber">
        {children}
      </span>
    </Link>
  );
}

function SpiritCategoryChips({
  cabinetId,
  preview,
  sections,
}: {
  cabinetId: string;
  preview: boolean;
  sections: MenuSection[];
}) {
  const { t } = useTranslation("menus");
  const { t: names } = useTranslation("bottles");
  return (
    <nav aria-label={t("guest.categories")}>
      <ul className="flex gap-2 overflow-x-auto overscroll-x-contain px-5 pt-2.5">
        <li>
          <Chip cabinetId={cabinetId} spiritCategory={undefined} preview={preview}>
            {t("guest.all")}
          </Chip>
        </li>
        {sections.map((section) => (
          <li key={section.spiritCategory}>
            <Chip cabinetId={cabinetId} spiritCategory={section.spiritCategory} preview={preview}>
              {names(`spiritCategory.${section.spiritCategory}`)}
            </Chip>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Section({ cabinetId, preview, section }: { cabinetId: string; preview: boolean; section: MenuSection }) {
  const { t: names } = useTranslation("bottles");
  const headingId = `menu-section-${section.spiritCategory}`;
  return (
    <section aria-labelledby={headingId}>
      <h2
        id={headingId}
        className="mx-5.5 mt-6.5 mb-2.5 flex items-center gap-3 font-sc text-[13px] font-semibold uppercase tracking-sc text-amber before:h-px before:flex-1 before:bg-linear-to-r before:from-transparent before:via-brass before:to-transparent after:h-px after:flex-1 after:bg-linear-to-r after:from-transparent after:via-brass after:to-transparent"
      >
        {names(`spiritCategory.${section.spiritCategory}`)}
      </h2>
      <ul>
        {section.bottles.map((bottle) => (
          <MenuRow key={bottle.id} cabinetId={cabinetId} preview={preview} bottle={bottle} />
        ))}
      </ul>
    </section>
  );
}

export function GuestMenu({ cabinetId, spiritCategory, preview }: Chosen) {
  const { t } = useTranslation("menus");
  const { data: menu } = useSuspenseQuery(menuQueries.detail(cabinetId));
  const shown = menu.sections.filter(
    (section) => spiritCategory === undefined || section.spiritCategory === spiritCategory,
  );
  return (
    <article className="pb-10">
      {preview ? <OwnerPreviewBar cabinetId={cabinetId} /> : null}
      <header className="flex min-h-60 flex-col items-center justify-end bg-[radial-gradient(90%_80%_at_50%_100%,#4a2e10_0%,#1a120a_48%,var(--color-bg)_100%)] px-5 pb-4.5 text-center">
        <Kicker>{t("guest.kicker")}</Kicker>
        <h1 className="mt-1.5 max-w-full font-classic text-[44px]/none font-medium text-amber-hi italic">
          {menu.cabinetName}
        </h1>
      </header>
      {menu.sections.length === 0 ? (
        <p className="px-7.5 pt-10 text-center text-[15px]/normal text-muted">{t("guest.empty")}</p>
      ) : (
        <>
          <SpiritCategoryChips cabinetId={cabinetId} preview={preview} sections={menu.sections} />
          {shown.map((section) => (
            <Section key={section.spiritCategory} cabinetId={cabinetId} preview={preview} section={section} />
          ))}
        </>
      )}
      <Ornament className="pt-7 pb-2.5" />
      <p className="text-center font-classic text-[15px] font-medium text-muted italic">{t("guest.farewell")}</p>
    </article>
  );
}
