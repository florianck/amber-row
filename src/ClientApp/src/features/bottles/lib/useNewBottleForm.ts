import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { toasts } from "../../../components/toast";
import { bottleMutations } from "../bottleMutations";
import { storedNewBottlePhoto } from "../newBottlePhoto";
import { printMenuPage } from "./printMenuPage";
import { bottleFormDefaults, toNewBottle } from "./bottleForm";

export function useNewBottleForm(cabinetId: string) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  const add = useMutation(bottleMutations.add(useQueryClient()));
  const form = useAppForm({
    defaultValues: bottleFormDefaults,
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      add.mutate(
        { cabinetId, bottle: { ...toNewBottle(value), photo: storedNewBottlePhoto() } },
        {
          onSuccess: (bottle) => {
            toasts.add({
              title: t("form.saved"),
              actionProps: {
                children: t("form.printMenuPage"),
                onClick: () => {
                  void printMenuPage(bottle.id, t);
                },
              },
            });
            void navigate({ to: "/bottles/$bottleId", params: { bottleId: bottle.id } });
          },
        },
      );
    },
  });
  return { form, add };
}
