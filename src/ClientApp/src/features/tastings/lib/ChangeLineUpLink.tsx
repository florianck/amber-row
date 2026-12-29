import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";

export function ChangeLineUpLink({ tastingId }: { tastingId: string }) {
  const { t } = useTranslation("tastings");
  return (
    <Link
      to="/tastings/$tastingId/line-up"
      params={{ tastingId }}
      className={cn(buttonVariants({ variant: "ghost" }), "mt-8 w-full")}
    >
      {t("tasting.change")}
    </Link>
  );
}
