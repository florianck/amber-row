import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { bottleMutations } from "../bottleMutations";
import { storedNewBottlePhoto } from "../newBottlePhoto";
import { bottleFormDefaults, toNewBottle } from "./bottleForm";
import { announceSavedOnMenu } from "./printMenuPage";
import { fillUntouchedFields, type SuggestionsFor } from "./suggestion";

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
            announceSavedOnMenu(bottle.id, t);
            void navigate({ to: "/bottles/$bottleId", params: { bottleId: bottle.id } });
          },
        },
      );
    },
  });
  return { form, add };
}
