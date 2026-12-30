import { useTranslation } from "react-i18next";
import { Kicker } from "../../../components/ornament";
import { takeHeading } from "./takeFocus";

export function FavouriteQuestion() {
  const { t } = useTranslation("tastings");
  return (
    <div ref={takeHeading} className="text-center wrap-break-word hyphens-auto">
      <Kicker>{t("favourite.kicker")}</Kicker>
      <h1 tabIndex={-1} className="mt-2 font-display text-[31px]/[1.1] font-bold text-balance outline-none">
        {t("favourite.heading")}
      </h1>
      <p className="mt-2 text-[14.5px]/normal text-balance text-muted">{t("favourite.explanation")}</p>
    </div>
  );
}
