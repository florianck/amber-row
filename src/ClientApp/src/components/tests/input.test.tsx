import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { Input } from "../input";

function Form({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {children}
      <button type="submit">Speichern</button>
    </form>
  );
}

function BottleFields({ onSubmit }: { onSubmit: () => void }) {
  return (
    <Form onSubmit={onSubmit}>
      <Input aria-label="Name" enterKeyHint="next" />
      <Input aria-label="Deaktiviert" disabled />
      <select aria-label="Land" />
      <Input aria-label="Alter" enterKeyHint="next" />
      <Input aria-label="Notiz" render={<textarea />} />
      <Input aria-label="Code" enterKeyHint="go" />
    </Form>
  );
}

test("Enter in a field whose key says next moves on to the next enabled field instead of submitting", async () => {
  const person = userEvent.setup();
  const submitted = vi.fn<() => void>();
  render(<BottleFields onSubmit={submitted} />);

  await person.type(screen.getByRole("textbox", { name: "Name" }), "Talisker{Enter}");
  expect(screen.getByRole("combobox", { name: "Land" })).toHaveFocus();

  await person.type(screen.getByRole("textbox", { name: "Alter" }), "10{Enter}");
  expect(screen.getByRole("textbox", { name: "Notiz" })).toHaveFocus();
  expect(submitted).not.toHaveBeenCalled();
});

test("Enter in a field whose key says go submits the form", async () => {
  const person = userEvent.setup();
  const submitted = vi.fn<() => void>();
  render(<BottleFields onSubmit={submitted} />);

  await person.type(screen.getByRole("textbox", { name: "Code" }), "1234{Enter}");

  expect(submitted).toHaveBeenCalledOnce();
});

test("Enter in the last field submits the form even when its key says next", async () => {
  const person = userEvent.setup();
  const submitted = vi.fn<() => void>();
  render(
    <Form onSubmit={submitted}>
      <Input aria-label="Name" enterKeyHint="next" />
    </Form>,
  );

  await person.type(screen.getByRole("textbox", { name: "Name" }), "Talisker{Enter}");

  expect(submitted).toHaveBeenCalledOnce();
});
