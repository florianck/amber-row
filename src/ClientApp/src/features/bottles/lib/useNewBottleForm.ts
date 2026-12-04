import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { bottleMutations } from "../bottleMutations";
import { storedNewBottlePhoto } from "../newBottlePhoto";
import { bottleFormDefaults, toNewBottle } from "./bottleForm";
import { fillUntouchedFields, type SuggestionsFor } from "./suggestion";
import { useFieldProblems } from "./useFieldProblems";

export function useNewBottleForm(
  cabinetId: string,
  suggestionsFor: SuggestionsFor,
  announceSaved: (bottleId: string) => void,
) {
  const navigate = useNavigate();
  const add = useMutation(bottleMutations.add(useQueryClient()));
  const { showAtField } = useFieldProblems();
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
    onSubmit: ({ value, formApi }) =>
      new Promise<void>((settled) => {
        add.mutate(
          { cabinetId, bottle: { ...toNewBottle(value), photo: storedNewBottlePhoto() } },
          {
            onSuccess: (bottle) => {
              announceSaved(bottle.id);
              void navigate({ to: "/bottles/$bottleId", params: { bottleId: bottle.id } });
            },
            onError: (error) => {
              if (showAtField(formApi, error)) {
                add.reset();
              }
            },
            onSettled: () => {
              settled();
            },
          },
        );
      }),
  });
  return { form, add };
}
