import { type RefObject, useId, useRef, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Photo } from "../../../components/photo";

function useShownPhoto(gallery: RefObject<HTMLDivElement | null>, photoCount: number): number {
  return useSyncExternalStore(
    (onScroll) => {
      const scroller = gallery.current;
      scroller?.addEventListener("scroll", onScroll, { passive: true });
      return () => {
        scroller?.removeEventListener("scroll", onScroll);
      };
    },
    () => {
      const scroller = gallery.current;
      if (scroller === null || scroller.clientWidth === 0) {
        return 0;
      }
      return Math.min(photoCount - 1, Math.max(0, Math.round(scroller.scrollLeft / scroller.clientWidth)));
    },
  );
}

interface PositionIndicatorProps {
  name: string;
  photoUrls: string[];
  panels: string;
  shown: number;
  onChoose: (index: number) => void;
}

function PositionIndicator({ name, photoUrls, panels, shown, onChoose }: PositionIndicatorProps) {
  const { t } = useTranslation("bottles");
  return (
    <div
      role="tablist"
      aria-label={t("photo.gallery", { name })}
      className="absolute inset-x-0 bottom-3 flex justify-center"
    >
      {photoUrls.map((url, index) => (
        <button
          key={url}
          type="button"
          role="tab"
          aria-selected={index === shown}
          aria-controls={`${panels}-${index}`}
          aria-label={t("photo.position", { position: index + 1, total: photoUrls.length })}
          className="group flex size-6 items-center justify-center focus-visible:shadow-focus"
          onClick={() => {
            onChoose(index);
          }}
        >
          <span className="size-1.5 rounded-full bg-faint transition-colors group-aria-selected:bg-amber motion-reduce:transition-none" />
        </button>
      ))}
    </div>
  );
}

export function PhotoGallery({ name, photoUrls }: { name: string; photoUrls: string[] }) {
  const { t } = useTranslation("bottles");
  const panels = useId();
  const gallery = useRef<HTMLDivElement>(null);
  const shown = useShownPhoto(gallery, photoUrls.length);
  return (
    <section aria-label={t("photo.gallery", { name })} className="absolute inset-0">
      <div
        ref={gallery}
        className="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] motion-safe:scroll-smooth"
      >
        {photoUrls.map((url, index) => (
          <div
            key={url}
            id={`${panels}-${index}`}
            role="tabpanel"
            tabIndex={0}
            className="size-full flex-none snap-center snap-always focus-visible:shadow-focus"
          >
            <Photo
              src={url}
              alt={t("photo.numbered", { position: index + 1, name })}
              className="size-full object-contain pb-10"
            />
          </div>
        ))}
      </div>
      <PositionIndicator
        name={name}
        photoUrls={photoUrls}
        panels={panels}
        shown={shown}
        onChoose={(index) => {
          const scroller = gallery.current;
          if (scroller !== null) {
            scroller.scrollLeft = index * scroller.clientWidth;
          }
        }}
      />
    </section>
  );
}
