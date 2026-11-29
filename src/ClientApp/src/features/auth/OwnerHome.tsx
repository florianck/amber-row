import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Owner } from "../../apiClient/generated/data-contracts";
import { Button } from "../../components/button";
import { Kicker, Ornament } from "../../components/ornament";
import { authMutations } from "./authMutations";

export function OwnerHome({ owner }: { owner: Owner }) {
  const { t } = useTranslation("auth");
  const router = useRouter();
  const signOut = useMutation(authMutations.signOut(useQueryClient()));
  return (
    <div className="flex min-h-dvh flex-col px-5.5 pt-16 pb-10 text-center">
      <Ornament />
      <Kicker className="mt-6">{t("ownerHome.signedInAs")}</Kicker>
      <h1 className="mt-2 font-classic text-[44px]/none font-medium text-amber-hi italic">{owner.username}</h1>
      <p className="mx-auto mt-6 max-w-xs text-[15px]/relaxed text-muted">{t("ownerHome.comingSoon")}</p>
      <Button
        variant="ghost"
        className="mt-auto w-full"
        disabled={signOut.isPending}
        focusableWhenDisabled
        onClick={() => {
          signOut.mutate(undefined, {
            onSuccess: () => {
              void router.invalidate();
            },
          });
        }}
      >
        {signOut.isPending ? t("ownerHome.signingOut") : t("ownerHome.signOut")}
      </Button>
    </div>
  );
}
