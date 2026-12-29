import { queryOptions } from "@tanstack/react-query";
import { menusApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import { freshFor } from "../../state/freshness";
import { bottleOnMenu } from "./lib/bottleOnMenu";

const all = ["menus"] as const;
const aMinute = 60_000;
const details = () => [...all, "detail"] as const;
const links = () => [...all, "link"] as const;

const detail = (cabinetId: string) =>
  queryOptions({
    queryKey: [...details(), cabinetId] as const,
    // Without the signal: Query aborts a fetch that consumed it when the last screen showing the data unmounts, which
    // would drop the refresh a tap started on the way from the sharing page to the same Menu.
    queryFn: () => callApi(menusApi.getMenu(cabinetId)),
    staleTime: freshFor(aMinute),
    refetchOnWindowFocus: true,
  });

export const menuQueries = {
  all,
  details,
  detail,
  bottle: (cabinetId: string, bottleId: string) =>
    queryOptions({
      ...detail(cabinetId),
      select: (menu) => bottleOnMenu(menu, bottleId) ?? null,
    }),
  links,
  link: (cabinetId: string) =>
    queryOptions({
      queryKey: [...links(), cabinetId] as const,
      queryFn: ({ signal }) => callApi(menusApi.getMenuLink(cabinetId, { signal })),
      staleTime: "static",
    }),
};
