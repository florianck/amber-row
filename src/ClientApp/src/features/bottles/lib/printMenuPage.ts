import type { TFunction } from "i18next";
import { menusApi } from "../../../apiClient/apiClient";
import { downloadFile } from "../../../apiClient/files";
import { toasts } from "../../../components/toast";

export async function printMenuPage(bottleId: string, t: TFunction<"bottles">): Promise<void> {
  try {
    await downloadFile(menusApi.getMenuPage(bottleId));
  } catch {
    toasts.add({ title: t("page.menuPageFailed"), type: "error" });
  }
}

export function announceSavedOnMenu(bottleId: string, t: TFunction<"bottles">): void {
  toasts.add({
    title: t("form.saved"),
    actionProps: {
      children: t("form.printMenuPage"),
      onClick: () => {
        void printMenuPage(bottleId, t);
      },
    },
  });
}
