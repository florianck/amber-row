import type { ImgHTMLAttributes } from "react";
import { cn } from "./cn";

type PhotoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "crossOrigin" | "onLoad" | "ref"> & {
  src: string;
  alt: string;
};

function markLoaded(photo: HTMLImageElement) {
  photo.dataset["loaded"] = "";
}

export function Photo({ alt, className, ...props }: PhotoProps) {
  return (
    <img
      {...props}
      alt={alt}
      ref={(photo) => {
        if (photo?.complete === true && photo.naturalWidth > 0) {
          markLoaded(photo);
        }
      }}
      crossOrigin="anonymous"
      onLoad={(event) => {
        markLoaded(event.currentTarget);
      }}
      className={cn(
        "opacity-0 transition-opacity duration-300 ease-settle data-loaded:opacity-100 motion-reduce:transition-none",
        className,
      )}
    />
  );
}
