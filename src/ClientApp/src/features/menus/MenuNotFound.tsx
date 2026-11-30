import { useTranslation } from "react-i18next";

export function MenuNotFound() {
  const { t } = useTranslation("menus");
  return (
    <div className="flex min-h-dvh flex-col px-7.5 pt-18 pb-10 text-center">
      <h1 className="font-display text-2xl font-bold">{t("notFound.heading")}</h1>
      <p className="mt-2 text-[15px]/normal text-muted">{t("notFound.explanation")}</p>
    </div>
  );
}
