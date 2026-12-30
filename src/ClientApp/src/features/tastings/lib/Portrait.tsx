import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { BottleGlyph } from "../../../components/bottle-glyph";
import { Photo } from "../../../components/photo";

export function Portrait({ name, photoUrl }: Pick<Dram, "name" | "photoUrl">) {
  const { t } = useTranslation("bottles");
  return (
    <div className="flex justify-center">
      <div className="flex aspect-3/4 h-[34dvh] min-h-[min(13rem,36dvh)] items-end justify-center overflow-hidden rounded-2xl bg-[radial-gradient(80%_70%_at_50%_85%,#3a260f,#17150f_80%)] shadow-[0_0_0_1px_rgb(255_240_215/0.1),0_20px_44px_rgb(0_0_0/0.6),0_0_60px_color-mix(in_srgb,var(--tone)_26%,transparent)]">
        {photoUrl === null ? (
          <div className="flex size-full items-end justify-center pb-[8%] [&>svg]:h-4/5 [&>svg]:w-auto">
            <BottleGlyph height={170} />
          </div>
        ) : (
          <Photo
            key={photoUrl}
            src={photoUrl}
            alt={t("photo.ofBottle", { name })}
            className="size-full object-contain"
          />
        )}
      </div>
    </div>
  );
}
