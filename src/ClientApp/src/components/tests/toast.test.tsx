import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Toasts, toasts } from "../toast";

test("a toast added from anywhere is announced", async () => {
  render(<Toasts />);

  act(() => {
    toasts.add({ title: "Gespeichert und auf der Karte" });
  });

  expect(await screen.findByText("Gespeichert und auf der Karte")).toBeVisible();
  expect(screen.queryByRole("button")).toBeNull();
});

test("a toast may offer one action to click", async () => {
  const person = userEvent.setup();
  const print = vi.fn<() => void>();
  render(<Toasts />);

  act(() => {
    toasts.add({
      title: "Gespeichert und auf der Karte",
      actionProps: { children: "Kartenseite drucken", onClick: print },
    });
  });
  await person.click(await screen.findByRole("button", { name: "Kartenseite drucken" }));

  expect(print).toHaveBeenCalledOnce();
});

test("an error toast is marked as one", async () => {
  render(<Toasts />);

  act(() => {
    toasts.add({ title: "Die Kartenseite ließ sich nicht erstellen.", type: "error" });
  });

  const title = await screen.findByText("Die Kartenseite ließ sich nicht erstellen.");
  expect(title.closest("[data-type]")).toHaveAttribute("data-type", "error");
});
