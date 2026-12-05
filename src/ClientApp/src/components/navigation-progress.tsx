import { useTranslation } from "react-i18next";

export function NavigationProgress({ pending }: { pending: boolean }) {
  const { t } = useTranslation("connection");
  return pending ? (
    <div className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-30 mx-auto h-0.5 max-w-md animate-navigation-pending-appear overflow-hidden motion-reduce:[animation-duration:0s]">
      <progress aria-label={t("pending")} className="sr-only" />
      <span
        aria-hidden="true"
        className="block h-full w-full bg-linear-to-r from-transparent via-amber-hi to-transparent motion-safe:w-2/5 motion-safe:animate-navigation-pending"
      />
    </div>
  ) : null;
}
