import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FormProblem, revalidateLogic, useAppForm } from "../../components/form";
import { cabinetMutations } from "./cabinetMutations";
import { cabinetQueries } from "./cabinetQueries";
import { BackToCabinet, CabinetScreen } from "./lib/BackToCabinet";
import { CabinetDeletion } from "./lib/CabinetDeletion";
import { CabinetNameField } from "./lib/CabinetNameField";
import { problemMessage } from "./lib/messages";

interface CabinetSettingsPageProps {
  cabinetId: string;
  bottleCount: number;
}

export function CabinetSettingsPage({ cabinetId, bottleCount }: CabinetSettingsPageProps) {
  const { t } = useTranslation("cabinets");
  const navigate = useNavigate();
  const { data: cabinet } = useSuspenseQuery(cabinetQueries.detail(cabinetId));
  const rename = useMutation(cabinetMutations.rename(useQueryClient()));
  const form = useAppForm({
    defaultValues: { name: cabinet.name },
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
    <CabinetScreen
      back={<BackToCabinet to="/cabinets/$cabinetId" params={{ cabinetId }} />}
      title={t("settings.heading", { name: cabinet.name })}
    >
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
      <CabinetDeletion cabinetId={cabinetId} name={cabinet.name} bottleCount={bottleCount} />
    </CabinetScreen>
  );
}
