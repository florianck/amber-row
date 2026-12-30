import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { SectionHeading } from "../../../components/ornament";

const noteKeys = ["nose", "palate", "finish"] as const;

function useNotes(dram: Dram) {
  const { t } = useTranslation(["tastings", "bottles"]);
  const written = noteKeys.flatMap((note) => {
    const text = dram[note];
    return text === null ? [] : [{ note, text }];
  });
  const generic = [
    { note: "nose", text: t("guide.genericNose") },
    { note: "palate", text: t("guide.genericPalate") },
    { note: "finish", text: t("guide.genericFinish") },
  ] as const;
  return (written.length === 0 ? generic : written).map(({ note, text }) => ({
    note,
    text,
    label: t(`page.${note}`, { ns: "bottles" }),
  }));
}

export function GuideNotes({ dram }: { dram: Dram }) {
  const { t } = useTranslation("tastings");
  const notes = useNotes(dram);
  return (
    <section aria-labelledby="discover-heading" className="mt-8">
      <SectionHeading id="discover-heading">{t("guide.discover")}</SectionHeading>
      <p className="mt-2 mb-3.5 text-center text-[13.5px]/normal text-balance text-muted">{t("guide.discoverHint")}</p>
      {notes.map(({ note, text, label }) => (
        <details key={note} className="group mt-2 rounded-field border border-line bg-surface/85">
          <summary className="flex min-h-13 cursor-pointer scroll-mb-24 list-none items-center justify-between gap-3 rounded-field px-4 py-2 font-sc text-[15px] font-semibold tracking-[0.2em] text-amber uppercase focus-visible:shadow-focus [&::-webkit-details-marker]:hidden">
            <span className="min-w-0">{label}</span>
            <span
              aria-hidden="true"
              className="font-sans text-xl text-muted transition-transform duration-250 ease-settle group-open:rotate-90 motion-reduce:transition-none"
            >
              ›
            </span>
          </summary>
          <p className="px-4 pb-4 font-classic text-xl/[1.35] font-medium italic">{text}</p>
        </details>
      ))}
    </section>
  );
}
