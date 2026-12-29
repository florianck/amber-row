import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { ActionNeedingConnection, useConnection } from "../../../components/connection";

export function CreateTasting({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("tastings");
  const connection = useConnection();
  const look = cn(buttonVariants(), "w-full");
  return (
    <div className="mt-6">
      {connection.offline ? (
        <ActionNeedingConnection describedBy={connection.describedBy} className={look}>
          {t("list.create")}
        </ActionNeedingConnection>
      ) : (
        <Link to="/tastings/new/by-hand" search={{ cabinet: cabinetId }} className={look}>
          {t("list.create")}
        </Link>
      )}
      {connection.hint}
    </div>
  );
}
