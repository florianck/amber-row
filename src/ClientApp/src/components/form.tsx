import { createFormHook, createFormHookContexts } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "./field";
import { Input, type InputProps } from "./input";
import { PasswordInput } from "./password-input";

const { fieldContext, formContext, useFieldContext } = createFormHookContexts();

function firstError(errors: readonly unknown[]): string | undefined {
  return errors.find((error): error is string => typeof error === "string" && error !== "");
}

type TextInputProps = Omit<InputProps, "value" | "defaultValue" | "onValueChange" | "onBlur" | "name">;

interface LabelledProps {
  label: string;
  hint?: string;
}

function TextField({ label, hint, ...input }: LabelledProps & TextInputProps) {
  const field = useFieldContext<string>();
  const error = firstError(field.state.meta.errors);
  return (
    <Field name={field.name} invalid={error !== undefined}>
      <FieldLabel>{label}</FieldLabel>
      <Input
        {...input}
        value={field.state.value}
        onValueChange={(value) => {
          field.handleChange(value);
        }}
        onBlur={field.handleBlur}
      />
      {hint === undefined ? null : <FieldDescription>{hint}</FieldDescription>}
      {error === undefined ? null : <FieldError>{error}</FieldError>}
    </Field>
  );
}

function PasswordField({
  label,
  hint,
  revealLabel,
  ...input
}: LabelledProps & TextInputProps & { revealLabel: string }) {
  const field = useFieldContext<string>();
  const error = firstError(field.state.meta.errors);
  return (
    <Field name={field.name} invalid={error !== undefined}>
      <FieldLabel>{label}</FieldLabel>
      <PasswordInput
        {...input}
        revealLabel={revealLabel}
        value={field.state.value}
        onValueChange={(value) => {
          field.handleChange(value);
        }}
        onBlur={field.handleBlur}
      />
      {hint === undefined ? null : <FieldDescription>{hint}</FieldDescription>}
      {error === undefined ? null : <FieldError>{error}</FieldError>}
    </Field>
  );
}

function CheckboxField({ label }: { label: string }) {
  const field = useFieldContext<boolean>();
  const error = firstError(field.state.meta.errors);
  return (
    <Field name={field.name} invalid={error !== undefined}>
      <FieldLabel className="flex cursor-pointer items-start gap-3 text-[15px] font-normal text-text">
        <Checkbox
          checked={field.state.value}
          onCheckedChange={(checked) => {
            field.handleChange(checked);
          }}
        />
        <span className="pt-0.5">{label}</span>
      </FieldLabel>
      {error === undefined ? null : <FieldError>{error}</FieldError>}
    </Field>
  );
}

function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <Button type="submit" disabled={pending} focusableWhenDisabled className="w-full">
      {children}
    </Button>
  );
}

export function FormProblem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-5 rounded-field border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
      {children}
    </p>
  );
}

export const { useAppForm, withForm } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: { TextField, PasswordField, CheckboxField },
  formComponents: { SubmitButton },
});

export { revalidateLogic } from "@tanstack/react-form";
