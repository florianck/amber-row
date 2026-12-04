import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { toasts } from "../../../components/toast";
import { bottleMutations } from "../bottleMutations";
import { bottleFormValues, toBottleChanges } from "./bottleForm";
import { fillEmptyFields, type SuggestionsFor } from "./suggestion";
import { useFieldProblems } from "./useFieldProblems";

export function useEditBottleForm(bottle: Bottle, suggestionsFor: SuggestionsFor) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  const edit = useMutation(bottleMutations.edit(useQueryClient()));
  const { showAtField } = useFieldProblems();
  const form = useAppForm({
    defaultValues: bottleFormValues(bottle),
    validationLogic: revalidateLogic(),
    listeners: {
      onMount: ({ formApi }) => {
        suggestionsFor((fields) => {
          fillEmptyFields(formApi, fields);
        });
      },
    },
    onSubmit: ({ value, formApi }) =>
      new Promise<void>((settled) => {
        edit.mutate(
          { bottleId: bottle.id, cabinetId: bottle.cabinetId, changes: toBottleChanges(value) },
          {
            onSuccess: (edited) => {
              toasts.add({ title: t("edit.saved") });
              void navigate({ to: "/bottles/$bottleId", params: { bottleId: edited.id } });
            },
            onError: (error) => {
              if (showAtField(formApi, error)) {
                edit.reset();
              }
            },
            onSettled: () => {
              settled();
            },
          },
        );
      }),
  });
  return { form, edit };
}
