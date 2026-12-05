import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { FormProblem } from "../../../components/form";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "../../../components/sheet";
import { toasts } from "../../../components/toast";
import { bottleMutations } from "../bottleMutations";
import { problemMessage } from "./messages";

export function BottleDeletionSheet({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  const deletion = useMutation(bottleMutations.delete(useQueryClient()));
  const remove = () => {
    deletion.mutate(
      { bottleId: bottle.id, cabinetId: bottle.cabinetId },
      {
        onSuccess: () => {
          toasts.add({ title: t("deletion.deleted") });
          void navigate({ to: "/cabinets/$cabinetId", params: { cabinetId: bottle.cabinetId } });
        },
      },
    );
  };
  const leaving = deletion.isPending || deletion.isSuccess;
  return (
    <Sheet>
      <SheetTrigger render={<Button type="button" variant="danger" size="sm" className="mt-6 w-full" />}>
        {t("deletion.open")}
      </SheetTrigger>
      <SheetContent title={t("deletion.title")} description={t("deletion.description", { bottle: bottle.name })}>
        {deletion.isError ? <FormProblem>{t(problemMessage(deletion.error))}</FormProblem> : null}
        <div className="mt-3 grid gap-2.5">
          <Button
            type="button"
            variant="danger"
            className="w-full bg-danger text-bg hover:bg-danger/90"
            disabled={leaving}
            focusableWhenDisabled
            onClick={remove}
          >
            {leaving ? t("deletion.deleting") : t("deletion.confirm")}
          </Button>
          <SheetClose render={<Button type="button" variant="secondary" className="w-full" />}>
            {t("deletion.cancel")}
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
