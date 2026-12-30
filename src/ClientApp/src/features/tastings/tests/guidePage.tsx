import { Link, Outlet, createRootRoute, createRoute } from "@tanstack/react-router";
import { screen } from "@testing-library/react";
import { Suspense } from "react";
import { renderRoutes } from "../../../testing/renderWithProviders";
import { server } from "../../../testing/server";
import { FavouritePage } from "../FavouritePage";
import { GuidePage } from "../GuidePage";
import { TastingPage } from "../TastingPage";
import { requestedDram } from "../guideStep";
import { aDram, aTasting, tastingHandlers } from "../tastingHandlers";

type Tasting = ReturnType<typeof aTasting>;

export function anEvening(overrides: Partial<Tasting> = {}): Tasting {
  return aTasting({
    drams: [
      aDram({ id: "d1", name: "Glenfiddich 12", smoke: "none", richness: "light", alcoholByVolume: 40 }),
      aDram({ id: "d2", name: "Aberlour 16", smoke: "none", richness: "rich" }),
      aDram({ id: "d3", name: "Lagavulin 16" }),
    ],
    ...overrides,
  });
}

function guideRoutes() {
  const root = createRootRoute({
    component: () => (
      <Suspense>
        <Outlet />
      </Suspense>
    ),
  });
  const tasting = createRoute({
    getParentRoute: () => root,
    path: "/tastings/$tastingId",
    component: () => <TastingPage tastingId="t1" />,
  });
  const list = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => (
      <Link to="/tastings/$tastingId" params={{ tastingId: "t1" }}>
        Zum Tasting
      </Link>
    ),
  });
  const guide = createRoute({
    getParentRoute: () => root,
    path: "/tastings/$tastingId/guide",
    validateSearch: (search: Record<string, unknown>) => ({ dram: requestedDram(search["dram"]) }),
    component: function Guide() {
      const { dram } = guide.useSearch();
      return <GuidePage tastingId="t1" dram={dram} />;
    },
  });
  const favourite = createRoute({
    getParentRoute: () => root,
    path: "/tastings/$tastingId/favourite",
    component: () => <FavouritePage tastingId="t1" />,
  });
  return root.addChildren([list, tasting, guide, favourite]);
}

type QueryClient = NonNullable<Parameters<typeof renderRoutes>[1]>["queryClient"];

export function openAt(path: string, queryClient?: QueryClient) {
  return renderRoutes(guideRoutes(), queryClient === undefined ? { path } : { path, queryClient });
}

export async function showGuide(query = "?dram=1", tasting: Tasting = anEvening()) {
  server.use(tastingHandlers.detail(tasting));
  const shown = openAt(`/tastings/t1/guide${query}`);
  await screen.findByRole("heading", { level: 1 });
  return shown;
}

export function heading() {
  return screen.getByRole("heading", { level: 1 });
}

export function overview() {
  return screen.findByRole("heading", { level: 1, name: "Vom Obstgarten ans Lagerfeuer" });
}
