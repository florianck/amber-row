import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "../sheet";

function CabinetSheet() {
  return (
    <Sheet>
      <SheetTrigger>Zuhause</SheetTrigger>
      <SheetContent title="Barschränke" description="Jeder Barschrank hat seine eigene Karte.">
        <SheetClose>Fertig</SheetClose>
      </SheetContent>
    </Sheet>
  );
}

test("a sheet opens from its trigger as a dialog named by its title and described by its description", async () => {
  const person = userEvent.setup();
  render(<CabinetSheet />);

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await person.click(screen.getByRole("button", { name: "Zuhause" }));

  const sheet = await screen.findByRole("dialog", { name: "Barschränke" });
  expect(sheet).toHaveAccessibleDescription("Jeder Barschrank hat seine eigene Karte.");
});

test("a sheet closes from its close button and from Escape", async () => {
  const person = userEvent.setup();
  render(<CabinetSheet />);

  await person.click(screen.getByRole("button", { name: "Zuhause" }));
  await person.click(await screen.findByRole("button", { name: "Fertig" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  await person.click(screen.getByRole("button", { name: "Zuhause" }));
  await screen.findByRole("dialog");
  await person.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
