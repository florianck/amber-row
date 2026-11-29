import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Field, FieldDescription, FieldError, FieldLabel } from "../field";
import { Input } from "../input";

test("a field names its input by its label and describes it by its hint", () => {
  render(
    <Field>
      <FieldLabel>Benutzername</FieldLabel>
      <Input />
      <FieldDescription>3 bis 32 Zeichen</FieldDescription>
    </Field>,
  );

  expect(screen.getByRole("textbox", { name: "Benutzername" })).toHaveAccessibleDescription("3 bis 32 Zeichen");
});

test("an invalid field marks its input invalid and announces the error with it", () => {
  render(
    <Field invalid>
      <FieldLabel>Passwort</FieldLabel>
      <Input />
      <FieldError>Mindestens 12 Zeichen.</FieldError>
    </Field>,
  );

  const input = screen.getByRole("textbox", { name: "Passwort" });
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription("Mindestens 12 Zeichen.");
});
