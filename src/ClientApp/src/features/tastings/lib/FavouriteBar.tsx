import { useTranslation } from "react-i18next";
import { Button, buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { ActionNeedingConnection, useConnection } from "../../../components/connection";
import { FormProblem } from "../../../components/form";
import type { Completion } from "./useCompletion";

const linkClasses =
  "min-h-11 w-full rounded-field text-[14.5px] font-semibold text-amber-hi focus-visible:shadow-focus";

export function FavouriteBar({ completion, chosen }: { completion: Completion; chosen: string | null }) {
  const { t } = useTranslation("tastings");
  const connection = useConnection();
  const { pending, keeping, send } = completion;
  return (
    <div className="sticky bottom-0 z-1 -mx-5 mt-auto bg-linear-to-b from-bg/0 to-bg to-20% px-5 pt-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {completion.failure === null ? null : (
        <div className="mb-3">
          <FormProblem>{completion.failure}</FormProblem>
        </div>
      )}
      {connection.offline ? (
        <>
          <ActionNeedingConnection describedBy={connection.describedBy} className={cn(buttonVariants(), "w-full")}>
            {t("favourite.submit")}
          </ActionNeedingConnection>
          <ActionNeedingConnection describedBy={connection.describedBy} className={linkClasses}>
            {t("favourite.none")}
          </ActionNeedingConnection>
        </>
      ) : (
        <>
          <Button
            type="button"
            className="w-full"
            disabled={chosen === null || pending}
            focusableWhenDisabled
            onClick={() => {
              send(chosen);
            }}
          >
            {pending && keeping !== null ? t("favourite.submitting") : t("favourite.submit")}
          </Button>
          <button
            type="button"
            className={linkClasses}
            disabled={pending}
            onClick={() => {
              send(null);
            }}
          >
            {pending && keeping === null ? t("favourite.submitting") : t("favourite.none")}
          </button>
        </>
      )}
      {connection.hint}
    </div>
  );
}
