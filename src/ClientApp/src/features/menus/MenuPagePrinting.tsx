import { useMutation } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../apiClient/generated/data-contracts";
import { menusApi } from "../../apiClient/apiClient";
import { downloadFile } from "../../apiClient/files";
import { Button } from "../../components/button";
import type { Connection } from "../../components/connection";
import { toasts } from "../../components/toast";

type PrintableBottle = Pick<Bottle, "id" | "onMenu">;

const offMenuHint = "menu-page-off-menu";

async function printMenuPage(bottleId: string, t: TFunction<"menus">): Promise<void> {
  try {
    await downloadFile(menusApi.getMenuPage(bottleId));
  } catch {
    toasts.add({ title: t("menuPage.failed"), type: "error" });
  }
}

export function announceSavedOnMenu(bottleId: string, t: TFunction<"menus">): void {
  toasts.add({
    title: t("menuPage.saved"),
    actionProps: {
      children: t("menuPage.print"),
      onClick: () => {
        void printMenuPage(bottleId, t);
      },
    },
  });
}

export function MenuPageButton({ bottle, connection }: { bottle: PrintableBottle; connection: Connection }) {
  const { t } = useTranslation("menus");
  const printing = useMutation({ mutationFn: () => printMenuPage(bottle.id, t) });
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={!bottle.onMenu || connection.offline || printing.isPending}
      focusableWhenDisabled
      aria-describedby={bottle.onMenu ? connection.describedBy : offMenuHint}
      onClick={() => {
        printing.mutate();
      }}
    >
      <span aria-hidden="true">⎙</span>
      {printing.isPending ? t("menuPage.preparing") : t("menuPage.button")}
    </Button>
  );
}

export function MenuPageHint({ bottle }: { bottle: PrintableBottle }) {
  const { t } = useTranslation("menus");
  return bottle.onMenu ? null : (
    <p id={offMenuHint} className="mx-5 mt-2 text-center text-[12.5px] text-muted">
      {t("menuPage.onlyOnMenu")}
    </p>
  );
}
