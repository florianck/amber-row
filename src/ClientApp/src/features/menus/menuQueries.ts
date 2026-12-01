import { queryOptions } from "@tanstack/react-query";
import { menusApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import { bottleOnMenu } from "./lib/bottleOnMenu";

const all = ["menus"] as const;
const details = () => [...all, "detail"] as const;
const links = () => [...all, "link"] as const;

const detail = (cabinetId: string) =>
  queryOptions({
    queryKey: [...details(), cabinetId] as const,
    queryFn: ({ signal }) => callApi(menusApi.getMenu(cabinetId, { signal })),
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
    }),
};
