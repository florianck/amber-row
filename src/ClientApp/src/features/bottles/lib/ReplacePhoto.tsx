import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { buttonVariants } from "../../../components/button";
import { bottleMutations } from "../bottleMutations";
import { problemMessage } from "./messages";
import { PhotoPicker } from "./PhotoPicker";

export function ReplacePhoto({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  const replace = useMutation(bottleMutations.replacePhoto(useQueryClient()));
  const label = bottle.photoUrl === null ? t("photo.add") : t("photo.replace");
  return (
    <div className="mx-5 mt-2.5">
      <PhotoPicker
        label={label}
        onPicked={(photo) => {
          replace.mutate({ bottleId: bottle.id, photo });
        }}
        disabled={replace.isPending}
        className={buttonVariants({ variant: "secondary", size: "sm", className: "w-full aria-disabled:opacity-50" })}
      >
        {replace.isPending ? t("photo.replacing") : label}
      </PhotoPicker>
      {replace.error === null ? null : (
        <p role="alert" className="mt-2 text-center text-[13.5px] text-danger">
          {t(problemMessage(replace.error))}
        </p>
      )}
    </div>
  );
}
