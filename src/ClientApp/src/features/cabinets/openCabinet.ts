import type { QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { AppError } from "../../apiClient/appError";
import { cabinetQueries } from "./cabinetQueries";
import { rememberOpenedCabinet } from "../../state/lastOpenedCabinet";

export async function openCabinet(queryClient: QueryClient, cabinetId: string): Promise<void> {
  try {
    await queryClient.query(cabinetQueries.detail(cabinetId));
  } catch (error) {
    if (error instanceof AppError && error.status === 404) {
      notFound({ throw: true });
    }
    throw error;
  }
  rememberOpenedCabinet(cabinetId);
}
