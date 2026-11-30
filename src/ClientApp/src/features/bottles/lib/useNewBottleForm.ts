import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { toasts } from "../../../components/toast";
import { bottleMutations } from "../bottleMutations";
import { storedNewBottlePhoto } from "../newBottlePhoto";
import type { SuggestedFields } from "../../../apiClient/generated/data-contracts";
import { bottleFormDefaults, toNewBottle } from "./bottleForm";
import { fillUntouchedFields } from "./suggestion";

export type SuggestionsFor = (fill: (fields: SuggestedFields) => void) => void;

export function useNewBottleForm(cabinetId: string, suggestionsFor: SuggestionsFor) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  const add = useMutation(bottleMutations.add(useQueryClient()));
  const form = useAppForm({
    defaultValues: bottleFormDefaults,
    validationLogic: revalidateLogic(),
    listeners: {
      onMount: ({ formApi }) => {
        suggestionsFor((fields) => {
          fillUntouchedFields(formApi, fields);
        });
      },
    },
    onSubmit: ({ value }) => {
      add.mutate(
        { cabinetId, bottle: { ...toNewBottle(value), photo: storedNewBottlePhoto() } },
        {
          onSuccess: (bottle) => {
            toasts.add({ title: t("form.saved") });
            void navigate({ to: "/bottles/$bottleId", params: { bottleId: bottle.id } });
          },
        },
      );
    },
  });
  return { form, add };
}
