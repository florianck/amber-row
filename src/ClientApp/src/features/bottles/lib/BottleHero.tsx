import { useTranslation } from "react-i18next";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { Photo } from "../../../components/photo";
import { PhotoGallery } from "./PhotoGallery";

interface HeroBottle {
  name: string;
  photoUrls: string[];
}

function HeroPhotos({ bottle }: { bottle: HeroBottle }) {
  const { t } = useTranslation("bottles");
  const [main, ...further] = bottle.photoUrls;
  if (main === undefined) {
    return <BottleGlyph height={170} />;
  }
  return further.length === 0 ? (
    <Photo
      key={main}
      src={main}
      alt={t("photo.ofBottle", { name: bottle.name })}
      className="absolute inset-0 size-full object-contain pb-10"
    />
  ) : (
    <PhotoGallery name={bottle.name} photoUrls={bottle.photoUrls} />
  );
}

export function BottleHero({ bottle }: { bottle: HeroBottle }) {
  return (
    <div
      className={`relative flex ${bottle.photoUrls.length === 0 ? "h-65" : "h-100"} items-end justify-center bg-[radial-gradient(70%_60%_at_50%_76%,#5a3812_0%,#23170b_45%,var(--color-bg)_100%)] pb-16`}
    >
      <HeroPhotos bottle={bottle} />
    </div>
  );
}
