import type { Mutation, QueryClient } from "@tanstack/react-query";
import { AppError } from "../../apiClient/appError";
import type { Tasting } from "../../apiClient/generated/data-contracts";
import { createReducerStore } from "../../state/createReducerStore";
import { type SuggestionAction, type SuggestionRequest, noSuggestion, suggestionFlow } from "./suggestionFlow";
import { tastingMutations } from "./tastingMutations";
import { tastingProblem } from "./tastingProblems";

const takingLongerAfter = 45_000;

const store = createReducerStore(suggestionFlow, noSuggestion);

export const useSuggestion = () => store.useSelector((flow) => flow);

export const suggestionNow = () => store.getState();

let arrival: string | null = null;

export function takeArrival(tastingId: string): boolean {
  const justArrived = arrival === tastingId;
  if (justArrived) {
    arrival = null;
  }
  return justArrived;
}

// A server error without a code comes from the platform, which may give up on a request that is still saving.
function outcomeOf(error: unknown): SuggestionAction {
  if (!(error instanceof AppError) || (error.status >= 500 && error.code === undefined)) {
    return { type: "interrupted" };
  }
  const problem = tastingProblem(error);
  if (problem === "errors.allowanceUsedUp") {
    return { type: "allowanceUsedUp" };
  }
  return problem === "errors.budgetUsedUp" ? { type: "budgetUsedUp" } : { type: "failed", problem };
}

export function followSuggestion(queryClient: QueryClient, arrive: (tastingId: string) => void): () => void {
  const { mutationKey } = tastingMutations.suggest(queryClient);
  const mutations = queryClient.getMutationCache();
  let followed: Mutation<Tasting, Error, SuggestionRequest> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const settle = () => {
    if (followed === undefined || followed.state.status === "pending") {
      return;
    }
    const { data: suggested, error } = followed.state;
    followed = undefined;
    clearTimeout(timer);
    if (suggested === undefined) {
      store.dispatch(outcomeOf(error));
    } else {
      arrival = suggested.id;
      store.dispatch({ type: "arrived" });
      arrive(arrival);
    }
  };
  const look = () => {
    settle();
    const running = mutations.find<Tasting, Error, SuggestionRequest>({ mutationKey, status: "pending" });
    if (followed !== undefined || running === undefined) {
      return;
    }
    const { variables: request, submittedAt } = running.state;
    if (request === undefined) {
      return;
    }
    followed = running;
    store.dispatch({ type: "asked", request });
    timer = setTimeout(
      () => {
        store.dispatch({ type: "takingLonger" });
      },
      submittedAt + takingLongerAfter - Date.now(),
    );
  };

  const unsubscribe = mutations.subscribe(look);
  look();
  return () => {
    unsubscribe();
    clearTimeout(timer);
    store.reset();
  };
}
