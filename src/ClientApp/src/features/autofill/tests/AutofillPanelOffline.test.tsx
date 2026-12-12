import { screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { goOffline, needingConnection, offlineStateOf } from "../../../testing/connection";
import { createTestQueryClient } from "../../../testing/createTestQueryClient";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { followNewBottlePhotos, forgetAutofill } from "../autofill";
import { autofillHandlers } from "../autofillHandlers";
import { AutofillPanel } from "../AutofillPanel";
import { aPhotoWatch, stored } from "./photoWatch";

afterEach(forgetAutofill);

test("offline, a failed Autofill cannot be tried again", async () => {
  server.use(autofillHandlers.allowance(), autofillHandlers.refuses("autofill.reading-failed", 503));
  const queryClient = createTestQueryClient();
  followNewBottlePhotos({
    watch: aPhotoWatch([stored("front", "0123456789abcdef0123456789abcdef")]).watch,
    queryClient,
  });
  renderWithProviders(<AutofillPanel />, { queryClient });
  await screen.findByRole("button", { name: "Erneut versuchen" });

  goOffline();

  expect(offlineStateOf(screen.getByRole("button", { name: "Erneut versuchen" }))).toEqual(needingConnection);
});
