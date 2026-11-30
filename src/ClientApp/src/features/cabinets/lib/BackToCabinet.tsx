import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

type Destination = { to: "/" } | { to: "/cabinets/$cabinetId"; params: { cabinetId: string } };

export function BackToCabinet(destination: Destination) {
  const { t } = useTranslation("cabinets");
  return (
    <Link
      {...destination}
      aria-label={t("back")}
      className="flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xl focus-visible:shadow-focus"
    >
      <span aria-hidden="true">‹</span>
    </Link>
  );
}
