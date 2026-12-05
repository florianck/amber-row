import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { revalidateLogic, submitAndFocusFirstInvalidField, useAppForm } from "../form";

interface Entry {
  name: string;
  note: string;
  country: string;
}

function EntryForm({ onSubmit }: { onSubmit: (entry: Entry) => void }) {
  const form = useAppForm({
    defaultValues: { name: "", note: "", country: "" },
    onSubmit: ({ value }) => {
      onSubmit(value);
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
      <form.AppField name="name">{(field) => <field.TextField label="Name" required />}</form.AppField>
      <form.AppField name="note">
        {(field) => <field.TextAreaField label="Notiz" hint="Nur für dich." rows={3} />}
      </form.AppField>
      <form.AppField name="country">
        {(field) => (
          <field.SelectField label="Land" hint="Aus der Liste.">
            <option value="">Nicht angegeben</option>
            <option value="GR">Griechenland</option>
          </field.SelectField>
        )}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton pending={false}>Speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  );
}

test("a required field is marked for the eye and for assistive technology, not in its name", () => {
  render(<EntryForm onSubmit={vi.fn<(entry: Entry) => void>()} />);

  const name = screen.getByRole("textbox", { name: "Name" });
  expect(name).toBeRequired();
  expect(screen.getByText("Name").textContent).toBe("Name *");
  expect(screen.getByRole("textbox", { name: "Notiz" })).not.toBeRequired();
});

test("a text area and a list take what is entered and chosen", async () => {
  const person = userEvent.setup();
  const submitted = vi.fn<(entry: Entry) => void>();
  render(<EntryForm onSubmit={submitted} />);
  const note = screen.getByRole("textbox", { name: "Notiz" });
  const country = screen.getByRole("combobox", { name: "Land" });
  expect(note.tagName).toBe("TEXTAREA");
  expect(note).toHaveAttribute("rows", "3");
  expect(note).toHaveAccessibleDescription("Nur für dich.");
  expect(country).toHaveAccessibleDescription("Aus der Liste.");

  await person.type(note, "Zeile eins{Enter}Zeile zwei");
  await person.selectOptions(country, "Griechenland");
  await person.click(screen.getByRole("button", { name: "Speichern" }));

  expect(submitted).toHaveBeenCalledWith({ name: "", note: "Zeile eins\nZeile zwei", country: "GR" });
});

function SettingsForm({ onSubmit }: { onSubmit: (settings: { shown: boolean }) => void }) {
  const form = useAppForm({
    defaultValues: { shown: true },
    onSubmit: ({ value }) => {
      onSubmit(value);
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
      <form.AppField name="shown">
        {(field) => <field.SwitchField label="Auf der Karte zeigen" hint="Gäste sehen sie." />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton pending={false}>Speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  );
}

test("a switch is named by its label, described by its hint and flipped by a tap", async () => {
  const person = userEvent.setup();
  const submitted = vi.fn<(settings: { shown: boolean }) => void>();
  render(<SettingsForm onSubmit={submitted} />);
  const shown = screen.getByRole("switch", { name: "Auf der Karte zeigen" });
  expect(shown).toBeChecked();
  expect(shown).toHaveAccessibleDescription("Gäste sehen sie.");

  await person.click(shown);
  expect(shown).not.toBeChecked();
  await person.click(screen.getByRole("button", { name: "Speichern" }));
  expect(submitted).toHaveBeenLastCalledWith({ shown: false });

  await person.click(screen.getByText("Auf der Karte zeigen"));
  await person.click(screen.getByRole("button", { name: "Speichern" }));
  expect(submitted).toHaveBeenLastCalledWith({ shown: true });
});

const longerThan = (limit: number) => ({
  onDynamic: ({ value }: { value: string }) =>
    value.length > limit ? `Höchstens ${String(limit)} Zeichen.` : undefined,
});

function LimitedForm() {
  const form = useAppForm({
    defaultValues: { title: "", note: "" },
    validationLogic: revalidateLogic(),
    onSubmit: vi.fn<() => void>(),
  });
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submitAndFocusFirstInvalidField(form, event.currentTarget);
      }}
    >
      <form.AppField name="title" validators={longerThan(10)}>
        {(field) => <field.TextField label="Titel" limit={10} />}
      </form.AppField>
      <form.AppField name="note" validators={longerThan(2000)}>
        {(field) => <field.TextAreaField label="Notiz" rows={3} limit={2000} />}
      </form.AppField>
      <form.AppForm>
        <form.SubmitButton pending={false}>Speichern</form.SubmitButton>
      </form.AppForm>
    </form>
  );
}

test("a count appears once a text nears its limit and turns to a warning past it", async () => {
  const person = userEvent.setup();
  render(<LimitedForm />);
  const title = screen.getByRole("textbox", { name: "Titel" });

  await person.type(title, "x".repeat(8));
  expect(screen.queryByText("8/10")).toBeNull();
  await person.type(title, "x");
  expect(screen.getByText("9/10")).not.toHaveAttribute("data-over");
  await person.type(title, "xx");
  expect(screen.getByText("11/10")).toHaveAttribute("data-over");
  expect(title).not.toHaveAccessibleDescription(/11\/10/u);
  await person.click(screen.getByRole("textbox", { name: "Notiz" }));
  await person.paste("x".repeat(1800));
  expect(screen.getByText("1.800/2.000")).toBeVisible();
});

test("saving focuses the first invalid field on the page, marked and explained", async () => {
  const person = userEvent.setup();
  render(<LimitedForm />);
  const title = screen.getByRole("textbox", { name: "Titel" });
  const note = screen.getByRole("textbox", { name: "Notiz" });
  await person.click(note);
  await person.paste("x".repeat(2001));
  await person.type(title, "x".repeat(11));

  await person.click(screen.getByRole("button", { name: "Speichern" }));

  expect(title).toHaveAttribute("aria-invalid", "true");
  expect(title).toHaveAccessibleDescription("Höchstens 10 Zeichen.");
  expect(note).toHaveAttribute("aria-invalid", "true");
  expect(title).toHaveFocus();
});
