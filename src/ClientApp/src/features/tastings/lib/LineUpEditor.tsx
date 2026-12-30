import { useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { useLineUpEditing } from "../lineUpEditing";
import { AddDramButton, BottlePickerSheet } from "./BottlePickerSheet";
import { LineUpCard } from "./LineUpCard";
import { LineUpSaveBar } from "./LineUpSaveBar";
import { fewestDrams } from "./WhiskyChoice";
import { useSaveLineUp } from "./useSaveLineUp";

export function LineUpEditor({ tasting }: { tasting: Tasting }) {
  const { t } = useTranslation("tastings");
  const minimumId = useId();
  const list = useRef<HTMLOListElement>(null);
  const { drams, changed, announcement } = useLineUpEditing(tasting);
  const save = useSaveLineUp(tasting);
  const atMinimum = drams.length <= fewestDrams;
  return (
    <>
      <p className="text-[14px]/normal text-muted">{t("lineUp.advice")}</p>
      <ol ref={list} className="mt-3 grid gap-3">
        {drams.map((dram, index) => (
          <LineUpCard
            key={dram.id}
            tasting={tasting}
            dram={dram}
            number={index + 1}
            total={drams.length}
            minimumId={atMinimum ? minimumId : undefined}
          />
        ))}
      </ol>
      {atMinimum ? (
        <p id={minimumId} className="mt-3 text-center text-[12.5px] text-muted">
          {t("lineUp.minimum")}
        </p>
      ) : null}
      <AddDramButton drams={drams.length} />
      <BottlePickerSheet tasting={tasting} drams={drams} list={list} />
      <output className="sr-only">{announcement === null ? "" : t(announcement.key, announcement.values)}</output>
      <LineUpSaveBar save={save} drams={drams} changed={changed} threadGoes={changed && tasting.thread !== null} />
    </>
  );
}
