import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { ListedTasting } from "../../../apiClient/generated/data-contracts";
import { Thumbnails } from "./Thumbnails";

const berlinDay = new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeZone: "Europe/Berlin" });

export function TastingRow({ tasting }: { tasting: ListedTasting }) {
  const { t } = useTranslation("tastings");
  const { completedAt, favouriteName } = tasting;
  const facts =
    completedAt === null
      ? [t("list.planned"), t("list.drams", { count: tasting.drams.length })]
      : [
          berlinDay.format(new Date(completedAt)),
          ...(favouriteName === null ? [] : [t("list.favourite", { name: favouriteName })]),
        ];
  return (
    <li className="border-line/60 not-first:border-t">
      <Link
        to="/tastings/$tastingId"
        params={{ tastingId: tasting.id }}
        className="flex items-center gap-3 py-3 focus-visible:shadow-focus"
      >
        <span className="min-w-0 flex-1 wrap-break-word">
          <Thumbnails drams={tasting.drams} />
          <span className="block text-[15.5px]/snug font-semibold">{tasting.title}</span>{" "}
          <span className="mt-0.5 block text-[12.5px] text-muted">{facts.join(" · ")}</span>
        </span>
        <span aria-hidden="true" className="text-muted">
          ›
        </span>
      </Link>
    </li>
  );
}
