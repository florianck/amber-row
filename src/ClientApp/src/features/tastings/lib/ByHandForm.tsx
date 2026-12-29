import { useTranslation } from "react-i18next";
import type { ListedBottle } from "../../../apiClient/generated/data-contracts";
import { submitAndFocusFirstInvalidField } from "../../../components/form";
import { ByHandBar } from "./ByHandBar";
import { TastersField } from "./TastersField";
import { titleLimit, useByHandForm } from "./useByHandForm";
import { WhiskyChoice } from "./WhiskyChoice";

export function ByHandForm({ cabinetId, whiskies }: { cabinetId: string; whiskies: ListedBottle[] }) {
  const { t } = useTranslation("tastings");
  const { form, lineUp, stillOffered, titleProblem, choiceProblem, fullReasonId } = useByHandForm(cabinetId, whiskies);
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!form.state.isSubmitting) {
          void submitAndFocusFirstInvalidField(form, event.currentTarget);
        }
      }}
    >
      <form.AppField name="title" validators={{ onDynamic: titleProblem }}>
        {(field) => <field.TextField label={t("byHand.title")} limit={titleLimit} autoComplete="off" />}
      </form.AppField>
      <form.Field name="tasters">
        {(field) => <TastersField value={field.state.value} onChange={field.handleChange} />}
      </form.Field>
      <form.Field name="bottleIds" validators={{ onDynamic: choiceProblem }}>
        {(field) => {
          const chosen = stillOffered(field.state.value);
          return (
            <>
              <WhiskyChoice
                whiskies={whiskies}
                chosen={chosen}
                onChange={field.handleChange}
                fullReasonId={fullReasonId}
              />
              <ByHandBar
                tooFew={field.state.meta.errors[0]}
                failure={lineUp.error}
                chosen={chosen.length}
                fullReasonId={fullReasonId}
              >
                <form.AppForm>
                  <form.SubmitButton pending={lineUp.isPending}>
                    {lineUp.isPending ? t("byHand.submitting") : t("byHand.submit")}
                  </form.SubmitButton>
                </form.AppForm>
              </ByHandBar>
            </>
          );
        }}
      </form.Field>
    </form>
  );
}
