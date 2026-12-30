import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";

export function useEveningCaption({ drams, tasters }: Pick<Tasting, "drams" | "tasters">): string {
  const { t } = useTranslation("tastings");
  return [t("list.drams", { count: drams.length }), t("tasting.tasters", { count: tasters }), t("tasting.pour")].join(
    " · ",
  );
}
