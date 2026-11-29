import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../components/button";
import { Kicker, Ornament } from "../../components/ornament";
import { BottleShelf } from "./lib/BottleShelf";

export function Landing({ footer }: { footer?: ReactNode }) {
  const { t } = useTranslation("auth");
  return (
    <div className="flex min-h-dvh flex-col bg-[radial-gradient(90%_55%_at_50%_42%,#3e2610_0%,#17110b_55%,var(--color-bg)_100%)]">
      <div className="flex flex-1 flex-col items-center justify-end pb-7.5">
        <BottleShelf />
        <Kicker className="mt-11.5 text-center">{t("landing.kicker")}</Kicker>
        <h1 className="mt-2 text-center font-classic text-[50px]/none font-medium text-amber-hi italic">
          {t("landing.title")}
        </h1>
        <Ornament className="mt-3" />
        <p className="mt-3 px-8.5 text-center text-[15.5px]/normal text-muted">{t("landing.tagline")}</p>
      </div>
      <nav className="grid gap-2.5 px-5.5 pb-6">
        <Link to="/sign-up" className={buttonVariants({ variant: "primary" })}>
          {t("landing.signUp")}
        </Link>
        <Link to="/sign-in" className={buttonVariants({ variant: "ghost" })}>
          {t("landing.signIn")}
        </Link>
      </nav>
      {footer === undefined ? null : <footer className="px-5.5 pb-6">{footer}</footer>}
    </div>
  );
}
