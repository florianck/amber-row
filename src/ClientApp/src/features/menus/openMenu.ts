import type { QueryClient } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import type { Menu } from "../../apiClient/generated/data-contracts";
import { AppError } from "../../apiClient/appError";
import { menuQueries } from "./menuQueries";
import { bottleOnMenu } from "./lib/bottleOnMenu";

export async function openMenu(queryClient: QueryClient, cabinetId: string): Promise<Menu> {
  try {
    return await queryClient.query(menuQueries.detail(cabinetId));
  } catch (error) {
    if (error instanceof AppError && error.status === 404) {
      notFound({ throw: true });
    }
    throw error;
  }
}

export async function openMenuBottle(queryClient: QueryClient, cabinetId: string, bottleId: string): Promise<void> {
  if (bottleOnMenu(await openMenu(queryClient, cabinetId), bottleId) === undefined) {
    notFound({ throw: true });
  }
}
