import { useTranslation } from "react-i18next";
import type { Owner } from "../../apiClient/generated/data-contracts";
import { AuthScreen } from "./lib/AuthScreen";
import { Avatar } from "./lib/Avatar";
import { InvitationList } from "./lib/InvitationList";

export function AccountPage({ owner }: { owner: Owner }) {
  const { t } = useTranslation("auth");
  return (
    <AuthScreen title={t("account.title")}>
      <div className="flex flex-col items-center text-center">
        <Avatar username={owner.username} large />
        <h2 className="mt-2.5 font-display text-[22px] font-bold">{owner.username}</h2>
      </div>
      <InvitationList />
    </AuthScreen>
  );
}
