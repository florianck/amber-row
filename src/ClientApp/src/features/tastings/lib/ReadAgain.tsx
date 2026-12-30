import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { guideStart } from "./useGuideSteps";

export function ReadAgain({ tastingId }: { tastingId: string }) {
  const { t } = useTranslation("tastings");
  return (
    <Link
      to="/tastings/$tastingId/guide"
      params={{ tastingId }}
      search={{ dram: 1 }}
      state={guideStart}
      className={cn(buttonVariants({ variant: "ghost" }), "mt-5 w-full focus-visible:shadow-focus")}
    >
      {t("past.readAgain")}
    </Link>
  );
}
