import { onlineManager } from "@tanstack/react-query";
import { act, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../testing/renderWithProviders";
import { Button } from "../button";
import { useConnection } from "../connection";

function Save() {
  const connection = useConnection();
  return (
    <>
      <Button disabled={connection.offline} focusableWhenDisabled aria-describedby={connection.describedBy}>
        Speichern
      </Button>
      {connection.hint}
    </>
  );
}

test("offline, a writing control says it needs a connection", async () => {
  onlineManager.setOnline(false);

  renderWithProviders(<Save />);

  const save = await screen.findByRole("button", { name: "Speichern" });
  expect(save).toHaveAttribute("aria-disabled", "true");
  expect(save).toHaveAccessibleDescription("Nur mit Verbindung möglich");
});

test("online, a writing control has no hint", async () => {
  renderWithProviders(<Save />);

  const save = await screen.findByRole("button", { name: "Speichern" });
  expect(save).toBeEnabled();
  expect(screen.queryByText("Nur mit Verbindung möglich")).not.toBeInTheDocument();
});

test("the control follows the connection", async () => {
  renderWithProviders(<Save />);
  const save = await screen.findByRole("button", { name: "Speichern" });

  act(() => {
    onlineManager.setOnline(false);
  });
  expect(save).toHaveAttribute("aria-disabled", "true");
  act(() => {
    onlineManager.setOnline(true);
  });
  expect(save).toBeEnabled();
});
