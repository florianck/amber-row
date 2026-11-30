import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { useAppForm } from "../form";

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
