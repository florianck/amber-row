import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { buttonVariants } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { bottleMutations } from "../bottleMutations";
import { problemMessage } from "./messages";
import { PhotoPicker } from "./PhotoPicker";
import { Photo } from "../../../components/photo";

export function ReplacePhoto({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  const replace = useMutation(bottleMutations.replacePhoto(useQueryClient()));
  const connection = useConnection();
  const label = bottle.photoUrl === null ? t("photo.add") : t("photo.replace");
  return (
    <section aria-label={t("photo.section")} className="mt-2.5 flex flex-col gap-2.5">
      {bottle.photoUrl === null ? null : (
        <Photo
          key={bottle.photoUrl}
          src={bottle.photoUrl}
          alt={t("photo.ofBottle", { name: bottle.name })}
          className="h-40 w-full rounded-card bg-surface object-contain"
        />
      )}
      <PhotoPicker
        label={label}
        onPicked={(photo) => {
          replace.mutate({ bottleId: bottle.id, photo });
        }}
        disabled={replace.isPending || connection.offline}
        describedBy={connection.describedBy}
        className={buttonVariants({ variant: "secondary", size: "sm", className: "w-full aria-disabled:opacity-50" })}
      >
        {replace.isPending ? t("photo.replacing") : label}
      </PhotoPicker>
      {connection.hint}
      {replace.error === null ? null : (
        <p role="alert" className="text-center text-[13.5px] text-danger">
          {t(problemMessage(replace.error))}
        </p>
      )}
    </section>
  );
}
