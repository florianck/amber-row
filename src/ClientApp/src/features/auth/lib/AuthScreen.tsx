import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { TopBar } from "../../../components/top-bar";

interface AuthScreenProps {
  title: string;
  children: ReactNode;
}

export function AuthScreen({ title, children }: AuthScreenProps) {
  const { t } = useTranslation("auth");
  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar
        start={
          <Link
            to="/"
            aria-label={t("back")}
            className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "focus-visible:shadow-focus")}
          >
            <span aria-hidden="true">‹</span>
          </Link>
        }
      >
        <h1 className="truncate text-base font-semibold">{title}</h1>
      </TopBar>
      <div className="px-5.5 pt-4 pb-10">{children}</div>
    </div>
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
  children: ReactNode;
}

export function SwitchLink({ question, to, children }: SwitchLinkProps) {
  return (
    <p className="mt-5 text-center text-sm text-muted">
      {question}{" "}
      <Link to={to} className="relative touch-target font-semibold text-amber-hi underline-offset-4 hover:underline">
        {children}
      </Link>
    </p>
  );
}

export const typedAsIs = { autoCapitalize: "none", autoCorrect: "off", spellCheck: false } as const;
