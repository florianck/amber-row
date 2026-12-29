import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { revalidateLogic, useAppForm } from "../../../components/form";
import type { SuggestionRequest } from "../suggestionFlow";
import { tastingMutations } from "../tastingMutations";
import { mostDrams } from "./WhiskyChoice";

export const wishLimit = 200;

const usualDrams = 3;

export function useCreateForm(cabinetId: string, eligible: number, asked: SuggestionRequest["wanted"] | undefined) {
  const { t } = useTranslation("tastings");
  const queryClient = useQueryClient();
  const mutation = tastingMutations.suggest(queryClient);
  const { mutationKey } = mutation;
  const suggest = useMutation(mutation);
  const most = Math.min(mostDrams, eligible);
  const form = useAppForm({
    defaultValues: {
      bottleCount: asked?.bottleCount ?? Math.min(usualDrams, most),
      tasters: asked?.tasters ?? 4,
      wish: asked?.wish ?? "",
    },
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      const wish = value.wish.trim();
      const wanted = {
        bottleCount: Math.min(value.bottleCount, most),
        tasters: value.tasters,
      };
      suggest.mutate({
        cabinetId,
        wanted: wish === "" ? wanted : { ...wanted, wish },
      });
    },
  });
  // A suggestion that is still running costs money just the same.
  const mayAsk = () => !form.state.isSubmitting && queryClient.isMutating({ mutationKey }) === 0;
  const wishProblem = ({ value }: { value: string }) =>
    value.trim().length > wishLimit ? t("errors.wishTooLong") : undefined;
  return { form, most, mayAsk, wishProblem };
}
