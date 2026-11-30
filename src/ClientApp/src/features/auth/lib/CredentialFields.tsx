import { useTranslation } from "react-i18next";
import { withForm } from "../../../components/form";
import { typedAsIs } from "./AuthScreen";
import { explained, newPasswordProblem, requiredProblem, usernameProblem } from "./messages";

export const signInDefaults = { username: "", password: "" };

export const SignInFields = withForm({
  defaultValues: signInDefaults,
  render: function SignInFieldsRender({ form }) {
    const { t } = useTranslation("auth");
    return (
      <>
        <form.AppField
          name="username"
          validators={{ onDynamic: ({ value }) => explained(t, requiredProblem(value, "validation.usernameRequired")) }}
        >
          {(field) => (
            <field.TextField label={t("fields.username")} autoComplete="username" enterKeyHint="next" {...typedAsIs} />
          )}
        </form.AppField>
        <form.AppField
          name="password"
          validators={{ onDynamic: ({ value }) => explained(t, requiredProblem(value, "validation.passwordRequired")) }}
        >
          {(field) => (
            <field.PasswordField
              label={t("fields.password")}
              revealLabel={t("fields.revealPassword")}
              autoComplete="current-password"
              enterKeyHint="go"
            />
          )}
        </form.AppField>
      </>
    );
  },
});

export const signUpDefaults = { bootstrapCode: "", username: "", password: "" };

export const BootstrapCodeField = withForm({
  defaultValues: signUpDefaults,
  render: function BootstrapCodeFieldRender({ form }) {
    const { t } = useTranslation("auth");
    return (
      <form.AppField
        name="bootstrapCode"
        validators={{
          onDynamic: ({ value }) => explained(t, requiredProblem(value, "validation.bootstrapCodeRequired")),
        }}
      >
        {(field) => (
          <field.TextField
            label={t("fields.bootstrapCode")}
            hint={t("signUp.bootstrapCodeHint")}
            autoComplete="off"
            enterKeyHint="next"
            {...typedAsIs}
          />
        )}
      </form.AppField>
    );
  },
});

export const NewCredentialFields = withForm({
  defaultValues: signUpDefaults,
  render: function NewCredentialFieldsRender({ form }) {
    const { t } = useTranslation("auth");
    return (
      <>
        <form.AppField name="username" validators={{ onDynamic: ({ value }) => explained(t, usernameProblem(value)) }}>
          {(field) => (
            <field.TextField
              label={t("fields.username")}
              hint={t("signUp.usernameHint")}
              autoComplete="username"
              enterKeyHint="next"
              {...typedAsIs}
            />
          )}
        </form.AppField>
        <form.AppField
          name="password"
          validators={{ onDynamic: ({ value }) => explained(t, newPasswordProblem(value)) }}
        >
          {(field) => (
            <field.PasswordField
              label={t("fields.password")}
              hint={t("signUp.passwordHint")}
              revealLabel={t("fields.revealPassword")}
              autoComplete="new-password"
              enterKeyHint="go"
            />
          )}
        </form.AppField>
      </>
    );
  },
});

export const passwordResetDefaults = { username: "", recoveryCode: "", newPassword: "" };

export const PasswordResetFields = withForm({
  defaultValues: passwordResetDefaults,
  render: function PasswordResetFieldsRender({ form }) {
    const { t } = useTranslation("auth");
    return (
      <>
        <form.AppField
          name="username"
          validators={{ onDynamic: ({ value }) => explained(t, requiredProblem(value, "validation.usernameRequired")) }}
        >
          {(field) => (
            <field.TextField label={t("fields.username")} autoComplete="username" enterKeyHint="next" {...typedAsIs} />
          )}
        </form.AppField>
        <form.AppField
          name="recoveryCode"
          validators={{
            onDynamic: ({ value }) => explained(t, requiredProblem(value, "validation.recoveryCodeRequired")),
          }}
        >
          {(field) => (
            <field.TextField
              label={t("fields.recoveryCode")}
              hint={t("passwordReset.recoveryCodeHint")}
              autoComplete="off"
              enterKeyHint="next"
              {...typedAsIs}
            />
          )}
        </form.AppField>
        <form.AppField
          name="newPassword"
          validators={{ onDynamic: ({ value }) => explained(t, newPasswordProblem(value)) }}
        >
          {(field) => (
            <field.PasswordField
              label={t("fields.newPassword")}
              hint={t("passwordReset.passwordHint")}
              revealLabel={t("fields.revealPassword")}
              autoComplete="new-password"
              enterKeyHint="go"
            />
          )}
        </form.AppField>
      </>
    );
  },
});
