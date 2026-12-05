import { useTranslation } from "react-i18next";
import { Button } from "../../components/button";
import { newVersion } from "./newVersion";

export function NewVersionPrompt() {
  const { t } = useTranslation("newVersion");
  const version = newVersion.useSelector((state) => state);
  return (
    <output
      aria-label={t("prompt.region")}
      className="pointer-events-none fixed inset-x-0 top-[calc(1rem+env(safe-area-inset-top))] z-50 mx-auto w-full max-w-md px-4"
    >
      {version.status === "waiting" ? (
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-field border border-brass bg-raised px-3.5 py-2 text-[13.5px] text-text shadow-[0_10px_30px_rgb(0_0_0/0.5)]">
          <span>{t("prompt.message")}</span>
          <Button variant="link" size="sm" className="ml-auto" onClick={version.reload}>
            {t("prompt.reload")}
          </Button>
        </div>
      ) : null}
    </output>
  );
}
