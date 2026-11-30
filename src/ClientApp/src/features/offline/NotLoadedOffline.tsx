import { ErrorComponent, type ErrorComponentProps, useRouter } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/button";
import { useOnline } from "../../components/connection";

export function NotLoadedOffline({ error }: ErrorComponentProps) {
  const { t } = useTranslation("offline");
  const router = useRouter();
  if (useOnline()) {
    return <ErrorComponent error={error} />;
  }
  return (
    <section aria-labelledby="not-loaded-heading" className="px-7.5 pt-24 text-center">
      <h1 id="not-loaded-heading" className="font-display text-2xl font-bold">
        {t("notLoaded.heading")}
      </h1>
      <p className="mt-2 text-[15px]/normal text-muted">{t("notLoaded.explanation")}</p>
      <Button
        variant="ghost"
        className="mt-6 w-full"
        onClick={() => {
          void router.invalidate();
        }}
      >
        {t("notLoaded.retry")}
      </Button>
    </section>
  );
}
