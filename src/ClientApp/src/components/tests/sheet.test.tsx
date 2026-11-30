import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "../sheet";

test("a sheet opens from its trigger as a named, described dialog and closes from inside", async () => {
  const person = userEvent.setup();
  render(
    <Sheet>
      <SheetTrigger>Öffnen</SheetTrigger>
      <SheetContent title="Spirituosenart" description="Danach ist die Karte gruppiert.">
        <SheetClose>Gin</SheetClose>
      </SheetContent>
    </Sheet>,
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  await person.click(screen.getByRole("button", { name: "Öffnen" }));
  const sheet = await screen.findByRole("dialog", { name: "Spirituosenart" });
  expect(sheet).toHaveAccessibleDescription("Danach ist die Karte gruppiert.");
  await person.click(screen.getByRole("button", { name: "Gin" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
