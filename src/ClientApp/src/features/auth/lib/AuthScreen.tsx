import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../../components/icon-link";
import { Screen } from "../../../components/screen";

interface AuthScreenProps {
  title: string;
  children: ReactNode;
}

export function AuthScreen({ title, children }: AuthScreenProps) {
  const { t } = useTranslation("auth");
  return (
    <Screen start={<IconLink render={<Link to="/" aria-label={t("back")} />}>‹</IconLink>} title={title}>
      {children}
    </Screen>
  );
}

interface DisplayHeadingProps {
  children: ReactNode;
  as?: "p" | "h2";
  id?: string;
}

const displayHeading = "mt-1.5 mb-2 font-display text-[28px]/[1.15] font-bold outline-none";

export function DisplayHeading({ children, as = "p", id }: DisplayHeadingProps) {
  return as === "h2" ? (
    <h2 id={id} tabIndex={-1} ref={(heading) => heading?.focus()} className={displayHeading}>
      {children}
    </h2>
  ) : (
    <p className={displayHeading}>{children}</p>
  );
}

export function AuthForm({ onSubmit, children }: { onSubmit: () => Promise<void>; children: ReactNode }) {
  return (
    <form
      noValidate
      className="mt-6 flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit();
      }}
    >
      {children}
    </form>
  );
}

interface SwitchLinkProps {
  question: string;
  to: "/sign-in" | "/sign-up" | "/password-reset";
  invitation?: string | undefined;
  children: ReactNode;
}

export function SwitchLink({ question, to, invitation, children }: SwitchLinkProps) {
  return (
    <p className="mt-5 text-center text-sm text-muted">
      {question}{" "}
      <Link
        to={to}
        search={invitation === undefined ? {} : { invitation }}
        className="relative touch-target font-semibold text-amber-hi underline-offset-4 hover:underline"
      >
        {children}
      </Link>
    </p>
  );
}

export const typedAsIs = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;
