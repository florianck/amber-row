import { useRouter } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "../../components/button";
import { useOnline } from "../../components/connection";

export function NotLoadedOffline() {
  const { t } = useTranslation("offline");
  const router = useRouter();
  const reason = useOnline() ? "failed" : "notLoaded";
  return (
    <section aria-labelledby="not-loaded-heading" className="px-7.5 pt-24 text-center">
      <h1 id="not-loaded-heading" className="font-display text-2xl font-bold">
        {t(`${reason}.heading`)}
      </h1>
      <p className="mt-2 text-[15px]/normal text-muted">{t(`${reason}.explanation`)}</p>
      <Button
        variant="ghost"
        className="mt-6 w-full"
        onClick={() => {
          void router.invalidate();
        }}
      >
        {t("retry")}
      </Button>
    </section>
  );
}
