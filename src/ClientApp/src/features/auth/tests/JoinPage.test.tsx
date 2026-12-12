import { screen, waitFor } from "@testing-library/react";
import { HttpResponse, delay, http } from "msw";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { cabinetQueries } from "../../cabinets/cabinetQueries";
import { JoinPage } from "../JoinPage";
import { anInvitationLookup, anOwner, authHandlers } from "../authHandlers";
import { authQueries } from "../authQueries";

function renderJoin() {
  return renderWithProviders(<JoinPage invitation="the-token" />, { path: "/join?invitation=the-token" });
}

test("a signed-in Owner sees who invites them into which Cabinet, joins and lands in it", async () => {
  let sent: unknown = null;
  let presented: unknown = null;
  server.use(
    authHandlers.signedIn(anOwner({ username: "ben" })),
    http.post("*/api/auth/invitations/lookup", async ({ request }) => {
      presented = await request.json();
      return HttpResponse.json(anInvitationLookup());
    }),
    http.post("*/api/auth/invitations/acceptance", async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json({ cabinetId: "c7" });
    }),
  );
  const { person, router, queryClient } = renderJoin();
  queryClient.setQueryData(cabinetQueries.list().queryKey, []);

  expect(await screen.findByRole("heading", { level: 1, name: "Barschrank beitreten" })).toBeVisible();
  expect(await screen.findByText("anna lädt dich in den Barschrank „Büro“ ein")).toBeVisible();
  expect(screen.getByText("Du bist eingeladen")).toBeVisible();
  expect(
    screen.getByText(
      "Als Mitglied siehst und pflegst du seine Flaschen und seine Karte, genau wie alle anderen Mitglieder.",
    ),
  ).toBeVisible();
  expect(presented).toEqual({ invitationToken: "the-token" });
  expect(screen.queryByRole("link", { name: "Anmelden" })).toBeNull();
  await person.click(await screen.findByRole("button", { name: "Beitreten" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/cabinets/c7");
  });
  expect(sent).toEqual({ invitationToken: "the-token" });
  expect(queryClient.getQueryState(cabinetQueries.list().queryKey)?.isInvalidated).toBe(true);
  expect(queryClient.getQueryState(authQueries.me().queryKey)?.isInvalidated).toBe(false);
});

test("an Invitation from an account deleted since names only the Cabinet", async () => {
  server.use(authHandlers.signedIn(), authHandlers.looksUpInvitation(anInvitationLookup({ sender: null })));
  renderJoin();

  expect(await screen.findByText("Du bist in den Barschrank „Büro“ eingeladen")).toBeVisible();
});

test("while joining, the button says so", async () => {
  server.use(
    authHandlers.signedIn(),
    authHandlers.looksUpInvitation(),
    http.post("*/api/auth/invitations/acceptance", () => delay("infinite")),
  );
  const { person } = renderJoin();

  await person.click(await screen.findByRole("button", { name: "Beitreten" }));

  expect(await screen.findByRole("button", { name: "Wird beigetreten …" })).toHaveAttribute("aria-disabled", "true");
});

test("someone signed out is offered to sign in or to create an account, both keeping the Invitation", async () => {
  server.use(authHandlers.signedOut(), authHandlers.looksUpInvitation());
  renderJoin();

  expect(await screen.findByText("anna lädt dich in den Barschrank „Büro“ ein")).toBeVisible();
  expect(await screen.findByRole("link", { name: "Anmelden" })).toHaveAttribute(
    "href",
    "/sign-in?invitation=the-token",
  );
  expect(screen.getByRole("link", { name: "Konto erstellen" })).toHaveAttribute(
    "href",
    "/sign-up?invitation=the-token",
  );
  expect(screen.queryByRole("button", { name: "Beitreten" })).toBeNull();
});

test.each([
  ["accepted", "Diese Einladung wurde schon benutzt. Bitte frag nach einer neuen."],
  ["withdrawn", "Diese Einladung wurde zurückgezogen. Bitte frag nach einer neuen."],
  ["expired", "Diese Einladung ist abgelaufen. Bitte frag nach einer neuen."],
] as const)("an Invitation that is %s says so and offers nothing to do", async (status, message) => {
  server.use(authHandlers.signedIn(), authHandlers.looksUpInvitation(anInvitationLookup({ status })));
  renderJoin();

  expect(await screen.findByText(message)).toBeVisible();
  expect(screen.queryByRole("button", { name: "Beitreten" })).toBeNull();
});

test("an unknown link says so", async () => {
  server.use(authHandlers.signedIn(), authHandlers.refusesLookup("auth.invitation-unknown"));
  renderJoin();

  expect(
    await screen.findByText("Diesen Einladungslink gibt es nicht. Prüf, ob du ihn vollständig kopiert hast."),
  ).toBeVisible();
});

test("a link without its Invitation says it is unknown", async () => {
  server.use(authHandlers.signedIn());
  renderWithProviders(<JoinPage invitation={undefined} />, { path: "/join" });

  expect(
    await screen.findByText("Diesen Einladungslink gibt es nicht. Prüf, ob du ihn vollständig kopiert hast."),
  ).toBeVisible();
});

test("an Invitation into no Cabinet says that it only creates an account", async () => {
  server.use(authHandlers.signedIn(), authHandlers.looksUpInvitation(anInvitationLookup({ cabinetName: null })));
  renderJoin();

  expect(
    await screen.findByText("Diese Einladung gilt für ein neues Konto, nicht für einen Barschrank."),
  ).toBeVisible();
  expect(screen.queryByRole("button", { name: "Beitreten" })).toBeNull();
});

test("an acceptance the server refuses says why", async () => {
  server.use(
    authHandlers.signedIn(),
    authHandlers.looksUpInvitation(),
    authHandlers.refusesAcceptance("auth.invitation-used"),
  );
  const { person } = renderJoin();

  await person.click(await screen.findByRole("button", { name: "Beitreten" }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Diese Einladung wurde schon benutzt. Bitte frag nach einer neuen.",
  );
});
