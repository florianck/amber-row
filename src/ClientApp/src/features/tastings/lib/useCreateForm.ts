import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { tastingMutations } from "../tastingMutations";
import { mostDrams } from "./WhiskyChoice";

export const wishLimit = 200;

const usualDrams = 3;

export function useCreateForm(cabinetId: string, eligible: number) {
  const { t } = useTranslation("tastings");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = tastingMutations.suggest(queryClient);
  const { mutationKey } = mutation;
  const suggest = useMutation(mutation);
  // A suggestion asked for before this form was opened costs money just the same.
  const running = useIsMutating({ mutationKey }) > 0;
  const most = Math.min(mostDrams, eligible);
  const form = useAppForm({
    defaultValues: { bottleCount: Math.min(usualDrams, most), tasters: 4, wish: "" },
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) =>
      new Promise<void>((settled) => {
        const wish = value.wish.trim();
        const wanted = { bottleCount: Math.min(value.bottleCount, most), tasters: value.tasters };
        suggest.mutate(
          { cabinetId, wanted: wish === "" ? wanted : { ...wanted, wish } },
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
  const mayAsk = () => !form.state.isSubmitting && queryClient.isMutating({ mutationKey }) === 0;
  const wishProblem = ({ value }: { value: string }) =>
    value.trim().length > wishLimit ? t("errors.wishTooLong") : undefined;
  return { form, suggest, running, most, mayAsk, wishProblem };
}
