import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { withForm } from "../../../components/form";
import { toasts } from "../../../components/toast";
import { bottleMutations } from "../bottleMutations";
import { bottleFormDefaults } from "./bottleForm";
import { problemMessage } from "./messages";

export const OpenNextBottle = withForm({
  defaultValues: bottleFormDefaults,
  props: { bottleId: "", cabinetId: "", stock: 1 },
  render: function OpenNextBottleRender({ form, bottleId, cabinetId, stock }) {
    const { t } = useTranslation("bottles");
    const hintId = useId();
    const connection = useConnection();
    const openNext = useMutation(bottleMutations.edit(useQueryClient()));
    const describedBy = [hintId, connection.describedBy].filter(Boolean).join(" ");
    return (
      <div className="flex flex-col gap-1.5 rounded-field border border-line bg-surface px-4 py-3.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={openNext.isPending || connection.offline}
          focusableWhenDisabled
          aria-describedby={describedBy}
          onClick={() => {
            openNext.mutate(
              { bottleId, cabinetId, changes: { openNext: true } },
              {
                onSuccess: (opened) => {
                  form.setFieldValue("stock", String(opened.stock));
                  toasts.add({ title: t("edit.openedNext") });
                },
                onError: (error) => {
                  toasts.add({ title: t(problemMessage(error)) });
                },
              },
            );
          }}
        >
          {t("edit.openNext")}
        </Button>
        <p id={hintId} className="text-center text-xs text-muted">
          {t("edit.openNextHint", { count: stock })}
        </p>
        {connection.hint}
      </div>
    );
  },
});
