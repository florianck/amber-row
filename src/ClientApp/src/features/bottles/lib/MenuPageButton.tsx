import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import type { Connection } from "../../../components/connection";
import { printMenuPage } from "./printMenuPage";

const offMenuHint = "menu-page-off-menu";

export function MenuPageButton({ bottle, connection }: { bottle: Bottle; connection: Connection }) {
  const { t } = useTranslation("bottles");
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
      {printing.isPending ? t("page.menuPagePreparing") : t("page.menuPage")}
    </Button>
  );
}

export function MenuPageHint({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  return bottle.onMenu ? null : (
    <p id={offMenuHint} className="mx-5 mt-2 text-center text-[12.5px] text-muted">
      {t("page.menuPageOnlyOnMenu")}
    </p>
  );
}
