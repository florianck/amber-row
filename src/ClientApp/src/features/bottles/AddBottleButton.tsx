import { useTranslation } from "react-i18next";
import { useConnection } from "../../components/connection";
import { AddBottleSheet } from "./lib/AddBottleSheet";

export function AddBottleButton({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  const connection = useConnection();
  const trigger = (
    <button
      type="button"
      aria-label={t("addSheet.open")}
      aria-disabled={connection.offline}
      aria-describedby={connection.describedBy}
      className="-mt-4.5 flex size-15.5 cursor-pointer items-center justify-center justify-self-center rounded-full bg-linear-to-b from-amber-hi to-amber text-[34px]/none text-on-amber shadow-glow transition-[scale,opacity] duration-250 ease-settle focus-visible:shadow-focus active:duration-0 motion-safe:active:not-aria-disabled:scale-92 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
    >
      <span aria-hidden="true">＋</span>
    </button>
  );
  return connection.offline ? (
    <div className="relative flex justify-center">
      {trigger}
      <div className="absolute bottom-full left-1/2 w-44 -translate-x-1/2 pb-1">{connection.hint}</div>
    </div>
  ) : (
    <AddBottleSheet cabinetId={cabinetId} trigger={trigger} />
  );
}
