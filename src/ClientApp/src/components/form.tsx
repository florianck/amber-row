import { createFormHook, createFormHookContexts } from "@tanstack/react-form";
import type { ReactNode } from "react";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { useConnection } from "./connection";
import { formatNumber } from "../i18n/numbers";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  type FieldMarkProps,
  MarkBadge,
  MarkedControl,
  markedControl,
  markedFieldStyle,
} from "./field";
import { Input, type InputProps } from "./input";
import { PasswordInput } from "./password-input";
import { Switch } from "./switch";

const { fieldContext, formContext, useFieldContext } = createFormHookContexts();

function firstError(errors: readonly unknown[]): string | undefined {
  return errors.find((error): error is string => typeof error === "string" && error !== "");
}

type TextInputProps = Omit<InputProps, "value" | "defaultValue" | "onValueChange" | "onBlur" | "name" | "maxLength">;

interface SubmittableForm {
  handleSubmit: () => Promise<void>;
  state: { fieldMeta: Readonly<Partial<Record<string, { errors: readonly unknown[] }>>> };
}

export async function submitAndFocusFirstInvalidField(form: SubmittableForm, element: HTMLFormElement) {
  await form.handleSubmit();
  const { fieldMeta } = form.state;
  const invalid = [...element.querySelectorAll<HTMLElement>("[name]")].find(
    (control) => firstError(fieldMeta[control.getAttribute("name") ?? ""]?.errors ?? []) !== undefined,
  );
  invalid?.focus({ preventScroll: true });
  invalid?.scrollIntoView({ block: "center" });
}

const nearTheLimit = 0.9;

function CharacterCount({ typed, limit }: { typed: string; limit: number | undefined }) {
  const length = typed.trim().length;
  return limit === undefined || length < limit * nearTheLimit ? null : (
    <span
      aria-hidden="true"
      data-over={length > limit ? "" : undefined}
      className="self-end justify-self-end text-[12.5px] tabular-nums text-muted data-over:text-danger"
    >
      {formatNumber(length)}/{formatNumber(limit)}
    </span>
  );
}

interface LabelledProps {
  label: string;
  hint?: string;
  mark?: FieldMarkProps | undefined;
}

function Labelled({
  label,
  mark,
  required,
}: Pick<LabelledProps, "label" | "mark"> & { required?: boolean | undefined }) {
  return (
    <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <FieldLabel>
        {label}
        <RequiredMark required={required} />
      </FieldLabel>
      {mark === undefined ? null : mark.kind === "awaiting" ? (
        <MarkBadge mark={mark} />
      ) : (
        <FieldDescription render={<MarkBadge mark={mark} />} />
      )}
    </div>
  );
}

function RequiredMark({ required }: { required: boolean | undefined }) {
  return required === true ? (
    <span aria-hidden="true" className="text-amber">
      {" *"}
    </span>
  ) : null;
}

function TextField({ label, hint, mark, limit, ...input }: LabelledProps & TextInputProps & { limit?: number }) {
  const field = useFieldContext<string>();
  const error = firstError(field.state.meta.errors);
  return (
    <Field
      name={field.name}
      invalid={error !== undefined}
      data-mark={mark?.kind}
      style={markedFieldStyle(mark)}
      className="group"
    >
      <Labelled label={label} mark={mark} required={input.required} />
      <MarkedControl>
        <Input
          {...input}
          className={markedControl}
          value={field.state.value}
          onValueChange={(value) => {
            field.handleChange(value);
          }}
          onBlur={field.handleBlur}
        />
      </MarkedControl>
      {hint === undefined ? null : <FieldDescription>{hint}</FieldDescription>}
      {error === undefined ? null : <FieldError>{error}</FieldError>}
      <CharacterCount typed={field.state.value} limit={limit} />
    </Field>
  );
}

function TextAreaField({
  label,
  hint,
  mark,
  rows,
  limit,
  ...input
}: LabelledProps & TextInputProps & { rows: number; limit?: number }) {
  const field = useFieldContext<string>();
  const error = firstError(field.state.meta.errors);
  return (
    <Field
      name={field.name}
      invalid={error !== undefined}
      data-mark={mark?.kind}
      style={markedFieldStyle(mark)}
      className="group"
    >
      <Labelled label={label} mark={mark} />
      <MarkedControl lines={2}>
        <Input
          {...input}
          render={<textarea rows={rows} />}
          className={`block h-auto resize-y py-3.5 leading-normal ${markedControl}`}
          value={field.state.value}
          onValueChange={(value) => {
            field.handleChange(value);
          }}
          onBlur={field.handleBlur}
        />
      </MarkedControl>
      {hint === undefined ? null : <FieldDescription>{hint}</FieldDescription>}
      {error === undefined ? null : <FieldError>{error}</FieldError>}
      <CharacterCount typed={field.state.value} limit={limit} />
    </Field>
  );
}

function SelectField({ label, hint, mark, children }: LabelledProps & { children: ReactNode }) {
  const field = useFieldContext<string>();
  return (
    <Field name={field.name} data-mark={mark?.kind} style={markedFieldStyle(mark)} className="group">
      <Labelled label={label} mark={mark} />
      <MarkedControl>
        <Input
          render={<select>{children}</select>}
          className={`appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 12 8%22><path d=%22M1 1l5 5 5-5%22 fill=%22none%22 stroke=%22%23e2a24c%22 stroke-width=%221.6%22/></svg>')] bg-[length:12px_8px] bg-[position:right_1rem_center] bg-no-repeat pr-10 ${markedControl}`}
          value={field.state.value}
          onValueChange={(value) => {
            field.handleChange(value);
          }}
          onBlur={field.handleBlur}
        />
      </MarkedControl>
      {hint === undefined ? null : <FieldDescription>{hint}</FieldDescription>}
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

function SwitchField({ label, hint }: LabelledProps) {
  const field = useFieldContext<boolean>();
  return (
    <Field
      name={field.name}
      className="flex-row items-center justify-between gap-4 rounded-field border border-line bg-surface px-4 py-3.5"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <FieldLabel className="cursor-pointer text-[15px] font-normal text-text">{label}</FieldLabel>
        {hint === undefined ? null : <FieldDescription className="text-xs">{hint}</FieldDescription>}
      </div>
      <Switch
        checked={field.state.value}
        onCheckedChange={(checked) => {
          field.handleChange(checked);
        }}
      />
    </Field>
  );
}

function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  const connection = useConnection();
  return (
    <>
      <Button
        type="submit"
        disabled={pending || connection.offline}
        focusableWhenDisabled
        aria-describedby={connection.describedBy}
        className="w-full"
      >
        {children}
      </Button>
      {connection.hint}
    </>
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
  fieldComponents: { TextField, TextAreaField, SelectField, PasswordField, CheckboxField, SwitchField },
  formComponents: { SubmitButton },
});

export { revalidateLogic } from "@tanstack/react-form";
