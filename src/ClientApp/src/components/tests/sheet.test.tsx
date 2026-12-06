import { fireEvent, render, screen } from "@testing-library/react";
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

function drag(element: Element, { by }: { by: number }) {
  // jsdom does no layout, so it cannot tell which element lies under the pointer.
  document.elementFromPoint = () => element;
  const pointer = { pointerId: 1, pointerType: "mouse", button: 0, buttons: 1, clientX: 100 };
  fireEvent.pointerDown(element, { ...pointer, clientY: 100 });
  for (let step = 1; step <= 4; step += 1) {
    fireEvent.pointerMove(element, { ...pointer, clientY: 100 + (by * step) / 4 });
  }
  fireEvent.pointerUp(element, { ...pointer, buttons: 0, clientY: 100 + by });
  Reflect.deleteProperty(document, "elementFromPoint");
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

test("a sheet closes when it is dragged down", async () => {
  const person = userEvent.setup();
  render(<CabinetSheet />);

  await person.click(screen.getByRole("button", { name: "Zuhause" }));
  drag(await screen.findByRole("dialog"), { by: 300 });

  await expect.poll(() => screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a sheet stays open when it is dragged up", async () => {
  const person = userEvent.setup();
  render(<CabinetSheet />);

  await person.click(screen.getByRole("button", { name: "Zuhause" }));
  drag(await screen.findByRole("dialog"), { by: -300 });

  expect(screen.getByRole("dialog", { name: "Barschränke" })).toBeInTheDocument();
});
