import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { OwnerHome } from "../OwnerHome";
import { anOwner, authHandlers } from "../authHandlers";
import { authQueries } from "../authQueries";

test("a signed-in Owner sees who is signed in and can sign out, which forgets everything cached", async () => {
  server.use(authHandlers.signsOut(), authHandlers.signedOut());
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(authQueries.me().queryKey, anOwner({ username: "niko" }));
  const { person } = renderWithProviders(<OwnerHome owner={anOwner({ username: "niko" })} />, { queryClient });

  expect(await screen.findByRole("heading", { name: "niko" })).toBeVisible();
  expect(screen.getByText("Angemeldet als")).toBeVisible();
  expect(screen.getByText("Bald legst du hier deinen ersten Barschrank an.")).toBeVisible();
  await person.click(screen.getByRole("button", { name: "Abmelden" }));

  await waitFor(() => {
    expect(queryClient.getQueryData(authQueries.me().queryKey)).toBeUndefined();
  });
});

test("the avatar with the Owner's initial leads to the account", async () => {
  renderWithProviders(<OwnerHome owner={anOwner({ username: "niko" })} />);

  const avatar = await screen.findByRole("link", { name: "Konto" });
  expect(avatar).toHaveAttribute("href", "/account");
  expect(avatar).toHaveTextContent("N");
});
