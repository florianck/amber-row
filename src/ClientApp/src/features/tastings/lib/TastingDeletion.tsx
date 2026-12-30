import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { TastingDeletionSheet } from "./TastingDeletionSheet";

export function TastingDeletion({ tasting }: { tasting: Tasting }) {
  const { t } = useTranslation("tastings");
  const connection = useConnection();
  return connection.offline ? (
    <>
      <Button
        type="button"
        variant="danger"
        size="sm"
        className="mt-8 w-full"
        disabled
        focusableWhenDisabled
        aria-describedby={connection.describedBy}
      >
        {t("deletion.open")}
      </Button>
      {connection.hint}
    </>
  ) : (
    <TastingDeletionSheet tasting={tasting} />
  );
}
