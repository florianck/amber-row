import { useTranslation } from "react-i18next";
import { Button, buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { ActionNeedingConnection, useConnection } from "../../../components/connection";
import { FormProblem } from "../../../components/form";
import type { DraftDram } from "../lineUpDraft";
import type { SaveLineUp } from "./useSaveLineUp";

interface LineUpSaveBarProps {
  save: SaveLineUp;
  drams: DraftDram[];
  changed: boolean;
  threadGoes: boolean;
}

export function LineUpSaveBar({ save, drams, changed, threadGoes }: LineUpSaveBarProps) {
  const { t } = useTranslation("tastings");
  const connection = useConnection();
  return (
    <div className="sticky bottom-0 -mx-5 mt-2 bg-linear-to-b from-bg/0 to-bg to-20% px-5 pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {save.failure === null ? null : <FormProblem>{save.failure}</FormProblem>}
      {threadGoes ? <p className="mb-2 text-center text-[12.5px] text-muted">{t("lineUp.threadGoes")}</p> : null}
      {connection.offline ? (
        <ActionNeedingConnection describedBy={connection.describedBy} className={cn(buttonVariants(), "w-full")}>
          {t("lineUp.save")}
        </ActionNeedingConnection>
      ) : (
        <Button
          className="w-full"
          disabled={!changed || save.pending}
          focusableWhenDisabled
          onClick={() => {
            save.send(drams);
          }}
        >
          {save.pending ? t("lineUp.saving") : t("lineUp.save")}
        </Button>
      )}
      {connection.hint}
    </div>
  );
}
