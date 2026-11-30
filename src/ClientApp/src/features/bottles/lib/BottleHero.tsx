import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "./BottleGlyph";

export function BottleHero({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  return (
    <div
      className={`relative flex ${bottle.photoUrl === null ? "h-65" : "h-100"} items-end justify-center bg-[radial-gradient(70%_60%_at_50%_76%,#5a3812_0%,#23170b_45%,var(--color-bg)_100%)] pb-16`}
    >
      <Link
        to="/cabinets/$cabinetId"
        params={{ cabinetId: bottle.cabinetId }}
        aria-label={t("page.back")}
        className="absolute top-3 left-4.5 z-10 flex size-10 items-center justify-center rounded-full bg-black/45 text-[17px] focus-visible:shadow-focus"
      >
        <span aria-hidden="true">‹</span>
      </Link>
      {bottle.photoUrl === null ? (
        <BottleGlyph height={170} />
      ) : (
        <img
          src={bottle.photoUrl}
          alt={t("photo.ofBottle", { name: bottle.name })}
          className="absolute inset-0 size-full object-contain pb-10"
        />
      )}
    </div>
  );
}
