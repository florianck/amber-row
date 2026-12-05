import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { FormProblem, withForm } from "../../../components/form";
import { bottleFormDefaults, spiritCategoryProblem } from "./bottleForm";
import { problemMessage } from "./messages";

export const SaveBar = withForm({
  defaultValues: bottleFormDefaults,
  props: { pending: false, photoUploading: false, autofillReading: false, failure: null as Error | null },
  render: function SaveBarRender({ form, pending, photoUploading, autofillReading, failure }) {
    const { t } = useTranslation("bottles");
    const blockedId = useId();
    const connection = useConnection();
    return (
      <div className="sticky bottom-0 mt-auto bg-linear-to-b from-bg/0 to-bg to-20% px-5 pt-4 pb-[max(1.875rem,calc(env(safe-area-inset-bottom)+0.5rem))]">
        {failure === null ? null : <FormProblem>{t(problemMessage(failure))}</FormProblem>}
        <form.Subscribe
          selector={(state) =>
            autofillReading
              ? "form.waitForAutofill"
              : (spiritCategoryProblem(state.values.spiritCategory) ??
                (photoUploading ? "photo.waitForUpload" : undefined))
          }
        >
          {(blocked) => (
            <>
              <Button
                type="submit"
                disabled={blocked !== undefined || pending || connection.offline}
                focusableWhenDisabled
                aria-describedby={
                  blocked === undefined ? connection.describedBy : `${blockedId} ${connection.describedBy ?? ""}`
                }
                className="mt-3 w-full"
              >
                {pending ? t("form.saving") : t("form.save")}
              </Button>
              {blocked === undefined ? null : (
                <p
                  id={blockedId}
                  data-waiting={autofillReading}
                  className="mt-1.75 text-center text-[12.5px] text-danger data-[waiting=true]:text-muted"
                >
                  {t(blocked)}
                </p>
              )}
              {connection.hint}
            </>
          )}
        </form.Subscribe>
      </div>
    );
  },
});
