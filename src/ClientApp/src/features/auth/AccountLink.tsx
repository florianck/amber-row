import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Owner } from "../../apiClient/generated/data-contracts";
import { askAgain } from "../../state/freshness";
import { authQueries } from "./authQueries";
import { Avatar } from "./lib/Avatar";

export function AccountLink({ owner }: { owner: Owner }) {
  const { t } = useTranslation("auth");
  const queryClient = useQueryClient();
  return (
    <Link
      to="/account"
      onClick={() => {
        askAgain(queryClient, authQueries.invitations());
      }}
      aria-label={t("accountLink")}
      className="flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:shadow-focus"
    >
      <Avatar username={owner.username} />
    </Link>
  );
}
