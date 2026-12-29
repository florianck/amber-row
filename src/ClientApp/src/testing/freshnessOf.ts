interface Freshness {
  staleTime?: unknown;
  gcTime?: unknown;
  refetchOnWindowFocus?: unknown;
}

export function freshnessOf({ staleTime, gcTime, refetchOnWindowFocus }: Freshness) {
  const answeredNow = { state: { dataUpdatedAt: Date.now() } };
  return {
    staleTime:
      typeof staleTime === "function" ? (Reflect.apply(staleTime, undefined, [answeredNow]) as unknown) : staleTime,
    refetchOnReturn: refetchOnWindowFocus === true,
    ...(gcTime === undefined ? {} : { gcTime }),
  };
}
