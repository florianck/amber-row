import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { BottleDeletionSheet } from "./BottleDeletionSheet";

export function BottleDeletion({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  const connection = useConnection();
  return connection.offline ? (
    <>
      <Button
        type="button"
        variant="danger"
        size="sm"
        className="mt-6 w-full"
        disabled
        focusableWhenDisabled
        aria-describedby={connection.describedBy}
      >
        {t("deletion.open")}
      </Button>
      {connection.hint}
    </>
  ) : (
    <BottleDeletionSheet bottle={bottle} />
  );
}
