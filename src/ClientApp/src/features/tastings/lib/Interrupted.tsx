import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { useConnection } from "../../../components/connection";
import { FormProblem } from "../../../components/form";
import { ByHandLink } from "./ByHandLink";

export function Interrupted({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("tastings");
  const connection = useConnection();
  return (
    <div className="pt-10 text-center">
      <FormProblem>{t("errors.interrupted")}</FormProblem>
      <Link to="/cabinets/$cabinetId/tastings" params={{ cabinetId }} className={cn(buttonVariants(), "mt-6 w-full")}>
        {t("errors.lookInList")}
      </Link>
      <ByHandLink cabinetId={cabinetId} connection={connection} variant="ghost" />
      {connection.hint}
    </div>
  );
}
