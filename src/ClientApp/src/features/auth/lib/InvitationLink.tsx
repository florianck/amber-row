import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "../../../components/button";

export function invitationLink(token: string): string {
  return new URL(`/sign-up?invitation=${encodeURIComponent(token)}`, globalThis.location.origin).href;
}

export function InvitationLink({ token }: { token: string }) {
  const { t } = useTranslation("auth");
  const link = invitationLink(token);
  const copy = useMutation({ mutationFn: () => navigator.clipboard.writeText(link) });
  return (
    <section
      aria-labelledby="invitation-link-heading"
      className="mt-4 rounded-card border border-brass bg-surface px-4 py-5"
    >
      <h3 id="invitation-link-heading" className="font-display text-lg font-bold">
        {t("account.invitations.linkHeading")}
      </h3>
      <p translate="no" className="mt-3 font-sans text-[15px] font-semibold break-all text-amber-hi">
        {link}
      </p>
      <p className="mt-3 text-[13.5px]/normal text-muted">{t("account.invitations.linkNotice")}</p>
      <Button
        variant="ghost"
        size="sm"
        className="mt-4"
        onClick={() => {
          copy.mutate();
        }}
      >
        {copy.isSuccess ? t("account.invitations.copied") : t("account.invitations.copy")}
      </Button>
    </section>
  );
}
