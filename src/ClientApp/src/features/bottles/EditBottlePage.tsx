import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { revalidateLogic, useAppForm } from "../../components/form";
import { toasts } from "../../components/toast";
import { bottleMutations } from "./bottleMutations";
import { bottleQueries } from "./bottleQueries";
import { bottleFormValues, toBottleChanges } from "./lib/bottleForm";
import { EditBottleForm } from "./lib/EditBottleForm";
import { EditBottleHeader } from "./lib/EditBottleHeader";

export function EditBottlePage({ bottleId }: { bottleId: string }) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  const { data: bottle } = useSuspenseQuery(bottleQueries.detail(bottleId));
  const edit = useMutation(bottleMutations.edit(useQueryClient()));
  const form = useAppForm({
    defaultValues: bottleFormValues(bottle),
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      edit.mutate(
        { bottleId, changes: toBottleChanges(value) },
        {
          onSuccess: (edited) => {
            toasts.add({ title: t("edit.saved") });
            void navigate({ to: "/bottles/$bottleId", params: { bottleId: edited.id } });
          },
        },
      );
    },
  });
  return (
    <div className="flex min-h-dvh flex-col">
      <EditBottleHeader bottleId={bottleId} bottleName={bottle.name} />
      <EditBottleForm
        form={form}
        bottleId={bottleId}
        bottleName={bottle.name}
        cabinetId={bottle.cabinetId}
        pending={edit.isPending}
        failure={edit.error}
      />
    </div>
  );
}
