import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { revalidateLogic, useAppForm } from "../../components/form";
import { toasts } from "../../components/toast";
import { bottleMutations } from "./bottleMutations";
import { BottleForm } from "./lib/BottleForm";
import { bottleFormDefaults, toNewBottle } from "./lib/bottleForm";
import { NewBottleHeader } from "./lib/NewBottleHeader";

interface NewBottlePageProps {
  cabinetId: string;
  cabinetName: string;
}

export function NewBottlePage({ cabinetId, cabinetName }: NewBottlePageProps) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  const add = useMutation(bottleMutations.add(useQueryClient()));
  const form = useAppForm({
    defaultValues: bottleFormDefaults,
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      add.mutate(
        { cabinetId, bottle: toNewBottle(value) },
        {
          onSuccess: (bottle) => {
            toasts.add({ title: t("form.saved") });
            void navigate({ to: "/bottles/$bottleId", params: { bottleId: bottle.id } });
          },
        },
      );
    },
  });
  return (
    <div className="flex min-h-dvh flex-col">
      <NewBottleHeader cabinetId={cabinetId} cabinetName={cabinetName} />
      <BottleForm form={form} pending={add.isPending} failure={add.error} leading={null} trailing={null} />
    </div>
  );
}
