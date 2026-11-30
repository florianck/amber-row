import { useTranslation } from "react-i18next";
import { Identity, Numbers, Origin, Section, Texts } from "./lib/BottleFields";
import { NewBottleHeader } from "./lib/NewBottleHeader";
import { NewBottlePhotoArea } from "./lib/NewBottlePhotoArea";
import { SaveBar } from "./lib/SaveBar";
import { useNewBottleForm } from "./lib/useNewBottleForm";
import { useNewBottlePhoto } from "./newBottlePhoto";

interface NewBottlePageProps {
  cabinetId: string;
  cabinetName: string;
}

export function NewBottlePage({ cabinetId, cabinetName }: NewBottlePageProps) {
  const { t } = useTranslation("bottles");
  const { form, add } = useNewBottleForm(cabinetId);
  const photoUploading = useNewBottlePhoto().status === "uploading";
  return (
    <div className="flex min-h-dvh flex-col">
      <NewBottleHeader cabinetId={cabinetId} cabinetName={cabinetName} />
      <NewBottlePhotoArea />
      <form
        noValidate
        className="flex flex-1 flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="flex flex-col gap-3 px-5">
          <Section title={t("form.details")}>
            <Identity form={form} />
            <Origin form={form} />
            <Numbers form={form} />
          </Section>
          <Texts form={form} />
          <p className="pt-3 text-[12.5px] text-muted">{t("form.required")}</p>
        </div>
        <SaveBar form={form} pending={add.isPending} photoUploading={photoUploading} failure={add.error} />
      </form>
    </div>
  );
}
