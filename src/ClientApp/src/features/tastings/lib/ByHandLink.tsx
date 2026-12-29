import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { ActionNeedingConnection, type Connection } from "../../../components/connection";

const labels = {
  link: "create.byHand",
  primary: "errors.byHand",
  ghost: "errors.byHand",
} as const;

interface ByHandLinkProps {
  cabinetId: string;
  connection: Connection;
  variant: keyof typeof labels;
}

export function ByHandLink({ cabinetId, connection, variant }: ByHandLinkProps) {
  const { t } = useTranslation("tastings");
  const look = cn(
    buttonVariants({ variant }),
    variant === "link" ? "mt-1.5 min-h-11 text-[14.5px]" : "w-full",
    variant === "ghost" && "mt-2.5",
  );
  return connection.offline ? (
    <ActionNeedingConnection describedBy={connection.describedBy} className={look}>
      {t(labels[variant])}
    </ActionNeedingConnection>
  ) : (
    <Link to="/tastings/new/by-hand" search={{ cabinet: cabinetId }} className={look}>
      {t(labels[variant])}
    </Link>
  );
}
