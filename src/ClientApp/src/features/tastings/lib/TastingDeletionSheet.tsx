import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { FormProblem } from "../../../components/form";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "../../../components/sheet";
import { toasts } from "../../../components/toast";
import { tastingMutations } from "../tastingMutations";
import { tastingProblem } from "../tastingProblems";

export function TastingDeletionSheet({ tasting }: { tasting: Tasting }) {
  const { t } = useTranslation("tastings");
  const navigate = useNavigate();
  const deletion = useMutation(tastingMutations.delete(useQueryClient()));
  const remove = () => {
    deletion.mutate(
      { tastingId: tasting.id, cabinetId: tasting.cabinetId },
      {
        onSuccess: () => {
          toasts.add({ title: t("deletion.deleted") });
          void navigate({
            to: "/cabinets/$cabinetId/tastings",
            params: { cabinetId: tasting.cabinetId },
            replace: true,
          });
        },
      },
    );
  };
  const leaving = deletion.isPending || deletion.isSuccess;
  return (
    <Sheet>
      <SheetTrigger render={<Button type="button" variant="danger" size="sm" className="mt-8 w-full" />}>
        {t("deletion.open")}
      </SheetTrigger>
      <SheetContent title={t("deletion.title")} description={t("deletion.description", { title: tasting.title })}>
        {deletion.isError ? <FormProblem>{t(tastingProblem(deletion.error))}</FormProblem> : null}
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
