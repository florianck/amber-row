import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { AppError } from "../../../apiClient/appError";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { toasts } from "../../../components/toast";
import { type DraftDram, newLineUp } from "../lineUpDraft";
import { dropDraft } from "../lineUpEditing";
import { tastingMutations } from "../tastingMutations";
import { tastingProblem } from "../tastingProblems";

const outdatedDraft = ["tastings.dram-gone", "tastings.already-completed"];

function isOutdated(error: unknown) {
  return error instanceof AppError && outdatedDraft.includes(error.code ?? "");
}

export function useSaveLineUp({ id: tastingId }: Tasting) {
  const { t } = useTranslation("tastings");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = tastingMutations.setLineUp(queryClient);
  const { mutate, isPending, isSuccess, error } = useMutation(mutation);
  const toTasting = () => navigate({ to: "/tastings/$tastingId", params: { tastingId }, replace: true });

  return {
    pending: isPending || isSuccess,
    failure: error === null || isOutdated(error) ? null : t(tastingProblem(error)),
    send: (drams: DraftDram[]) => {
      // A second tap can arrive before the pending state is drawn.
      if (queryClient.isMutating({ mutationKey: mutation.mutationKey }) > 0) {
        return;
      }
      mutate(
        { tastingId, drams: newLineUp(drams) },
        {
          onSuccess: () => void toTasting(),
          onError: (refused) => {
            if (!isOutdated(refused)) {
              return;
            }
            dropDraft();
            toasts.add({ title: t(tastingProblem(refused)), type: "error" });
            if (refused instanceof AppError && refused.code === "tastings.already-completed") {
              void toTasting();
            }
          },
        },
      );
    },
  };
}

export type SaveLineUp = ReturnType<typeof useSaveLineUp>;
