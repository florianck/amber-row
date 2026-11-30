import { HttpResponse, http } from "msw";
import { expect, onTestFinished, test, vi } from "vitest";
import { watchSavedFiles } from "../../testing/savedFiles";
import { server } from "../../testing/server";
import { menusApi } from "../apiClient";
import { AppError } from "../appError";
import { downloadFile } from "../files";

test("a downloaded file is saved under the name the API gives it", async () => {
  const { saved, files } = watchSavedFiles();
  server.use(
    http.get("*/api/menus/c1/cover-page", () =>
      HttpResponse.arrayBuffer(new TextEncoder().encode("%PDF-1.4").buffer, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="Titelseite B_ro.pdf"; filename*=UTF-8''Titelseite%20B%C3%BCro.pdf`,
        },
      }),
    ),
  );

  await downloadFile(menusApi.getCoverPage("c1"));

  const [file = { name: "", address: "" }] = saved;
  expect(file.name).toBe("Titelseite Büro.pdf");
  const content = files.get(file.address);
  expect(content?.type).toBe("application/pdf");
  await expect(content?.text()).resolves.toBe("%PDF-1.4");
});

test("a file without a UTF-8 name keeps its plain name", async () => {
  const { saved } = watchSavedFiles();
  server.use(
    http.get("*/api/menus/c1/cover-page", () =>
      HttpResponse.text("%PDF-1.4", { headers: { "Content-Disposition": 'attachment; filename="Titelseite.pdf"' } }),
    ),
  );

  await downloadFile(menusApi.getCoverPage("c1"));

  expect(saved.map((file) => file.name)).toEqual(["Titelseite.pdf"]);
});

test("the address of a saved file is given back after a while", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const { files } = watchSavedFiles();
  server.use(http.get("*/api/menus/c1/cover-page", () => HttpResponse.text("%PDF-1.4")));

  await downloadFile(menusApi.getCoverPage("c1"));
  vi.advanceTimersByTime(59_999);
  expect(files.size).toBe(1);
  vi.advanceTimersByTime(1);

  expect(files.size).toBe(0);
});

test("a refused download is an app error and saves nothing", async () => {
  const { saved } = watchSavedFiles();
  server.use(
    http.get("*/api/bottles/b1/menu-page", () =>
      HttpResponse.json(
        { status: 404, title: "Not Found", code: "menus.menu-page-not-found" },
        { status: 404, headers: { "Content-Type": "application/problem+json" } },
      ),
    ),
  );

  const error = await downloadFile(menusApi.getMenuPage("b1")).catch((thrown: unknown) => thrown);

  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ status: 404, code: "menus.menu-page-not-found" });
  expect(saved).toEqual([]);
});
