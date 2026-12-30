import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { tastingMutations } from "../tastingMutations";
import { tastingProblem } from "../tastingProblems";

export function useCompletion(tastingId: string) {
  const { t } = useTranslation("tastings");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = tastingMutations.complete(queryClient);
  const { mutate, isPending, isSuccess, error, variables } = useMutation(mutation);

  return {
    pending: isPending || isSuccess,
    keeping: variables?.favouriteDramId ?? null,
    failed: error !== null,
    failure: error === null ? null : t(tastingProblem(error)),
    send: (favouriteDramId: string | null) => {
      // A second tap can arrive before the pending state is drawn.
      if (queryClient.isMutating({ mutationKey: mutation.mutationKey }) > 0) {
        return;
      }
      mutate(
        { tastingId, favouriteDramId },
        {
          onSuccess: () =>
            void navigate({
              to: "/tastings/$tastingId",
              params: { tastingId },
              replace: true,
              state: { justCompleted: true },
            }),
        },
      );
    },
  };
}

export type Completion = ReturnType<typeof useCompletion>;
