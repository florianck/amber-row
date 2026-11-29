import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import { Field, FieldLabel } from "../field";
import { PasswordInput } from "../password-input";

function renderPassword() {
  render(
    <Field>
      <FieldLabel>Passwort</FieldLabel>
      <PasswordInput revealLabel="Passwort anzeigen" defaultValue="correct horse" />
    </Field>,
  );
  return screen.getByLabelText("Passwort", { selector: "input" });
}

test("a password is hidden until it is revealed, and hidden again on a second press", async () => {
  const password = renderPassword();
  const reveal = screen.getByRole("button", { name: "Passwort anzeigen" });
  expect(password).toHaveAttribute("type", "password");
  expect(reveal).toHaveAttribute("aria-pressed", "false");

  await userEvent.click(reveal);
  expect(password).toHaveAttribute("type", "text");
  expect(reveal).toHaveAttribute("aria-pressed", "true");

  await userEvent.click(reveal);
  expect(password).toHaveAttribute("type", "password");
});
