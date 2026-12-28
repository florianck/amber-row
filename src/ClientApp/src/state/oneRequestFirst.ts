import {
  type Query,
  type QueryClient,
  type QueryExecuteOptions,
  type QueryKey,
  focusManager,
} from "@tanstack/react-query";

// The API's host starts one container for every request that arrives while none is running (ADR-0027).
const patience = 10_000;

function patienceRunsOut(): Promise<void> {
  return new Promise((resolve) => {
    globalThis.setTimeout(resolve, patience);
  });
}

function followTheBrowsersFocus(beforeFocused: () => Promise<void>): void {
  focusManager.setEventListener((setFocused) => {
    const focusOnceAsked = async () => {
      await beforeFocused();
      if (document.visibilityState !== "hidden") {
        setFocused(true);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        setFocused(false);
      } else {
        void focusOnceAsked();
      }
    };
    globalThis.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      globalThis.removeEventListener("visibilitychange", onVisibilityChange);
    };
  });
}

export function answerOneFirstOnReturn<Data, Key extends QueryKey>(
  queryClient: QueryClient,
  preferred: QueryExecuteOptions<Data, Error, Data, Data, Key>,
): () => Promise<void> {
  let returnedAt = 0;
  let asking: Promise<void> | undefined;

  async function ask(): Promise<void> {
    returnedAt = Date.now();
    const queries = queryClient.getQueryCache();
    const shown = queries.findAll({ type: "active" });
    const [anyShown] = shown;
    if (shown.length < 2 || anyShown === undefined) {
      return;
    }
    const first = queries.find({ queryKey: preferred.queryKey, exact: true }) ?? anyShown;
    const answered = queryClient.query({ ...first.options, queryKey: first.queryKey, staleTime: 0, retry: false });
    await Promise.race([answered.catch(() => null), patienceRunsOut()]);
  }

  function answerOne(): Promise<void> {
    asking ??= ask().finally(() => {
      asking = undefined;
    });
    return asking;
  }

  const notAnsweredSinceTheReturn = ({ state }: Pick<Query, "state">) =>
    Math.max(state.dataUpdatedAt, state.errorUpdatedAt) < returnedAt || returnedAt === 0;
  const defaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({
    ...defaults,
    queries: {
      ...defaults.queries,
      refetchOnWindowFocus: notAnsweredSinceTheReturn,
      refetchOnReconnect: notAnsweredSinceTheReturn,
    },
  });

  followTheBrowsersFocus(answerOne);

  return answerOne;
}
