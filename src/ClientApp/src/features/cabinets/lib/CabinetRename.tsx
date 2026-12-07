import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FormProblem, revalidateLogic, useAppForm } from "../../../components/form";
import { cabinetMutations } from "../cabinetMutations";
import { CabinetNameField } from "./CabinetNameField";
import { problemMessage } from "./messages";

export function CabinetRename({ cabinetId, name }: { cabinetId: string; name: string }) {
  const { t } = useTranslation("cabinets");
  const navigate = useNavigate();
  const rename = useMutation(cabinetMutations.rename(useQueryClient()));
  const form = useAppForm({
    defaultValues: { name },
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      rename.mutate(
        { id: cabinetId, name: value.name.trim() },
        {
          onSuccess: () => {
            void navigate({ to: "/cabinets/$cabinetId", params: { cabinetId } });
          },
        },
      );
    },
  });
  return (
    <form
      noValidate
      className="mt-6 flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <CabinetNameField form={form} />
      {rename.isError ? <FormProblem>{t(problemMessage(rename.error))}</FormProblem> : null}
      <form.AppForm>
        <form.SubmitButton pending={rename.isPending}>
          {rename.isPending ? t("settings.submitting") : t("settings.submit")}
        </form.SubmitButton>
      </form.AppForm>
    </form>
  );
}
