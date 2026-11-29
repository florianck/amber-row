import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";
import { revalidateLogic, useAppForm } from "../../../components/form";
import { Kicker } from "../../../components/ornament";
import { AuthForm, DisplayHeading } from "./AuthScreen";

const occasions = {
  signUp: {
    heading: "recoveryCode.heading",
    explanation: "recoveryCode.explanation",
    continue: "recoveryCode.continue",
    next: "/",
  },
  passwordReset: {
    heading: "newRecoveryCode.heading",
    explanation: "newRecoveryCode.explanation",
    continue: "newRecoveryCode.continue",
    next: "/sign-in",
  },
} as const;

interface RecoveryCodeNoticeProps {
  recoveryCode: string;
  occasion: keyof typeof occasions;
}

export function RecoveryCodeNotice({ recoveryCode, occasion }: RecoveryCodeNoticeProps) {
  const texts = occasions[occasion];
  const { t } = useTranslation("auth");
  const navigate = useNavigate();
  const copy = useMutation({ mutationFn: () => navigator.clipboard.writeText(recoveryCode) });
  const form = useAppForm({
    defaultValues: { stored: false },
    validationLogic: revalidateLogic(),
    onSubmit: () => navigate({ to: texts.next }),
  });
  return (
    <section aria-labelledby="recovery-code-heading">
      <Kicker>{t("recoveryCode.kicker")}</Kicker>
      <DisplayHeading as="h2" id="recovery-code-heading">
        {t(texts.heading)}
      </DisplayHeading>
      <p className="text-[15px]/relaxed text-muted">{t(texts.explanation)}</p>
      <div className="mt-6 rounded-card border border-brass bg-surface px-4 py-5 text-center">
        <p translate="no" className="font-sans text-[22px] font-semibold tracking-[0.12em] text-amber-hi tabular-nums">
          {recoveryCode}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-4"
          onClick={() => {
            copy.mutate();
          }}
        >
          {copy.isSuccess ? t("recoveryCode.copied") : t("recoveryCode.copy")}
        </Button>
      </div>
      <AuthForm onSubmit={() => form.handleSubmit()}>
        <form.AppField
          name="stored"
          validators={{ onDynamic: ({ value }) => (value ? undefined : t("recoveryCode.storedRequired")) }}
        >
          {(field) => <field.CheckboxField label={t("recoveryCode.stored")} />}
        </form.AppField>
        <form.AppForm>
          <form.SubmitButton pending={false}>{t(texts.continue)}</form.SubmitButton>
        </form.AppForm>
      </AuthForm>
    </section>
  );
}
