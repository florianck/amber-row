import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { AccountLink } from "../AccountLink";
import { anOwner, authHandlers } from "../authHandlers";
import { authQueries } from "../authQueries";
import { server } from "../../../testing/server";
import { answeredAWhileAgo, watchRequests } from "../../../testing/taps";

test("the avatar with the Owner's initial leads to the account", async () => {
  renderWithProviders(<AccountLink owner={anOwner({ username: "niko" })} />);

  const avatar = await screen.findByRole("link", { name: "Konto" });
  expect(avatar).toHaveAttribute("href", "/account");
  expect(avatar).toHaveTextContent("N");
});

test("opening the account asks for the sent Invitations again", async () => {
  server.use(authHandlers.invitations());
  const queryClient = answeredAWhileAgo([authQueries.invitations().queryKey, []]);
  const asked = watchRequests();
  const { person } = renderWithProviders(<AccountLink owner={anOwner()} />, { queryClient });

  await person.click(await screen.findByRole("link", { name: "Konto" }));

  expect(asked).toEqual(["/api/auth/invitations"]);
});
