import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { ListedBottle } from "../../../apiClient/generated/data-contracts";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { tastingMutations } from "../tastingMutations";
import { fewestDrams } from "./WhiskyChoice";

export const titleLimit = 80;

export function useByHandForm(cabinetId: string, whiskies: ListedBottle[]) {
  const { t } = useTranslation("tastings");
  const navigate = useNavigate();
  const lineUp = useMutation(tastingMutations.lineUp(useQueryClient()));
  const stillOffered = (chosen: string[]) => chosen.filter((id) => whiskies.some((whisky) => whisky.id === id));
  const form = useAppForm({
    defaultValues: { title: t("byHand.titleDefault"), tasters: 4, bottleIds: [] as string[] },
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) =>
      new Promise<void>((settled) => {
        lineUp.mutate(
          { cabinetId, tasting: { ...value, bottleIds: stillOffered(value.bottleIds) } },
          {
            onSuccess: (tasting) => {
              void navigate({ to: "/tastings/$tastingId", params: { tastingId: tasting.id }, replace: true });
            },
            onSettled: () => {
              settled();
            },
          },
        );
      }),
  });
  const titleProblem = ({ value }: { value: string }) => {
    const length = value.trim().length;
    return length === 0 || length > titleLimit ? t("byHand.titleInvalid") : undefined;
  };
  const choiceProblem = ({ value }: { value: string[] }) =>
    stillOffered(value).length < fewestDrams ? t("byHand.atLeastTwo") : undefined;
  return { form, lineUp, stillOffered, titleProblem, choiceProblem, fullReasonId: useId() };
}
