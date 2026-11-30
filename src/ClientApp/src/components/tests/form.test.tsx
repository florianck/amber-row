import { onlineManager } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { renderWithProviders } from "../../testing/renderWithProviders";
import { revalidateLogic, useAppForm } from "../form";

function NameForm({ onSubmit }: { onSubmit: (name: string) => void }) {
  const form = useAppForm({
    defaultValues: { name: "", agreed: false },
    validationLogic: revalidateLogic(),
    onSubmit: ({ value }) => {
      onSubmit(value.name);
    },
  });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.AppField
        name="name"
        validators={{ onDynamic: ({ value }) => (value === "" ? "Gib einen Namen ein." : undefined) }}
      >
        {(field) => <field.TextField label="Name" hint="So nennen wir dich." />}
      </form.AppField>
      <form.AppField name="agreed" validators={{ onDynamic: ({ value }) => (value ? undefined : "Bitte zustimmen.") }}>
        {(field) => <field.CheckboxField label="Einverstanden" />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton pending={false}>Speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  );
}

test("errors appear only once the form is submitted, then follow every change", async () => {
  const person = userEvent.setup();
  const submitted = vi.fn<(name: string) => void>();
  render(<NameForm onSubmit={submitted} />);
  const name = screen.getByRole("textbox", { name: "Name" });
  expect(name).toHaveAccessibleDescription("So nennen wir dich.");
  expect(screen.queryByText("Gib einen Namen ein.")).not.toBeInTheDocument();

  await person.click(screen.getByRole("button", { name: "Speichern" }));
  expect(name).toBeInvalid();
  expect(name).toHaveAccessibleDescription(/Gib einen Namen ein\./u);
  expect(screen.getByText("Bitte zustimmen.")).toBeVisible();

  await person.type(name, "Niko");
  expect(screen.queryByText("Gib einen Namen ein.")).not.toBeInTheDocument();
  expect(submitted).not.toHaveBeenCalled();
});

test("a valid form is submitted with what was entered", async () => {
  const person = userEvent.setup();
  const submitted = vi.fn<(name: string) => void>();
  render(<NameForm onSubmit={submitted} />);

  await person.type(screen.getByRole("textbox", { name: "Name" }), "Niko");
  await person.click(screen.getByRole("checkbox", { name: "Einverstanden" }));
  await person.click(screen.getByRole("button", { name: "Speichern" }));

  expect(submitted).toHaveBeenCalledWith("Niko");
});

test("offline, the form cannot be submitted and says why", async () => {
  onlineManager.setOnline(false);
  const submitted = vi.fn<(name: string) => void>();
  renderWithProviders(<NameForm onSubmit={submitted} />);
  const person = userEvent.setup();
  await person.type(await screen.findByRole("textbox", { name: "Name" }), "Niko");
  await person.click(screen.getByRole("checkbox", { name: "Einverstanden" }));

  await person.click(screen.getByRole("button", { name: "Speichern" }));

  expect(screen.getByRole("button", { name: "Speichern" })).toHaveAccessibleDescription("Nur mit Verbindung möglich");
  expect(submitted).not.toHaveBeenCalled();
});
