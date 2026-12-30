import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { followSuggestion } from "../suggestion";

export function useFollowSuggestion() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // A ref of a new identity would be detached and attached again on every render, which forgets the outcome.
  return useCallback(
    (screen: HTMLElement | null) =>
      screen === null
        ? undefined
        : followSuggestion(queryClient, (tastingId) => {
            void navigate({
              to: "/tastings/$tastingId",
              params: { tastingId },
              replace: true,
            });
          }),
    [queryClient, navigate],
  );
}
