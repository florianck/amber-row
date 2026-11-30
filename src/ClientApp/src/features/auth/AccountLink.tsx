import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Owner } from "../../apiClient/generated/data-contracts";
import { Avatar } from "./lib/Avatar";

export function AccountLink({ owner }: { owner: Owner }) {
  const { t } = useTranslation("auth");
  return (
    <Link to="/account" aria-label={t("accountLink")} className="shrink-0 rounded-full focus-visible:shadow-focus">
      <Avatar username={owner.username} />
    </Link>
  );
}
