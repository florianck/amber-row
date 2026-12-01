import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BottleGlyph } from "../../../components/bottle-glyph";

interface HeroBottle {
  name: string;
  photoUrl: string | null;
}

export function BottleHero({ bottle, back }: { bottle: HeroBottle; back: ReactNode }) {
  const { t } = useTranslation("bottles");
  return (
    <div
      className={`relative flex ${bottle.photoUrl === null ? "h-65" : "h-100"} items-end justify-center bg-[radial-gradient(70%_60%_at_50%_76%,#5a3812_0%,#23170b_45%,var(--color-bg)_100%)] pb-16`}
    >
      <div className="absolute top-3 left-4.5 z-10">{back}</div>
      {bottle.photoUrl === null ? (
        <BottleGlyph height={170} />
      ) : (
        <img
          src={bottle.photoUrl}
          crossOrigin="anonymous"
          alt={t("photo.ofBottle", { name: bottle.name })}
          className="absolute inset-0 size-full object-contain pb-10"
        />
      )}
    </div>
  );
}
