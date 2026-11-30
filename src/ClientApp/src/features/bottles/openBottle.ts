import type { QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { AppError } from "../../apiClient/appError";
import { bottleQueries } from "./bottleQueries";

export async function openBottle(queryClient: QueryClient, bottleId: string): Promise<void> {
  try {
    await queryClient.query(bottleQueries.detail(bottleId));
  } catch (error) {
    if (error instanceof AppError && error.status === 404) {
      notFound({ throw: true });
    }
    throw error;
  }
}
