import { useTranslation } from "react-i18next";
import { NavigationProgress } from "./navigation-progress";

export function AppLoading() {
  const { t } = useTranslation("connection");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md items-center justify-center">
      <NavigationProgress pending />
      <p className="font-classic text-[50px]/none font-medium text-amber-hi italic">{t("appName")}</p>
    </main>
  );
}
