import { type QueryClient, QueryClientProvider, type UseMutationOptions, useMutation } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

export function renderMutation<Data, Variables>(
  queryClient: QueryClient,
  options: UseMutationOptions<Data, Error, Variables>,
) {
  return renderHook(() => useMutation(options), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}
