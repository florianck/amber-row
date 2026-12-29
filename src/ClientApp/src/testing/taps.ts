import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { onTestFinished, vi } from "vitest";
import { createTestQueryClient } from "./createTestQueryClient";
import { server } from "./server";

export function answeredAWhileAgo(...held: [QueryKey, unknown][]): QueryClient {
  const queryClient = createTestQueryClient();
  for (const [queryKey, answer] of held) {
    queryClient.setQueryData(queryKey, answer);
  }
  const realNow = Date.now.bind(Date);
  vi.spyOn(Date, "now").mockImplementation(() => realNow() + 10_000);
  return queryClient;
}

export function watchRequests(): string[] {
  const asked: string[] = [];
  const note = ({ request }: { request: Request }) => {
    asked.push(new URL(request.url).pathname);
  };
  server.events.on("request:start", note);
  onTestFinished(() => {
    server.events.removeListener("request:start", note);
  });
  return asked;
}
